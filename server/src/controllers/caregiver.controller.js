const crypto = require('crypto');
const { DateTime } = require('luxon');
const { CaregiverLink } = require('../models/CaregiverLink');
const { CarePlan } = require('../models/CarePlan');
const { VitalReading } = require('../models/VitalReading');
const { Alert } = require('../models/Alert');
const AppError = require('../utils/AppError');
const clock = require('../utils/clock');
const { adherencePercent } = require('../services/doses.service');
const { slotsWithStatus } = require('../services/patient.service');

const OBJECT_ID = /^[a-f0-9]{24}$/i;

// ---- patient side ----
async function createInvite(req, res) {
  const inviteCode = crypto.randomBytes(4).toString('hex').toUpperCase();
  const invite = await CaregiverLink.create({ patientId: req.user._id, inviteCode });
  res.status(201).json({ invite });
}

async function revokeInvite(req, res) {
  if (!OBJECT_ID.test(req.params.id)) {
    throw new AppError(404, 'NOT_FOUND', 'Invite not found');
  }
  const link = await CaregiverLink.findOne({ _id: req.params.id, patientId: req.user._id });
  if (!link) {
    throw new AppError(404, 'NOT_FOUND', 'Invite not found');
  }
  link.status = 'revoked';
  await link.save();
  res.json({ invite: link });
}

// ---- caregiver side ----
async function acceptInvite(req, res) {
  // Atomic: only one caregiver can claim a pending code
  const link = await CaregiverLink.findOneAndUpdate(
    { inviteCode: req.body.inviteCode, status: 'pending' },
    { caregiverId: req.user._id, status: 'active' },
    { returnDocument: 'after' }
  );
  if (!link) {
    throw new AppError(404, 'INVALID_INVITE', 'This invite code is not valid');
  }
  res.json({ link });
}

async function listPatients(req, res) {
  const links = await CaregiverLink.find({ caregiverId: req.user._id, status: 'active' }).populate(
    'patientId',
    'name email'
  );
  const patients = links.map((l) => ({
    _id: l.patientId._id,
    name: l.patientId.name,
    email: l.patientId.email,
  }));
  res.json({ patients });
}

async function getSummary(req, res) {
  const { patientId } = req.params;
  if (!OBJECT_ID.test(patientId)) {
    throw new AppError(404, 'NOT_FOUND', 'Patient not found');
  }
  const link = await CaregiverLink.findOne({
    caregiverId: req.user._id,
    patientId,
    status: 'active',
  }).populate('patientId', 'name');
  if (!link) {
    throw new AppError(404, 'NOT_FOUND', 'Patient not found');
  }

  const latestVitals = await VitalReading.find({ patientId }).sort({ recordedAt: -1 }).limit(5);
  const plan = await CarePlan.findOne({ patientId, status: 'active' });
  if (!plan) {
    return res.json({
      patient: { _id: patientId, name: link.patientId.name },
      plan: null,
      latestVitals,
      openAlerts: 0,
      adherencePercent: null,
      todaySlots: [],
    });
  }

  const now = clock.now();
  const slots = await slotsWithStatus(plan, now);
  const today = DateTime.fromJSDate(now, { zone: plan.timezone }).toISODate();
  const openAlerts = await Alert.countDocuments({ planId: plan._id, status: 'open' });

  res.json({
    patient: { _id: patientId, name: link.patientId.name },
    plan: { condition: plan.condition },
    latestVitals,
    openAlerts,
    adherencePercent: adherencePercent(slots),
    todaySlots: slots
      .filter((s) => s.day === today)
      .map((s) => ({
        medicationName: s.medicationName,
        dosage: s.dosage,
        scheduledAt: s.scheduledAt,
        status: s.status,
      })),
  });
}

module.exports = { createInvite, revokeInvite, acceptInvite, listPatients, getSummary };