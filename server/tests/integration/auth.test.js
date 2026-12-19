const request = require('supertest');
const express = require('express');
const app = require('../../src/app');
const db = require('../helpers/db');
const { authenticate, requireRole } = require('../../src/middleware/auth');
const errorHandler = require('../../src/middleware/errorHandler');

const doctor = { name: 'Dr Rao', email: 'rao@example.com', password: 'password123', role: 'doctor' };
const patient = { name: 'Asha', email: 'asha@example.com', password: 'password123', role: 'patient' };

const roleApp = express();
roleApp.get('/doctor-only', authenticate, requireRole('doctor'), (req, res) => res.json({ ok: true }));
roleApp.use(errorHandler);

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret';
  process.env.JWT_EXPIRES_IN = '1h';
  await db.connect();
});

afterEach(async () => {
  await db.clear();
});

afterAll(async () => {
  await db.disconnect();
});

describe('POST /api/auth/register', () => {
  test('creates a user, returns a token, hides passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send(doctor);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('rao@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test('duplicate email returns 409', async () => {
    await request(app).post('/api/auth/register').send(doctor);
    const res = await request(app).post('/api/auth/register').send(doctor);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  test('invalid input returns 400 with 4 field errors', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'x', password: '123', role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toHaveLength(4);
  });
});

describe('POST /api/auth/login', () => {
  test('correct credentials return a token', async () => {
    await request(app).post('/api/auth/register').send(doctor);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: doctor.email, password: doctor.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('wrong password returns 401', async () => {
    await request(app).post('/api/auth/register').send(doctor);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: doctor.email, password: 'wrongpass' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('unknown email returns the same 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});

describe('GET /api/auth/me', () => {
  test('valid token returns the user', async () => {
    const reg = await request(app).post('/api/auth/register').send(doctor);
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('rao@example.com');
  });

  test('missing token returns 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('tampered token returns 401', async () => {
    const reg = await request(app).post('/api/auth/register').send(doctor);
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}x`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });
});

describe('requireRole', () => {
  test('doctor is allowed', async () => {
    const reg = await request(app).post('/api/auth/register').send(doctor);
    const res = await request(roleApp)
      .get('/doctor-only')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(res.status).toBe(200);
  });

  test('patient gets 403', async () => {
    const reg = await request(app).post('/api/auth/register').send(patient);
    const res = await request(roleApp)
      .get('/doctor-only')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});