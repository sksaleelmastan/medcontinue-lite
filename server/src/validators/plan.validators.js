const { z } = require('zod');
const { VITAL_TYPES } = require('../models/constants');

const medication = z.object({
  name: z.string().trim().min(1).max(80),
  dosage: z.string().trim().min(1).max(80),
  times: z
    .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: 'Time must be HH:MM (24h)' }))
    .min(1, { error: 'At least one dose time is required' }),
  durationDays: z.number().int().min(1).max(365),
});

const vitalRule = z
  .object({
    type: z.enum(VITAL_TYPES),
    min: z.number(),
    max: z.number(),
    criticalMin: z.number(),
    criticalMax: z.number(),
  })
  .refine((r) => r.criticalMin <= r.min && r.min <= r.max && r.max <= r.criticalMax, {
    error: 'Limits must satisfy criticalMin <= min <= max <= criticalMax',
  });

const createPlanSchema = z.object({
  patientEmail: z.string().trim().toLowerCase().pipe(z.email()),
  condition: z.string().trim().min(2).max(120),
  timezone: z.string().default('Asia/Kolkata'),
  startDate: z.coerce.date(),
  medications: z.array(medication).min(1, { error: 'At least one medication is required' }),
  vitalRules: z.array(vitalRule).default([]),
  missedDoseThreshold: z.number().int().min(1).max(10).default(3),
});

module.exports = { createPlanSchema };