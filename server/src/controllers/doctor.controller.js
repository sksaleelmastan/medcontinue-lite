const { Alert } = require('../models/Alert');
const { ALERT_STATUSES } = require('../models/constants');
const AppError = require('../utils/AppError');
const clock = require('../utils/clock');
const { listPatientsForDoctor } = require('../services/doctor.service');

async function getPatients(req, res) {
  const patients = await listPatientsForDoctor(req.user._id, clock.now());
  res.json({ patients });
}

async function listAlerts(req, res) {
  const filter = { doctorId: req.user._id };
  if (ALERT_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const alerts = await Alert.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('patientId', 'name email');
  res.json({ alerts });
}

// open -> acknowledged -> resolved. Only the plan's doctor can change it.
async function updateAlert(req, res) {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) {
    throw new AppError(404, 'NOT_FOUND', 'Alert not found');
  }
  const alert = await Alert.findOne({ _id: req.params.id, doctorId: req.user._id });
  if (!alert) {
    throw new AppError(404, 'NOT_FOUND', 'Alert not found');
  }

  const next = req.body.status;
  const allowed =
    (alert.status === 'open' && (next === 'acknowledged' || next === 'resolved')) ||
    (alert.status === 'acknowledged' && next === 'resolved');
  if (!allowed) {
    throw new AppError(409, 'INVALID_TRANSITION', `Cannot change an alert from ${alert.status} to ${next}`);
  }

  alert.status = next;
  if (next === 'acknowledged') alert.acknowledgedAt = clock.now();
  if (next === 'resolved') alert.resolvedAt = clock.now();
  await alert.save();
  res.json({ alert });
}

module.exports = { getPatients, listAlerts, updateAlert };