# MedContinue-lite

A post-discharge care tracker built with the MERN stack (MongoDB, Express.js, React.js, Node.js).

After hospital discharge, patients forget medicines, skip vitals and ignore warning signs, while the doctor finds out only at the next visit and family members have no visibility. MedContinue-lite lets a doctor give a discharged patient a structured care plan (medicines plus vital-sign limits). The patient logs doses and vitals every day. The system raises alerts when a reading is out of range or doses are missed, the doctor sees the patients who need attention first, and a family caregiver gets a read-only view.

> The app does not diagnose or give medical advice. Every limit is set by the doctor, and the limits in the seed data are illustrative only.

## Screenshots

| Login | Patient | Doctor | New care plan |
|---|---|---|---|
| ![Login](docs/screenshots/login.png) | ![Patient](docs/screenshots/patient.png) | ![Doctor](docs/screenshots/doctor.png) | ![New plan](docs/screenshots/new-plan.png) |

## Features

**Authentication and roles**
- Register and log in (JWT). Roles: `doctor`, `patient` and `caregiver`.
- Role-based access control: a role gets 403 on routes meant for another role. A resource you do not own returns 404, so its existence is not leaked.

**Doctor**
- Creates a care plan for a registered patient (found by email): medicines with dose times, and vital limits (`criticalMin`, `min`, `max`, `criticalMax`).
- Dashboard lists patients with adherence and open alerts, with the patients who need attention first.
- Alert lifecycle: open, acknowledged, resolved. Backward moves are rejected (409).

**Patient**
- "Today" view with each dose shown as taken, pending or missed.
- Mark a dose taken. Repeating it is safe (idempotent), and a dose cannot be marked more than 60 minutes early.
- Log vitals (SpO2, blood pressure, glucose, temperature). The reply says at once whether the value was normal or alerted the doctor. Impossible values (for example SpO2 150) are rejected with 422.
- Recent readings history.
- Creates an invite code to give a family member read-only access, and can revoke it.

**Caregiver (family member)**
- Registers as a caregiver and links to a patient with the patient's invite code. A code works once.
- Read-only summary: adherence, today's doses, latest vitals and open alert count. Every write route returns 403 for caregivers, and an unlinked patient returns 404.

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
      models/         User, CarePlan, DoseLog, VitalReading, Alert, CaregiverLink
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
- **The database is the last line of defence.** Unique indexes make "one active plan per patient", "one log per dose slot", "one alert per dedupe key" and "one use per invite code" hold even when two requests race.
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
| Invites | `POST /api/patient/caregiver-invites`, `DELETE /api/patient/caregiver-invites/:id` | patient |
| Caregiver | `POST /api/caregiver/accept`, `GET /api/caregiver/patients`, `GET /api/caregiver/patients/:patientId/summary` | caregiver |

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
| `TEST_MONGODB_URI` | connection string for a separate `medcontinue_test` database, used only by tests |

## Running the application

Open two terminals.

```bash
# Terminal 1: API on http://localhost:5000
cd server
npm run seed     # optional: loads demo data (see below)
npm run dev

# Terminal 2: web app on http://localhost:5173
cd client
npm run dev
```

Open `http://localhost:5173`. The Vite dev server forwards `/api` requests to the API.

**Demo accounts** (created by `npm run seed`, password `password123`):

| Email | Role |
|---|---|
| `doctor@demo.com` | doctor |
| `asha@demo.com` | patient, good adherence |
| `ravi@demo.com` | patient, flagged with alerts |

To try the caregiver flow: sign in as `asha@demo.com`, click **Create invite code**, then sign out, register a new account with the role **Caregiver**, and enter the code.

> `npm run seed` clears the app collections in the database named in `MONGODB_URI`.

## Running the tests

```bash
cd server
npm test
```

88 tests (unit and integration) run against the separate `medcontinue_test` database. The test helper refuses to run unless the connection string names `medcontinue_test`, so real data is never touched.

Tests cover: registration, login and token handling, role checks (401, 403, 404), plan validation and the one-active-plan rule, idempotent dose marking, the "too early" rule, vital evaluation with inclusive limits, alert creation and deduplication, the alert lifecycle, caregiver invites (single use, revoke) and read-only access, time-zone slot generation (including a daylight-saving change), adherence and consecutive-miss logic.

## AI development experience (Code0)

I used the Code0 VS Code extension (OpenRouter free models, mode "asks first", never allowed to open `.env`) on four tasks. For each one I checked Code0's claims against the real code or by running something, and the full write-ups, including what Code0 got wrong, are in [`AI_LOG.md`](AI_LOG.md). Problems I met with the tool are in [`CODE0_FRICTION.md`](CODE0_FRICTION.md).

1. **Entry 1, tracing a request:** asked Code0 to trace `GET /api/auth/me` with an expired token. The flow was right, but it invented a `details: null` field. I proved the real response by sending an expired token.
2. **Entry 2, flow trace "vital submitted → alert created":** the overall picture was usable, but it got the warning-versus-critical rule backwards, misplaced `SANITY_BOUNDS`, and named the collection wrongly. I confirmed each fact with a test and a one-line check.
3. **Entry 3, finding untested edge cases:** Code0 found real gaps in the dose logic but gave wrong reasons for some (DST tests on a function that cannot be affected by DST), and its two ".5 rounding" tests were not .5 cases. I declined its file overwrite and wrote 13 verified tests myself.
4. **Practice run (Entry 0), summarising the repo:** the summary mixed up which file held which details, which showed me early that its output must be checked against the files.

## Testing and bugs found

- **Time-zone and clock handling:** all time logic takes the current time as a parameter, so "missed" and "too early" are tested at exact minutes.
- **Mongoose 9 versus in-memory MongoDB:** the in-memory test server rejected Mongoose's connection handshake, so integration tests use a separate Atlas database with a safety check.
- **Mongoose deprecation:** `findOneAndUpdate({ new: true })` is deprecated. Replaced with `returnDocument: 'after'`.
- **Sign-out showed a blank "Signed in as":** the placeholder page had no route guard. Added `ProtectedRoute`, which also blocks a role from opening another role's pages.
- **Patient with no plan saw a generic error:** the client now shows a clear "no care plan yet" message for the `NO_ACTIVE_PLAN` code.

## Known limitations

- No vitals trend chart yet (planned).
- No real notifications. Alerts appear in the doctor dashboard only.
- Thresholds are doctor-set and are not clinical advice. There is no doctor verification at registration.
- One time zone per plan, one active plan per patient, one medicine and one vital rule per plan in the UI (the API accepts several).
- Missed doses are evaluated when a page is requested, not in real time.
- The login token is kept in browser `localStorage` (production should use httpOnly cookies).
- The seed data and the Atlas network rule `0.0.0.0/0` are for development only.
- No live deployment: run it locally with the steps above.

## License

MIT