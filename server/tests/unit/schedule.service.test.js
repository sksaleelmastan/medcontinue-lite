const { buildSlots } = require('../../src/services/schedule.service');

const now = new Date('2026-12-19T10:00:00.000Z'); // 15:30 on 19 Dec in Asia/Kolkata

function plan(startDate, durationDays) {
  return {
    timezone: 'Asia/Kolkata',
    startDate: new Date(startDate),
    medications: [{ _id: 'm1', name: 'Aspirin', dosage: '75 mg', times: ['08:00', '20:00'], durationDays }],
  };
}

describe('buildSlots', () => {
  test('a plan starting today has only today\'s slots', () => {
    expect(buildSlots(plan('2026-12-19', 30), now)).toHaveLength(2);
  });
  test('an older plan returns the last 3 days', () => {
    expect(buildSlots(plan('2026-12-10', 30), now)).toHaveLength(6);
  });
  test('a medicine past its duration has no slots', () => {
    expect(buildSlots(plan('2026-12-10', 1), now)).toHaveLength(0);
  });
});