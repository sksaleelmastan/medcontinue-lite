const mongoose = require('mongoose');
const { VITAL_TYPES, FLAGS } = require('./constants');

const vitalReadingSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'CarePlan', required: true },
    type: { type: String, enum: VITAL_TYPES, required: true },
    value: { type: Number, required: true },
    recordedAt: { type: Date, default: Date.now },
    flag: { type: String, enum: FLAGS, default: 'normal' },
  },
  { timestamps: true }
);

vitalReadingSchema.index({ patientId: 1, type: 1, recordedAt: -1 });

const VitalReading = mongoose.model('VitalReading', vitalReadingSchema);

module.exports = { VitalReading };