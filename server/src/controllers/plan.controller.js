const { User } = require('../models/User');
const { CarePlan } = require('../models/CarePlan');
const AppError = require('../utils/AppError');

async function createPlan(req, res) {
  const { patientEmail, ...rest } = req.body;

  const patient = await User.findOne({ email: patientEmail, role: 'patient' });
  if (!patient) {
    throw new AppError(404, 'PATIENT_NOT_FOUND', 'No registered patient with that email');
  }

  const plan = await CarePlan.create({
    ...rest,
    doctorId: req.user._id,
    patientId: patient._id,
  });
  res.status(201).json({ plan });
}

async function listPlans(req, res) {
  const plans = await CarePlan.find({ doctorId: req.user._id }).sort({ createdAt: -1 });
  res.json({ plans });
}

async function getPlan(req, res) {
  const plan = await CarePlan.findOne({ _id: req.params.id, doctorId: req.user._id });
  if (!plan) {
    throw new AppError(404, 'NOT_FOUND', 'Plan not found');
  }
  res.json({ plan });
}

module.exports = { createPlan, listPlans, getPlan };