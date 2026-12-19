const { isPlausible, evaluateReading } = require('../../src/services/vitals.service');

const rule = { type: 'spo2', min: 94, max: 100, criticalMin: 90, criticalMax: 100 };

describe('evaluateReading (limits are inclusive)', () => {
  test('exactly on min is normal', () => {
    expect(evaluateReading(rule, 94)).toBe('normal');
  });
  test('exactly on max is normal', () => {
    expect(evaluateReading(rule, 100)).toBe('normal');
  });
  test('just below min is warning', () => {
    expect(evaluateReading(rule, 93)).toBe('warning');
  });
  test('exactly on criticalMin is warning, not critical', () => {
    expect(evaluateReading(rule, 90)).toBe('warning');
  });
  test('just below criticalMin is critical', () => {
    expect(evaluateReading(rule, 89)).toBe('critical');
  });
  test('above criticalMax is critical', () => {
    const bp = { type: 'bp_systolic', min: 90, max: 140, criticalMin: 80, criticalMax: 180 };
    expect(evaluateReading(bp, 181)).toBe('critical');
    expect(evaluateReading(bp, 180)).toBe('warning');
    expect(evaluateReading(bp, 141)).toBe('warning');
  });
});

describe('isPlausible (engineering sanity bounds)', () => {
  test('accepts values inside the bounds, including the edges', () => {
    expect(isPlausible('spo2', 0)).toBe(true);
    expect(isPlausible('spo2', 100)).toBe(true);
    expect(isPlausible('temperature', 36.6)).toBe(true);
  });
  test('rejects impossible values', () => {
    expect(isPlausible('spo2', 101)).toBe(false);
    expect(isPlausible('spo2', -1)).toBe(false);
    expect(isPlausible('temperature', 100)).toBe(false);
    expect(isPlausible('glucose', 10)).toBe(false);
  });
  test('rejects unknown types and non-numbers', () => {
    expect(isPlausible('weight', 70)).toBe(false);
    expect(isPlausible('spo2', 'abc')).toBe(false);
    expect(isPlausible('spo2', NaN)).toBe(false);
  });
});