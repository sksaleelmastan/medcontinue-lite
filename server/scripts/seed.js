require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const { DateTime } = require('luxon');

const { User } = require('../src/models/User');
const { CarePlan } = require('../src/models/CarePlan');
const { DoseLog } = require('../src/models/DoseLog');
const { VitalReading } = require('../src/models/VitalReading');
const { Alert } = require('../src/models/Alert');
const { hashPassword } = require('../src/services/auth.service');
const { evaluateReading } = require('../src/services/vitals.service');
const { buildSlots } = require('../src/services/schedule.service');

const PASSWORD = 'password123';
const ZONE = 'Asia/Kolkata';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set. Check server/.env');
  await mongoose.connect(uri);

  // Start clean so the script can be run again and again
  await Promise.all(
    [User, CarePlan, DoseLog, VitalReading, Alert].map((m) => m.deleteMany({}))
  );
  await Promise.all([User, CarePlan, DoseLog, VitalReading, Alert].map((m) => m.init()));

  const passwordHash = await hashPassword(PASSWORD);
  const [doctor, asha, ravi] = await User.create([
    { name: 'Dr Rao', email: 'doctor@demo.com', passwordHash, role: 'doctor' },
    { name: 'Asha Patel', email: 'asha@demo.com', passwordHash, role: 'patient' },
    { name: 'Ravi Kumar', email: 'ravi@demo.com', passwordHash, role: 'patient' },
  ]);

  const now = new Date();
  const startDate = DateTime.fromJSDate(now, { zone: ZONE }).startOf('day').minus({ days: 2 }).toJSDate();

  const base = {
    doctorId: doctor._id,
    condition: 'Post cardiac surgery',
    timezone: ZONE,
    startDate,
    medications: [
      { name: 'Aspirin', dosage: '75 mg', times: ['08:00', '20:00'], durationDays: 30 },
      { name: 'Metoprolol', dosage: '25 mg', times: ['09:00'], durationDays: 30 },
    ],
    // Illustrative demo limits only, set by the "doctor". Not medical advice.
    vitalRules: [
      { type: 'spo2', min: 94, max: 100, criticalMin: 90, criticalMax: 100 },
      { type: 'bp_systolic', min: 90, max: 140, criticalMin: 80, criticalMax: 180 },
    ],
  };

  const [ashaPlan, raviPlan] = await CarePlan.create([
    { ...base, patientId: asha._id },
    { ...base, patientId: ravi._id },
  ]);

  const slots = (plan) => buildSlots(plan, now, 3).filter((s) => s.scheduledAt < now);

  // Asha: takes every dose that has come due (good adherence)
  const ashaSlots = slots(ashaPlan);
  await DoseLog.insertMany(
    ashaSlots.map((s) => ({
      planId: ashaPlan._id,
      patientId: asha._id,
      medicationId: s.medicationId,
      scheduledAt: s.scheduledAt,
      takenAt: s.scheduledAt,
    }))
  );

  // Ravi: takes only the first few doses, then misses the rest (poor adherence)
  const raviSlots = slots(raviPlan);
  await DoseLog.insertMany(
    raviSlots.slice(0, 2).map((s) => ({
      planId: raviPlan._id,
      patientId: ravi._id,
      medicationId: s.medicationId,
      scheduledAt: s.scheduledAt,
      takenAt: s.scheduledAt,
    }))
  );

  // Vitals, evaluated with the same rule function the API uses
  async function addVital(patient, plan, type, value, hoursAgo) {
    const rule = plan.vitalRules.find((r) => r.type === type);
    const flag = evaluateReading(rule, value);
    const reading = await VitalReading.create({
      patientId: patient._id,
      planId: plan._id,
      type,
      value,
      flag,
      recordedAt: new Date(now.getTime() - hoursAgo * 3600 * 1000),
    });
    if (flag !== 'normal') {
      await Alert.create({
        patientId: patient._id,
        doctorId: doctor._id,
        planId: plan._id,
        kind: 'vital',
        severity: flag,
        sourceReadingId: reading._id,
        dedupeKey: `vital:${reading._id}`,
      });
    }
  }

  for (const [value, hours] of [[97, 44], [98, 30], [96, 20], [97, 6]]) {
    await addVital(asha, ashaPlan, 'spo2', value, hours);
  }
  for (const [value, hours] of [[95, 44], [93, 30], [91, 20], [87, 3]]) {
    await addVital(ravi, raviPlan, 'spo2', value, hours);
  }
  for (const [value, hours] of [[128, 40], [132, 26], [138, 12]]) {
    await addVital(asha, ashaPlan, 'bp_systolic', value, hours);
  }

  console.log('Seeded. Log in with password "password123" as:');
  console.log('  doctor@demo.com  (doctor)');
  console.log('  asha@demo.com    (patient, good adherence)');
  console.log('  ravi@demo.com    (patient, flagged)');
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});