const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { createPlanSchema } = require('../validators/plan.validators');
const { createPlan, listPlans, getPlan } = require('../controllers/plan.controller');

const router = express.Router();

router.use(authenticate, requireRole('doctor'));

router.post('/', validate(createPlanSchema), createPlan);
router.get('/', listPlans);
router.get('/:id', getPlan);

module.exports = router;