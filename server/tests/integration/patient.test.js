const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const clock = require('../../src/utils/clock');
const { Alert } = require('../../src/models/Alert');
const { DoseLog } = require('../../src/models/DoseLog');

const FIXED_NOW = new Date('2026-12-19T10:00:00.000Z'); // 15:30 in Asia/Kolkata

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret';
  process.env.JWT_EXPIRES_IN = '1h';
  await db.connect();
});
beforeEach(() => {
  jest.spyOn(clock, 'now').mockReturnValue(FIXED_NOW);
});
afterEach(async () => {
  jest.restoreAllMocks();
  await db.clear();
});
afterAll(async () => {
  await db.disconnect();
});

const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function register(user) {
  const res = await request(app).post('/api/auth/register').send(user);
  return res.body.token;
}

const doctor = { name: 'Dr Rao', email: 'rao@example.com', password: 'password123', role: 'doctor' };
const patient = { name: 'Asha', email: 'asha@example.com', password: 'password123', role: 'patient' };

// Aspirin 08:00, 09:00, 10:00 IST are all past their grace window at FIXED_NOW.
// Metformin 23:30 IST is still hours away.
const planBody = {
  patientEmail: 'asha@example.com',
  condition: 'Post cardiac surgery',
  startDate: '2026-12-19',
  medications: [
    { name: 'Aspirin', dosage: '75 mg', times: ['08:00', '09:00', '10:00'], durationDays: 30 },
    { name: 'Metformin', dosage: '500 mg', times: ['23:30'], durationDays: 30 },
  ],
  vitalRules: [{ type: 'spo2', min: 94, max: 100, criticalMin: 90, criticalMax: 100 }],
};

async function setup() {
  const dt = await register(doctor);
  const pt = await register(patient);
  await request(app).post('/api/plans').set(auth(dt)).send(planBody);
  return { dt, pt };
}

async function todaySlots(pt) {
  const res = await request(app).get('/api/patient/today').set(auth(pt));
  return res.body.slots;
}

describe('access', () => {
  test('patient without a plan gets 404 NO_ACTIVE_PLAN', async () => {
    const pt = await register(patient);
    const res = await request(app).get('/api/patient/today').set(auth(pt));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NO_ACTIVE_PLAN');
  });

  test('a doctor gets 403 on patient routes', async () => {
    const dt = await register(doctor);
    const res = await request(app).get('/api/patient/today').set(auth(dt));
    expect(res.status).toBe(403);
  });
});

describe('GET /api/patient/today', () => {
  test('lists 4 slots: 3 missed and 1 pending', async () => {
    const { pt } = await setup();
    const res = await request(app).get('/api/patient/today').set(auth(pt));
    expect(res.status).toBe(200);
    expect(res.body.slots).toHaveLength(4);
    expect(res.body.slots.map((s) => s.status).sort()).toEqual(['missed', 'missed', 'missed', 'pending']);
  });

  test('3 consecutive misses create exactly one alert, even after a reload', async () => {
    const { pt } = await setup();
    await request(app).get('/api/patient/today').set(auth(pt));
    await request(app).get('/api/patient/today').set(auth(pt));
    expect(await Alert.countDocuments({ kind: 'missed_dose' })).toBe(1);
  });
});

describe('POST /api/patient/doses', () => {
  test('marks a dose taken and today shows it as taken', async () => {
    const { pt } = await setup();
    const slot = (await todaySlots(pt))[0];
    const res = await request(app)
      .post('/api/patient/doses')
      .set(auth(pt))
      .send({ medicationId: slot.medicationId, scheduledAt: slot.scheduledAt });
    expect(res.status).toBe(200);

    const after = await todaySlots(pt);
    expect(after[0].status).toBe('taken');
  });

  test('marking the same dose twice is idempotent', async () => {
    const { pt } = await setup();
    const slot = (await todaySlots(pt))[0];
    const body = { medicationId: slot.medicationId, scheduledAt: slot.scheduledAt };
    const a = await request(app).post('/api/patient/doses').set(auth(pt)).send(body);
    const b = await request(app).post('/api/patient/doses').set(auth(pt)).send(body);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(b.body.log._id).toBe(a.body.log._id);
    expect(await DoseLog.countDocuments()).toBe(1);
  });

  test('a dose more than 60 minutes early is refused', async () => {
    const { pt } = await setup();
    const slots = await todaySlots(pt);
    const late = slots.find((s) => s.medicationName === 'Metformin');
    const res = await request(app)
      .post('/api/patient/doses')
      .set(auth(pt))
      .send({ medicationId: late.medicationId, scheduledAt: late.scheduledAt });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TOO_EARLY');
  });

  test('a time that is not a real slot returns 404', async () => {
    const { pt } = await setup();
    const slot = (await todaySlots(pt))[0];
    const res = await request(app)
      .post('/api/patient/doses')
      .set(auth(pt))
      .send({ medicationId: slot.medicationId, scheduledAt: '2026-12-19T05:00:00.000Z' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('SLOT_NOT_FOUND');
  });
});

describe('POST /api/patient/vitals', () => {
  test('a value inside the limits is normal and raises no alert', async () => {
    const { pt } = await setup();
    const res = await request(app).post('/api/patient/vitals').set(auth(pt)).send({ type: 'spo2', value: 97 });
    expect(res.status).toBe(201);
    expect(res.body.reading.flag).toBe('normal');
    expect(res.body.alert).toBeNull();
  });

  test('a value outside min/max raises a warning alert', async () => {
    const { pt } = await setup();
    const res = await request(app).post('/api/patient/vitals').set(auth(pt)).send({ type: 'spo2', value: 91 });
    expect(res.body.reading.flag).toBe('warning');
    expect(res.body.alert.severity).toBe('warning');
  });

  test('a value beyond the critical limit raises a critical alert', async () => {
    const { pt } = await setup();
    const res = await request(app).post('/api/patient/vitals').set(auth(pt)).send({ type: 'spo2', value: 85 });
    expect(res.body.reading.flag).toBe('critical');
    expect(res.body.alert.severity).toBe('critical');
    expect(await Alert.countDocuments({ kind: 'vital' })).toBe(1);
  });

  test('an impossible value returns 422', async () => {
    const { pt } = await setup();
    const res = await request(app).post('/api/patient/vitals').set(auth(pt)).send({ type: 'spo2', value: 150 });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('IMPLAUSIBLE_VALUE');
  });
});