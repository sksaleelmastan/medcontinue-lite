const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { acceptInviteSchema } = require('../validators/caregiver.validators');
const { acceptInvite, listPatients, getSummary } = require('../controllers/caregiver.controller');

const router = express.Router();

router.use(authenticate, requireRole('caregiver'));

router.post('/accept', validate(acceptInviteSchema), acceptInvite);
router.get('/patients', listPatients);
router.get('/patients/:patientId/summary', getSummary);

module.exports = router;