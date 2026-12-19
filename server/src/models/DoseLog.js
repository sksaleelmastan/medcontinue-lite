const mongoose = require('mongoose');

const doseLogSchema = new mongoose.Schema(
  {
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'CarePlan', required: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    medicationId: { type: mongoose.Schema.Types.ObjectId, required: true },
    scheduledAt: { type: Date, required: true },
    takenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// A slot can be logged only once: this is the backstop for idempotent "mark taken"
doseLogSchema.index({ planId: 1, medicationId: 1, scheduledAt: 1 }, { unique: true });

const DoseLog = mongoose.model('DoseLog', doseLogSchema);

module.exports = { DoseLog };