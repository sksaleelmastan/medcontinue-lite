# MedContinue-lite: Decisions File

Shaik Saleel Mastan · Frigga Cloud assessment (MERN) · December 2026

This file is the single source of truth before any code is written. If a feature is not here, it does not get built. Deadline per the email: 72 hours from Dec 17, 1:16 PM, so about **Dec 20, 1:16 PM**. Confirm the submission address with HR, because the email’s submission line is a blank placeholder.

## 1. Problem and pitch

After hospital discharge, patients forget medicines, skip vitals and ignore warning signs, while the doctor finds out only at the next visit and family members have no visibility.

**MedContinue-lite** lets a doctor give a discharged patient a structured care plan (medicines plus vital limits). The patient logs doses and vitals daily. The system raises alerts when a reading is out of range or doses are missed, the doctor sees who needs attention first, and a caregiver gets a read-only view.

**Important framing:** the app does not diagnose or give medical advice. Every threshold is set by the doctor. Demo values in seed data are illustrative only.

## 2. Users and roles

| Role | Can do | Cannot do |
| --- | --- | --- |
| Doctor | Create and edit care plans for patients, see own patients ranked by risk, acknowledge and resolve alerts | See other doctors’ patients |
| Patient | See today’s doses, mark a dose taken, log vitals, view own history, invite a caregiver | See anyone else’s data, edit the plan |
| Caregiver | View a linked patient’s adherence, latest vitals and alert status | Write anything, see unlinked patients |

No admin role. Roles are chosen at registration (limitation: no doctor verification).

## 3. Scope

**Must have**

- Register, login, JWT auth, role-based access control (RBAC)
- Care plan with medicines and per-vital limits
- Daily dose checklist and vitals logging
- Automatic alerts: out-of-range vitals and consecutive missed doses
- Doctor dashboard with flagged patients first
- Patient history with a trend chart
- Caregiver invite and read-only summary
- Seed script, tests, README, AI log

**Will NOT build** (listed in README as roadmap)

- Emergency SOS and hospital routing, hospital discovery, appointment booking
- Voice, SMS and WhatsApp reminders, push notifications
- ML readmission risk scoring, multi-language, offline mode, in-app chat, ABDM integration
- Configurable caregiver visibility, file uploads, admin panel

## 4. Core workflows

1. **Plan creation:** the doctor enters a registered patient’s email, adds medicines (name, dosage, times per day, duration) and vital rules, then saves. A patient has at most one active plan.
2. **Daily use:** the patient opens Today, sees dose slots (taken, due, missed), taps to mark a dose taken and logs vitals.
3. **Alerting:** a reading outside limits creates an alert (warning or critical). Missing N consecutive doses creates a missed-dose alert.
4. **Doctor review:** the dashboard lists patients ranked by open alerts and adherence. The doctor acknowledges, then resolves.
5. **Caregiver:** the patient generates an invite code, the caregiver enters it, and then sees a read-only summary.

## 5. Business rules (the logic to unit-test)

**Dose slots.** A medicine has times of day (for example 08:00 and 20:00) interpreted in the plan’s time zone (default Asia/Kolkata). Timestamps are stored in UTC. A slot is identified by (planId, medicationId, scheduledAt).

**Dose status is derived, not stored.** A DoseLog row exists only when a dose is taken (unique on planId + medicationId + scheduledAt). Status: taken if a log exists. Missed if no log and scheduledAt + 60 minutes grace is in the past. Otherwise pending. This avoids background jobs.

**Adherence %** = taken slots ÷ scheduled slots whose grace period has passed, over a date range.

**Vital rules.** Each rule has type, min, max, criticalMin, criticalMax. Value outside [min, max] gives a warning. Outside [criticalMin, criticalMax] gives critical. A value exactly on a limit is normal (inclusive).

**Sanity bounds (engineering, not clinical).** Reject impossible inputs before rules run, for example SpO2 must be 0 to 100, temperature 30 to 45 °C, glucose 20 to 800 mg/dL.

**Missed-dose alert.** If the last N (default 3) slots that have passed their grace window are all untaken, create one alert. Deduplicate with a key so reloading never creates duplicates.

**Alert lifecycle:** open → acknowledged → resolved. Only the plan’s doctor can change status.

**Evaluation timing.** Missed-dose checks run lazily whenever a patient’s Today or a doctor’s dashboard is requested. A fixed clock is injected in tests.

## 6. Data model (6 collections)

- **User:** name, email (unique), passwordHash, role (doctor | patient | caregiver), createdAt
- **CarePlan:** doctorId, patientId, condition, timezone, startDate, status (active | ended), medications[ {\_id, name, dosage, times[], durationDays} ], vitalRules[ {type, min, max, criticalMin, criticalMax} ], missedDoseThreshold. Unique partial index: one active plan per patient.
- **DoseLog:** planId, patientId, medicationId, scheduledAt, takenAt. Unique (planId, medicationId, scheduledAt).
- **VitalReading:** patientId, planId, type (bp\_systolic | bp\_diastolic | glucose | spo2 | temperature), value, recordedAt, flag (normal | warning | critical)
- **Alert:** patientId, doctorId, planId, kind (vital | missed\_dose), severity, status, sourceReadingId, dedupeKey (unique), createdAt, acknowledgedAt, resolvedAt
- **CaregiverLink:** patientId, caregiverId (nullable until accepted), inviteCode (unique), status (pending | active | revoked)

