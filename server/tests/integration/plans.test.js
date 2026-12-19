const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret';
  process.env.JWT_EXPIRES_IN = '1h';
  await db.connect();
  const { CarePlan } = require('../../src/models/CarePlan');
  await CarePlan.init();
});
afterEach(async () => {
  await db.clear();
});
afterAll(async () => {
  await db.disconnect();
});

async function register(user) {
  const res = await request(app).post('/api/auth/register').send(user);
  return res.body.token;
}

const doctor = { name: 'Dr Rao', email: 'rao@example.com', password: 'password123', role: 'doctor' };
const doctor2 = { name: 'Dr Sen', email: 'sen@example.com', password: 'password123', role: 'doctor' };
const patient = { name: 'Asha', email: 'asha@example.com', password: 'password123', role: 'patient' };

const planBody = {
  patientEmail: 'asha@example.com',
  condition: 'Post cardiac surgery',
  startDate: '2026-12-19',
  medications: [{ name: 'Aspirin', dosage: '75 mg', times: ['08:00', '20:00'], durationDays: 30 }],
  vitalRules: [{ type: 'spo2', min: 94, max: 100, criticalMin: 90, criticalMax: 100 }],
};

describe('POST /api/plans', () => {
  test('doctor creates a plan for a registered patient', async () => {
    const dt = await register(doctor);
    await register(patient);
    const res = await request(app).post('/api/plans').set('Authorization', `Bearer ${dt}`).send(planBody);
    expect(res.status).toBe(201);
    expect(res.body.plan.status).toBe('active');
    expect(res.body.plan.medications).toHaveLength(1);
  });

  test('unknown patient email returns 404', async () => {
    const dt = await register(doctor);
    const res = await request(app).post('/api/plans').set('Authorization', `Bearer ${dt}`).send(planBody);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('PATIENT_NOT_FOUND');
  });

  test('second active plan for the same patient returns 409', async () => {
    const dt = await register(doctor);
    await register(patient);
    await request(app).post('/api/plans').set('Authorization', `Bearer ${dt}`).send(planBody);
    const res = await request(app).post('/api/plans').set('Authorization', `Bearer ${dt}`).send(planBody);
    expect(res.status).toBe(409);
  });

  test('invalid body returns 400', async () => {
    const dt = await register(doctor);
    const res = await request(app)
      .post('/api/plans')
      .set('Authorization', `Bearer ${dt}`)
      .send({ ...planBody, medications: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('vital rule with limits out of order returns 400', async () => {
    const dt = await register(doctor);
    const bad = { ...planBody, vitalRules: [{ type: 'spo2', min: 94, max: 100, criticalMin: 95, criticalMax: 100 }] };
    const res = await request(app).post('/api/plans').set('Authorization', `Bearer ${dt}`).send(bad);
    expect(res.status).toBe(400);
  });

  test('a patient gets 403', async () => {
    await register(patient);
    const pt = await register({ ...patient, email: 'p2@example.com' });
    const res = await request(app).post('/api/plans').set('Authorization', `Bearer ${pt}`).send(planBody);
    expect(res.status).toBe(403);
  });

  test('no token gets 401', async () => {
    const res = await request(app).post('/api/plans').send(planBody);
    expect(res.status).toBe(401);
  });
});

describe('GET /api/plans', () => {
  test('doctor lists only their own plans', async () => {
    const dt = await register(doctor);
    const dt2 = await register(doctor2);
    await register(patient);
    await request(app).post('/api/plans').set('Authorization', `Bearer ${dt}`).send(planBody);

    const mine = await request(app).get('/api/plans').set('Authorization', `Bearer ${dt}`);
    const theirs = await request(app).get('/api/plans').set('Authorization', `Bearer ${dt2}`);
    expect(mine.body.plans).toHaveLength(1);
    expect(theirs.body.plans).toHaveLength(0);
  });

  test('another doctor cannot read my plan (404)', async () => {
    const dt = await register(doctor);
    const dt2 = await register(doctor2);
    await register(patient);
    const created = await request(app).post('/api/plans').set('Authorization', `Bearer ${dt}`).send(planBody);
    const id = created.body.plan._id;

    const own = await request(app).get(`/api/plans/${id}`).set('Authorization', `Bearer ${dt}`);
    const other = await request(app).get(`/api/plans/${id}`).set('Authorization', `Bearer ${dt2}`);
    expect(own.status).toBe(200);
    expect(other.status).toBe(404);
  });
});