const mongoose = require('mongoose');
const { VITAL_TYPES } = require('./constants');

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const medicationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  dosage: { type: String, required: true, trim: true, maxlength: 80 },
  times: {
    type: [{ type: String, match: TIME_PATTERN }],
    validate: {
      validator: (arr) => arr.length >= 1,
      message: 'At least one dose time is required',
    },
  },
  durationDays: { type: Number, required: true, min: 1, max: 365 },
});

const vitalRuleSchema = new mongoose.Schema(
  {
    type: { type: String, enum: VITAL_TYPES, required: true },
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    criticalMin: { type: Number, required: true },
    criticalMax: { type: Number, required: true },
  },
  { _id: false }
);

const carePlanSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    condition: { type: String, required: true, trim: true, maxlength: 120 },
    timezone: { type: String, default: 'Asia/Kolkata' },
    startDate: { type: Date, required: true },
    status: { type: String, enum: ['active', 'ended'], default: 'active' },
    medications: [medicationSchema],
    vitalRules: [vitalRuleSchema],
    missedDoseThreshold: { type: Number, default: 3, min: 1, max: 10 },
  },
  { timestamps: true }
);

// One active plan per patient: unique only among documents whose status is 'active'
carePlanSchema.index(
  { patientId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);

const CarePlan = mongoose.model('CarePlan', carePlanSchema);

module.exports = { CarePlan };