## 7. API list (about 22 endpoints)

All under `/api`. Auth via `Authorization: Bearer <token>`.

| Area | Method and path | Role |
| --- | --- | --- |
| Auth | POST /auth/register · POST /auth/login · GET /auth/me | public / any |
| Plans | POST /plans · GET /plans · GET /plans/:id · PATCH /plans/:id | doctor |
| Doctor | GET /doctor/patients · GET /doctor/patients/:patientId/summary | doctor |
| Alerts | GET /alerts?status= · PATCH /alerts/:id | doctor |
| Patient | GET /patient/today · POST /patient/doses · POST /patient/vitals · GET /patient/vitals · GET /patient/summary | patient |
| Invites | POST /patient/caregiver-invites · DELETE /patient/caregiver-invites/:id | patient |
| Caregiver | POST /caregiver/accept · GET /caregiver/patients · GET /caregiver/patients/:patientId/summary | caregiver |

**Behaviour decisions**

- Marking a dose taken twice is idempotent: the second call returns the existing log, and the unique index is the backstop.
- A dose can only be marked for a valid slot of the active plan, no earlier than 60 minutes before it is due.
- Accessing a resource you don’t own returns 404 (don’t leak existence). The wrong role returns 403.

## 8. Stack and folder structure

**Server:** Express, Mongoose, zod (validation), jsonwebtoken, bcryptjs, luxon (time zones), helmet, cors, morgan. **Client:** React with Vite, React Router, axios, recharts. **Tests:** Jest, Supertest, mongodb-memory-server.

```
server/
  src/{config, models, routes, controllers, services, middleware, utils}
  tests/{unit, integration}
  scripts/seed.js
client/
  src/{pages, components, api, context}
README.md   AI_LOG.md   DECISIONS.md   .env.example
```

Rule: business logic (dose slots, adherence, rule evaluation) lives in `services/` as plain functions with no database calls where possible, so it is easy to test and easy to explain.

## 9. Validation and error conventions

- Request bodies validated with zod. Failure returns 400 with a field-level message list.
- 401 for missing or invalid token, 403 for wrong role, 404 for not found or not yours, 409 for conflicts (duplicate email, second active plan), 422 reserved for impossible vital values.
- One central error-handling middleware returns `{ error: { code, message, details } }`. No stack traces in responses.
- Passwords: minimum length, bcrypt hashed, never returned.

## 10. Testing plan

**Unit:** threshold boundaries (exactly on the limit, just over, critical), slot generation across a time-zone boundary, adherence maths, missed-dose consecutive logic, dedupe key.

**Integration (Supertest):** register and login, validation failures, duplicate dose marking, vital submission creating the right alert, plan conflict (409), and **permissions**: patient A cannot read patient B, caregiver cannot write, doctor sees only own patients, wrong role gets 403.

**Manual:** full workflow in the browser with seed data, plus Postman checks of raw responses and Mongo Compass checks of stored documents. Record every bug found and fixed in the README.

## 11. Code0 usage plan (document 3 to 5 in AI\_LOG.md)

For each entry log: task, what you asked, what Code0 produced, **how you independently verified it**, final outcome, what you changed.

1. Planning the RBAC middleware and ownership checks
2. Flow Trace on “vital submitted to alert created” to confirm the path through the code
3. Impact Analysis before adding a new vital type
4. Debugging a real bug (for example a time-zone edge case)
5. Generating permission tests, then verifying expected results by hand

Confirm the exact feature names inside the extension. They come from Frigga’s website, not from using it. Also keep a short friction log (anything slow, confusing or wrong), because the role includes giving Code0 feedback.

## 12. Build order and Git plan

1. Repo, `.gitignore`, `.env.example`, server skeleton, health route
2. Models and indexes
3. Auth and RBAC middleware (with tests)
4. Core services (slots, adherence, rule evaluation) with unit tests first
5. Plans and patient APIs, then alerts, doctor, and caregiver APIs
6. Seed script
7. Frontend: auth, patient Today, vitals form, doctor dashboard, patient detail with chart, plan form, caregiver view
8. Loading, empty and error states
9. Screenshots or a short demo video
10. README, then a fresh-clone test of your own setup steps

One branch per step, small commits, and a pull request with a clear description into `main`.

## 13. Deliverables checklist (from the email)

- Public repo with README: name and description, features, technologies, architecture, setup, run instructions, screenshots or demo
- AI development section: 3 to 5 specific Code0 tasks with verification
- Known limitations documented
- Repo link plus demo link emailed back
- You can explain every file

## 14. Known limitations (draft for README)

- No real notifications (alerts are in-app only)
- Thresholds are doctor-set and not clinical advice
- No doctor verification at registration
- Single time zone per plan, one active plan per patient
- Missed doses are evaluated lazily, not in real time
- Token stored in the browser (production would use httpOnly cookies)

## 15. Open decisions

- Final app name for the README
- Whether to deploy a live demo (free hosting) or rely on screenshots and a video
- Default missed-dose threshold (proposed: 3)
