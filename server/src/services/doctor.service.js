const { CarePlan } = require('../models/CarePlan');
const { Alert } = require('../models/Alert');
const { slotsWithStatus, raiseMissedDoseAlert } = require('./patient.service');
const { adherencePercent } = require('./doses.service');

// The doctor's patients (active plans), flagged patients first.
async function listPatientsForDoctor(doctorId, now) {
  const plans = await CarePlan.find({ doctorId, status: 'active' }).populate('patientId', 'name email');

  const rows = [];
  for (const plan of plans) {
    const slots = await slotsWithStatus(plan, now);
    await raiseMissedDoseAlert(plan, slots);

    const openAlerts = await Alert.find({ planId: plan._id, status: 'open' });
    rows.push({
      patient: { _id: plan.patientId._id, name: plan.patientId.name, email: plan.patientId.email },
      planId: plan._id,
      condition: plan.condition,
      adherencePercent: adherencePercent(slots),
      openAlerts: openAlerts.length,
      hasCritical: openAlerts.some((a) => a.severity === 'critical'),
    });
  }

  return rows.sort((a, b) => {
    if (a.hasCritical !== b.hasCritical) return a.hasCritical ? -1 : 1;
    if (a.openAlerts !== b.openAlerts) return b.openAlerts - a.openAlerts;
    return (a.adherencePercent ?? 101) - (b.adherencePercent ?? 101);
  });
}

module.exports = { listPatientsForDoctor };