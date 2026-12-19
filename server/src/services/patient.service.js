const { DoseLog } = require('../models/DoseLog');
const { Alert } = require('../models/Alert');
const { slotStatus, hasConsecutiveMisses } = require('./doses.service');
const { buildSlots } = require('./schedule.service');

// Slots of the last few days, each with its derived status.
async function slotsWithStatus(plan, now, daysBack = 3) {
  const slots = buildSlots(plan, now, daysBack);
  if (slots.length === 0) return [];

  const logs = await DoseLog.find({
    planId: plan._id,
    scheduledAt: { $in: slots.map((s) => s.scheduledAt) },
  });
  const takenAtByKey = new Map(
    logs.map((l) => [`${l.medicationId}|${l.scheduledAt.getTime()}`, l.takenAt])
  );

  return slots.map((s) => {
    const takenAt = takenAtByKey.get(`${s.medicationId}|${s.scheduledAt.getTime()}`) || null;
    return { ...s, takenAt, status: slotStatus(s.scheduledAt, takenAt, now) };
  });
}

// Creates a missed-dose alert if the last N past slots are all missed. The unique
// dedupeKey means reloading the page can never create the same alert twice.
async function raiseMissedDoseAlert(plan, slots) {
  if (!hasConsecutiveMisses(slots, plan.missedDoseThreshold)) return;

  const past = slots.filter((s) => s.status !== 'pending');
  const last = past[past.length - 1];
  const dedupeKey = `missed:${plan._id}:${last.scheduledAt.toISOString()}`;

  await Alert.updateOne(
    { dedupeKey },
    {
      $setOnInsert: {
        patientId: plan.patientId,
        doctorId: plan.doctorId,
        planId: plan._id,
        kind: 'missed_dose',
        severity: 'warning',
        status: 'open',
      },
    },
    { upsert: true }
  );
}

module.exports = { slotsWithStatus, raiseMissedDoseAlert };