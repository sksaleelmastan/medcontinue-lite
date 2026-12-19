const { DateTime } = require('luxon');
const { slotsForDay } = require('./doses.service');

// All dose slots of a plan for the last `daysBack` local days (today included).
function buildSlots(plan, now, daysBack = 3) {
  const zone = plan.timezone;
  const today = DateTime.fromJSDate(now, { zone }).startOf('day');
  const start = DateTime.fromJSDate(plan.startDate, { zone }).startOf('day');
  const slots = [];

  for (let i = daysBack - 1; i >= 0; i--) {
    const day = today.minus({ days: i });
    if (day < start) continue;
    const dayIndex = Math.round(day.diff(start, 'days').days);

    for (const med of plan.medications) {
      if (dayIndex >= med.durationDays) continue;
      for (const scheduledAt of slotsForDay(med, zone, day.toISODate())) {
        slots.push({
          medicationId: String(med._id),
          medicationName: med.name,
          dosage: med.dosage,
          scheduledAt,
          day: day.toISODate(),
        });
      }
    }
  }
  return slots.sort((a, b) => a.scheduledAt - b.scheduledAt);
}

module.exports = { buildSlots };