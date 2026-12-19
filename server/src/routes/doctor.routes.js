const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { updateAlertSchema } = require('../validators/alert.validators');
const { getPatients, listAlerts, updateAlert } = require('../controllers/doctor.controller');

const patientsRouter = express.Router();
patientsRouter.use(authenticate, requireRole('doctor'));
patientsRouter.get('/patients', getPatients);

const alertsRouter = express.Router();
alertsRouter.use(authenticate, requireRole('doctor'));
alertsRouter.get('/', listAlerts);
alertsRouter.patch('/:id', validate(updateAlertSchema), updateAlert);

module.exports = { patientsRouter, alertsRouter };