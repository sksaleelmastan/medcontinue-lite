const { z } = require('zod');

const acceptInviteSchema = z.object({
  inviteCode: z.string().trim().toUpperCase().min(4).max(20),
});

module.exports = { acceptInviteSchema };