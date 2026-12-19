const { z } = require('zod');
const { VITAL_TYPES } = require('../models/constants');

const markDoseSchema = z.object({
  medicationId: z.string().regex(/^[a-f0-9]{24}$/i, { error: 'Invalid medication id' }),
  scheduledAt: z.coerce.date(),
});

const logVitalSchema = z.object({
  type: z.enum(VITAL_TYPES),
  value: z.number({ error: 'Value must be a number' }),
});

module.exports = { markDoseSchema, logVitalSchema };