const { DateTime } = require('luxon');
const { CarePlan } = require('../models/CarePlan');
const { DoseLog } = require('../models/DoseLog');
const { VitalReading } = require('../models/VitalReading');
const { Alert } = require('../models/Alert');
const { VITAL_TYPES } = require('../models/constants');
const AppError = require('../utils/AppError');
const clock = require('../utils/clock');
const { canMarkTaken, adherencePercent } = require('../services/doses.service');
const { isPlausible, evaluateReading } = require('../services/vitals.service');
const { buildSlots } = require('../services/schedule.service');
const { slotsWithStatus, raiseMissedDoseAlert } = require('../services/patient.service');

async function getActivePlan(patientId) {
  const plan = await CarePlan.findOne({ patientId, status: 'active' });
  if (!plan) {
    throw new AppError(404, 'NO_ACTIVE_PLAN', 'You have no active care plan');
  }
  return plan;
}

async function getToday(req, res) {
  const now = clock.now();
  const plan = await getActivePlan(req.user._id);
  const slots = await slotsWithStatus(plan, now);

  await raiseMissedDoseAlert(plan, slots);

  const date = DateTime.fromJSDate(now, { zone: plan.timezone }).toISODate();
  res.json({
    date,
    slots: slots.filter((s) => s.day === date),
    adherencePercent: adherencePercent(slots),
  });
}

async function markDose(req, res) {
  const now = clock.now();
  const plan = await getActivePlan(req.user._id);
  const { medicationId, scheduledAt } = req.body;

  const slot = buildSlots(plan, now).find(
    (s) => s.medicationId === medicationId && s.scheduledAt.getTime() === scheduledAt.getTime()
  );
  if (!slot) {
    throw new AppError(404, 'SLOT_NOT_FOUND', 'No such dose in your plan');
  }
  if (!canMarkTaken(slot.scheduledAt, now)) {
    throw new AppError(400, 'TOO_EARLY', 'This dose cannot be marked more than 60 minutes early');
  }

  // Idempotent: marking the same slot twice returns the existing log
  const log = await DoseLog.findOneAndUpdate(
    { planId: plan._id, medicationId, scheduledAt: slot.scheduledAt },
    { $setOnInsert: { patientId: req.user._id, takenAt: now } },
    { upsert: true, returnDocument: 'after' }
  );
  res.json({ log });
}

async function logVital(req, res) {
  const now = clock.now();
  const plan = await getActivePlan(req.user._id);
  const { type, value } = req.body;

  if (!isPlausible(type, value)) {
    throw new AppError(422, 'IMPLAUSIBLE_VALUE', `${value} is not a possible value for ${type}`);
  }

  const rule = plan.vitalRules.find((r) => r.type === type);
  const flag = rule ? evaluateReading(rule, value) : 'normal';

  const reading = await VitalReading.create({
    patientId: req.user._id,
    planId: plan._id,
    type,
    value,
    recordedAt: now,
    flag,
  });

  let alert = null;
  if (flag !== 'normal') {
    alert = await Alert.create({
      patientId: req.user._id,
      doctorId: plan.doctorId,
      planId: plan._id,
      kind: 'vital',
      severity: flag,
      sourceReadingId: reading._id,
      dedupeKey: `vital:${reading._id}`,
    });
  }
  res.status(201).json({ reading, alert });
}

async function listVitals(req, res) {
  const filter = { patientId: req.user._id };
  if (VITAL_TYPES.includes(req.query.type)) filter.type = req.query.type;
  const readings = await VitalReading.find(filter).sort({ recordedAt: -1 }).limit(50);
  res.json({ readings });
}

module.exports = { getToday, markDose, logVital, listVitals };