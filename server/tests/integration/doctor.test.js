const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const clock = require('../../src/utils/clock');

const FIXED_NOW = new Date('2026-12-19T10:00:00.000Z');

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

const auth = (t) => ({ Authorization: `Bearer ${t}` });
async function register(user) {
  const res = await request(app).post('/api/auth/register').send(user);
  return res.body.token;
}

const doctor = { name: 'Dr Rao', email: 'rao@example.com', password: 'password123', role: 'doctor' };
const doctor2 = { name: 'Dr Sen', email: 'sen@example.com', password: 'password123', role: 'doctor' };
const asha = { name: 'Asha', email: 'asha@example.com', password: 'password123', role: 'patient' };
const ravi = { name: 'Ravi', email: 'ravi@example.com', password: 'password123', role: 'patient' };

const plan = (email) => ({
  patientEmail: email,
  condition: 'Post cardiac surgery',
  startDate: '2026-12-19',
  medications: [{ name: 'Aspirin', dosage: '75 mg', times: ['08:00', '09:00', '10:00'], durationDays: 30 }],
  vitalRules: [{ type: 'spo2', min: 94, max: 100, criticalMin: 90, criticalMax: 100 }],
});

async function setup() {
  const dt = await register(doctor);
  const pa = await register(asha);
  const pr = await register(ravi);
  await request(app).post('/api/plans').set(auth(dt)).send(plan('asha@example.com'));
  await request(app).post('/api/plans').set(auth(dt)).send(plan('ravi@example.com'));
  return { dt, pa, pr };
}

describe('GET /api/doctor/patients', () => {
  test('lists the doctor patients, flagged patient first', async () => {
    const { dt, pr } = await setup();
    await request(app).post('/api/patient/vitals').set(auth(pr)).send({ type: 'spo2', value: 85 });

    const res = await request(app).get('/api/doctor/patients').set(auth(dt));
    expect(res.status).toBe(200);
    expect(res.body.patients).toHaveLength(2);
    expect(res.body.patients[0].patient.name).toBe('Ravi');
    expect(res.body.patients[0].hasCritical).toBe(true);
  });

  test('another doctor sees none of them', async () => {
    await setup();
    const dt2 = await register(doctor2);
    const res = await request(app).get('/api/doctor/patients').set(auth(dt2));
    expect(res.body.patients).toHaveLength(0);
  });

  test('a patient gets 403', async () => {
    const { pa } = await setup();
    const res = await request(app).get('/api/doctor/patients').set(auth(pa));
    expect(res.status).toBe(403);
  });
});

describe('alerts', () => {
  async function criticalAlertId() {
    const ctx = await setup();
    const v = await request(app).post('/api/patient/vitals').set(auth(ctx.pa)).send({ type: 'spo2', value: 85 });
    return { ...ctx, id: v.body.alert._id };
  }

  test('doctor lists alerts and filters by status', async () => {
    const { dt } = await criticalAlertId();
    const open = await request(app).get('/api/alerts?status=open').set(auth(dt));
    const resolved = await request(app).get('/api/alerts?status=resolved').set(auth(dt));
    expect(open.body.alerts).toHaveLength(1);
    expect(resolved.body.alerts).toHaveLength(0);
  });

  test('open -> acknowledged -> resolved works', async () => {
    const { dt, id } = await criticalAlertId();
    const a = await request(app).patch(`/api/alerts/${id}`).set(auth(dt)).send({ status: 'acknowledged' });
    expect(a.status).toBe(200);
    expect(a.body.alert.acknowledgedAt).toBeDefined();
    const r = await request(app).patch(`/api/alerts/${id}`).set(auth(dt)).send({ status: 'resolved' });
    expect(r.body.alert.status).toBe('resolved');
  });

  test('a resolved alert cannot go back (409)', async () => {
    const { dt, id } = await criticalAlertId();
    await request(app).patch(`/api/alerts/${id}`).set(auth(dt)).send({ status: 'resolved' });
    const res = await request(app).patch(`/api/alerts/${id}`).set(auth(dt)).send({ status: 'acknowledged' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
  });

  test('another doctor gets 404 on my alert', async () => {
    const { id } = await criticalAlertId();
    const dt2 = await register(doctor2);
    const res = await request(app).patch(`/api/alerts/${id}`).set(auth(dt2)).send({ status: 'resolved' });
    expect(res.status).toBe(404);
  });

  test('a patient gets 403 on alerts', async () => {
    const { pa } = await criticalAlertId();
    const res = await request(app).get('/api/alerts').set(auth(pa));
    expect(res.status).toBe(403);
  });

  test('an invalid status returns 400', async () => {
    const { dt, id } = await criticalAlertId();
    const res = await request(app).patch(`/api/alerts/${id}`).set(auth(dt)).send({ status: 'open' });
    expect(res.status).toBe(400);
  });
});