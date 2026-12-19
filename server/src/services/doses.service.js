const { DateTime } = require('luxon');

const GRACE_MINUTES = 60;

// All dose slots of one medication on one local day, as UTC Dates.
function slotsForDay(medication, timezone, dateISO) {
  return medication.times.map((time) => {
    const [hour, minute] = time.split(':').map(Number);
    return DateTime.fromISO(dateISO, { zone: timezone })
      .set({ hour, minute, second: 0, millisecond: 0 })
      .toUTC()
      .toJSDate();
  });
}

// pending: not yet due or still inside grace, taken: a log exists, missed: past grace and no log
function slotStatus(scheduledAt, takenAt, now) {
  if (takenAt) return 'taken';
  const graceEnd = new Date(scheduledAt.getTime() + GRACE_MINUTES * 60 * 1000);
  return now > graceEnd ? 'missed' : 'pending';
}

// Can this slot be marked taken now? Not earlier than 60 minutes before it is due.
function canMarkTaken(scheduledAt, now) {
  const earliest = new Date(scheduledAt.getTime() - GRACE_MINUTES * 60 * 1000);
  return now >= earliest;
}

// Taken slots divided by slots whose grace period has passed (taken slots always count).
function adherencePercent(slots) {
  const counted = slots.filter((s) => s.status === 'taken' || s.status === 'missed');
  if (counted.length === 0) return null;
  const taken = counted.filter((s) => s.status === 'taken').length;
  return Math.round((taken / counted.length) * 100);
}

// True if the most recent `threshold` past-grace slots are all missed.
function hasConsecutiveMisses(slots, threshold) {
  const past = slots
    .filter((s) => s.status === 'taken' || s.status === 'missed')
    .sort((a, b) => a.scheduledAt - b.scheduledAt);
  if (past.length < threshold) return false;
  return past.slice(-threshold).every((s) => s.status === 'missed');
}

module.exports = {
  GRACE_MINUTES,
  slotsForDay,
  slotStatus,
  canMarkTaken,
  adherencePercent,
  hasConsecutiveMisses,
};