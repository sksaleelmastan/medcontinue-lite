const SANITY_BOUNDS = {
  bp_systolic: { min: 40, max: 300 },
  bp_diastolic: { min: 20, max: 200 },
  glucose: { min: 20, max: 800 },
  spo2: { min: 0, max: 100 },
  temperature: { min: 30, max: 45 },
};

function isPlausible(type, value) {
  const bounds = SANITY_BOUNDS[type];
  if (!bounds || typeof value !== 'number' || Number.isNaN(value)) return false;
  return value >= bounds.min && value <= bounds.max;
}

function evaluateReading(rule, value) {
  if (value < rule.criticalMin || value > rule.criticalMax) return 'critical';
  if (value < rule.min || value > rule.max) return 'warning';
  return 'normal';
}

module.exports = { SANITY_BOUNDS, isPlausible, evaluateReading };