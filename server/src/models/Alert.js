const mongoose = require('mongoose');
const { ALERT_KINDS, ALERT_SEVERITIES, ALERT_STATUSES } = require('./constants');

const alertSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'CarePlan', required: true },
    kind: { type: String, enum: ALERT_KINDS, required: true },
    severity: { type: String, enum: ALERT_SEVERITIES, required: true },
    status: { type: String, enum: ALERT_STATUSES, default: 'open' },
    sourceReadingId: { type: mongoose.Schema.Types.ObjectId, ref: 'VitalReading' },
    dedupeKey: { type: String, required: true, unique: true },
    acknowledgedAt: Date,
    resolvedAt: Date,
  },
  { timestamps: true }
);

alertSchema.index({ doctorId: 1, status: 1, createdAt: -1 });

const Alert = mongoose.model('Alert', alertSchema);

module.exports = { Alert };