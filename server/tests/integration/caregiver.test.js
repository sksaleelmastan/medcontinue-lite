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
  return res.body;
}

const doctor = { name: 'Dr Rao', email: 'rao@example.com', password: 'password123', role: 'doctor' };
const asha = { name: 'Asha', email: 'asha@example.com', password: 'password123', role: 'patient' };
const ravi = { name: 'Ravi', email: 'ravi@example.com', password: 'password123', role: 'patient' };
const carer = { name: 'Sunil', email: 'sunil@example.com', password: 'password123', role: 'caregiver' };

const plan = {
  patientEmail: 'asha@example.com',
  condition: 'Post cardiac surgery',
  startDate: '2026-12-19',
  medications: [{ name: 'Aspirin', dosage: '75 mg', times: ['08:00', '20:00'], durationDays: 30 }],
  vitalRules: [{ type: 'spo2', min: 94, max: 100, criticalMin: 90, criticalMax: 100 }],
};

async function setup() {
  const d = await register(doctor);
  const p = await register(asha);
  const c = await register(carer);
  await request(app).post('/api/plans').set(auth(d.token)).send(plan);
  return { dt: d.token, pt: p.token, ct: c.token, ashaId: p.user._id };
}

async function createInvite(pt) {
  const res = await request(app).post('/api/patient/caregiver-invites').set(auth(pt));
  return res.body.invite;
}

describe('invites', () => {
  test('patient creates an invite with an 8 character code', async () => {
    const { pt } = await setup();
    const res = await request(app).post('/api/patient/caregiver-invites').set(auth(pt));
    expect(res.status).toBe(201);
    expect(res.body.invite.inviteCode).toHaveLength(8);
    expect(res.body.invite.status).toBe('pending');
  });

  test('caregiver accepts and the link becomes active', async () => {
    const { pt, ct } = await setup();
    const invite = await createInvite(pt);
    const res = await request(app)
      .post('/api/caregiver/accept')
      .set(auth(ct))
      .send({ inviteCode: invite.inviteCode });
    expect(res.status).toBe(200);
    expect(res.body.link.status).toBe('active');
  });

  test('a code can be used only once', async () => {
    const { pt, ct } = await setup();
    const invite = await createInvite(pt);
    const body = { inviteCode: invite.inviteCode };
    await request(app).post('/api/caregiver/accept').set(auth(ct)).send(body);
    const again = await request(app).post('/api/caregiver/accept').set(auth(ct)).send(body);
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('INVALID_INVITE');
  });

  test('a revoked invite cannot be accepted', async () => {
    const { pt, ct } = await setup();
    const invite = await createInvite(pt);
    const del = await request(app).delete(`/api/patient/caregiver-invites/${invite._id}`).set(auth(pt));
    expect(del.status).toBe(200);
    const res = await request(app)
      .post('/api/caregiver/accept')
      .set(auth(ct))
      .send({ inviteCode: invite.inviteCode });
    expect(res.status).toBe(404);
  });
});

describe('caregiver views', () => {
  async function linked() {
    const ctx = await setup();
    const invite = await createInvite(ctx.pt);
    await request(app).post('/api/caregiver/accept').set(auth(ctx.ct)).send({ inviteCode: invite.inviteCode });
    return ctx;
  }

  test('caregiver lists the linked patient', async () => {
    const { ct } = await linked();
    const res = await request(app).get('/api/caregiver/patients').set(auth(ct));
    expect(res.status).toBe(200);
    expect(res.body.patients).toHaveLength(1);
    expect(res.body.patients[0].name).toBe('Asha');
  });

  test('summary shows adherence, doses and the latest vitals', async () => {
    const { pt, ct, ashaId } = await linked();
    await request(app).post('/api/patient/vitals').set(auth(pt)).send({ type: 'spo2', value: 97 });
    const res = await request(app).get(`/api/caregiver/patients/${ashaId}/summary`).set(auth(ct));
    expect(res.status).toBe(200);
    expect(res.body.patient.name).toBe('Asha');
    expect(res.body.latestVitals).toHaveLength(1);
    expect(res.body.todaySlots).toHaveLength(2);
  });

  test('an unlinked patient returns 404', async () => {
    const { ct } = await linked();
    const r = await register(ravi);
    const res = await request(app).get(`/api/caregiver/patients/${r.user._id}/summary`).set(auth(ct));
    expect(res.status).toBe(404);
  });

  test('a caregiver cannot write: logging vitals gives 403', async () => {
    const { ct } = await linked();
    const res = await request(app).post('/api/patient/vitals').set(auth(ct)).send({ type: 'spo2', value: 97 });
    expect(res.status).toBe(403);
  });

  test('a patient cannot use caregiver routes (403)', async () => {
    const { pt } = await setup();
    const res = await request(app).get('/api/caregiver/patients').set(auth(pt));
    expect(res.status).toBe(403);
  });
});