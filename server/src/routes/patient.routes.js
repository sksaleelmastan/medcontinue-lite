const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { markDoseSchema, logVitalSchema } = require('../validators/patient.validators');
const { getToday, markDose, logVital, listVitals } = require('../controllers/patient.controller');
const { createInvite, revokeInvite } = require('../controllers/caregiver.controller');

const router = express.Router();

router.use(authenticate, requireRole('patient'));

router.get('/today', getToday);
router.post('/doses', validate(markDoseSchema), markDose);
router.post('/vitals', validate(logVitalSchema), logVital);
router.get('/vitals', listVitals);
router.post('/caregiver-invites', createInvite);
router.delete('/caregiver-invites/:id', revokeInvite);

module.exports = router;