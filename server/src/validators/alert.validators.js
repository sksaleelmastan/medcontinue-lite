const { z } = require('zod');

const updateAlertSchema = z.object({
  status: z.enum(['acknowledged', 'resolved']),
});

module.exports = { updateAlertSchema };