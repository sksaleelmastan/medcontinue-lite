const mongoose = require('mongoose');

const LINK_STATUSES = ['pending', 'active', 'revoked'];

const caregiverLinkSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    inviteCode: { type: String, required: true, unique: true },
    status: { type: String, enum: LINK_STATUSES, default: 'pending' },
  },
  { timestamps: true }
);

caregiverLinkSchema.index({ caregiverId: 1, status: 1 });

const CaregiverLink = mongoose.model('CaregiverLink', caregiverLinkSchema);

module.exports = { CaregiverLink };