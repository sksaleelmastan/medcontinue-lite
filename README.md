# MedContinue-lite

A post-discharge care tracker built with the MERN stack (MongoDB, Express.js, React.js, Node.js).

After hospital discharge, patients forget medicines, skip vitals and ignore warning signs, while the doctor finds out only at the next visit. MedContinue-lite lets a doctor give a discharged patient a structured care plan (medicines plus vital-sign limits). The patient logs doses and vitals every day. The system raises alerts when a reading is out of range or doses are missed, and the doctor sees the patients who need attention first.

> The app does not diagnose or give medical advice. Every limit is set by the doctor, and the limits in the seed data are illustrative only.

## Screenshots

| Login | Patient | Doctor | New care plan |
|---|---|---|---|
| ![Login](docs/screenshots/login.png) | ![Patient](docs/screenshots/patient.png) | ![Doctor](docs/screenshots/doctor.png) | ![New plan](docs/screenshots/new-plan.png) |

## Features

**Authentication and roles**
- Register and log in (JWT). Roles: `doctor` and `patient`.
- Role-based access control: a patient gets 403 on doctor routes and the reverse. A resource you do not own returns 404, so its existence is not leaked.

**Doctor**
- Creates a care plan for a registered patient (found by email): medicines with dose times, and vital limits (`criticalMin`, `min`, `max`, `criticalMax`).
- Dashboard lists patients with adherence and open alerts, with the patients who need attention first.
- Alert lifecycle: open, acknowledged, resolved. Backward moves are rejected (409).

**Patient**
- "Today" view with each dose shown as taken, pending or missed.
- Mark a dose taken. Repeating it is safe (idempotent), and a dose cannot be marked more than 60 minutes early.
- Log vitals (SpO2, blood pressure, glucose, temperature). The reply says at once whether the value was normal or alerted the doctor. Impossible values (for example SpO2 150) are rejected with 422.
- Recent readings history.

**Automatic alerts**
- A reading outside `min`/`max` creates a warning alert. Outside the critical limits creates a critical alert. A value exactly on a limit is normal (limits are inclusive).
- Missing the last N doses (default 3) creates a missed-dose alert. A unique `dedupeKey` means reloading a page never creates duplicates.

## Technologies used

| Area | Technology |
|---|---|
| Database | MongoDB Atlas, Mongoose |
| Server | Node.js, Express 5, zod (validation), jsonwebtoken, bcryptjs, luxon (time zones), helmet, cors, morgan, dotenv |
| Client | React, Vite, React Router, axios |
| Tests | Jest, Supertest |
| AI tool | Code0 VS Code extension |

## Application architecture

```
medcontinue-lite/
  server/
    src/
      app.js          builds the Express app (no port, easy to test)
      server.js       connects to MongoDB and starts the app
      config/         database connection
      models/         User, CarePlan, DoseLog, VitalReading, Alert
      routes/         URL to controller wiring
      controllers/    thin request handlers
      services/       business logic as pure functions (vital rules, dose slots, adherence)
      middleware/     authenticate, requireRole, validate, central error handler
      validators/     zod request schemas
      utils/          AppError, injectable clock
    tests/            unit and integration tests
    scripts/seed.js   demo data
  client/
    src/              pages, auth context, protected routes, API client
  docs/screenshots/
  DECISIONS.md        design decisions and business rules
  AI_LOG.md           how Code0 was used and verified
```

Key design decisions (full list in `DECISIONS.md`):
- **Dose status is derived, not stored.** A `DoseLog` row exists only when a dose is taken. Taken, pending and missed are computed from the clock each time, so no background jobs are needed.
- **The database is the last line of defence.** Unique indexes make "one active plan per patient", "one log per dose slot" and "one alert per dedupe key" hold even when two requests race.
- **Business rules are pure functions** in `services/` with an injected clock, so tests are exact.
- **One error format** everywhere: `{ "error": { "code", "message", "details" } }`.

### API overview

| Area | Endpoints | Role |
|---|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | public / any |
| Plans | `POST /api/plans`, `GET /api/plans`, `GET /api/plans/:id` | doctor |
| Doctor | `GET /api/doctor/patients` | doctor |
| Alerts | `GET /api/alerts?status=`, `PATCH /api/alerts/:id` | doctor |
| Patient | `GET /api/patient/today`, `POST /api/patient/doses`, `POST /api/patient/vitals`, `GET /api/patient/vitals` | patient |

## Setup and installation

**Requirements:** Node.js 20 or newer, and a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

```bash
git clone https://github.com/sksaleelmastan/medcontinue-lite.git
cd medcontinue-lite

cd server
npm install
cp .env.example .env     # then edit .env (see below)

cd ../client
npm install
```

Edit `server/.env`:

| Variable | Meaning |
|---|---|
| `PORT` | API port (5000) |
| `MONGODB_URI` | Atlas connection string for the `medcontinue` database |
| `JWT_SECRET` | a long random string, for example from `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_EXPIRES_IN` | token lifetime, for example `8d` |
| `TEST_MONGODB_URI` | connection string for a separate