const {
  slotsForDay,
  slotStatus,
  canMarkTaken,
  adherencePercent,
  hasConsecutiveMisses,
} = require('../../src/services/doses.service');

const med = { times: ['08:00', '20:00'] };

describe('slotsForDay', () => {
  test('08:00 in Asia/Kolkata is 02:30 UTC', () => {
    const slots = slotsForDay(med, 'Asia/Kolkata', '2026-12-19');
    expect(slots[0].toISOString()).toBe('2026-12-19T02:30:00.000Z');
    expect(slots[1].toISOString()).toBe('2026-12-19T14:30:00.000Z');
  });
  test('a different time zone gives different UTC instants', () => {
    const slots = slotsForDay({ times: ['08:00'] }, 'America/New_York', '2026-12-19');
    expect(slots[0].toISOString()).toBe('2026-12-19T13:00:00.000Z');
  });
});

describe('slotStatus', () => {
  const due = new Date('2026-12-19T02:30:00.000Z');
  test('taken when a log exists', () => {
    expect(slotStatus(due, new Date(), new Date('2026-12-19T10:00:00.000Z'))).toBe('taken');
  });
  test('pending before due time', () => {
    expect(slotStatus(due, null, new Date('2026-12-19T02:00:00.000Z'))).toBe('pending');
  });
  test('pending exactly at the end of grace', () => {
    expect(slotStatus(due, null, new Date('2026-12-19T03:30:00.000Z'))).toBe('pending');
  });
  test('missed one minute after grace ends', () => {
    expect(slotStatus(due, null, new Date('2026-12-19T03:31:00.000Z'))).toBe('missed');
  });
});

describe('canMarkTaken', () => {
  const due = new Date('2026-12-19T02:30:00.000Z');
  test('allowed exactly 60 minutes early', () => {
    expect(canMarkTaken(due, new Date('2026-12-19T01:30:00.000Z'))).toBe(true);
  });
  test('refused 61 minutes early', () => {
    expect(canMarkTaken(due, new Date('2026-12-19T01:29:00.000Z'))).toBe(false);
  });
});

const s = (hour, status) => ({
  scheduledAt: new Date(`2026-12-19T${String(hour).padStart(2, '0')}:00:00.000Z`),
  status,
});

describe('adherencePercent', () => {
  test('ignores pending slots', () => {
    expect(adherencePercent([s(1, 'taken'), s(2, 'missed'), s(3, 'pending')])).toBe(50);
  });
  test('returns null when nothing has passed grace yet', () => {
    expect(adherencePercent([s(1, 'pending')])).toBeNull();
  });
});

describe('hasConsecutiveMisses', () => {
  test('true when the last 3 past slots are all missed', () => {
    const slots = [s(1, 'taken'), s(2, 'missed'), s(3, 'missed'), s(4, 'missed'), s(5, 'pending')];
    expect(hasConsecutiveMisses(slots, 3)).toBe(true);
  });
  test('false when a taken slot breaks the run', () => {
    const slots = [s(1, 'missed'), s(2, 'missed'), s(3, 'taken'), s(4, 'missed')];
    expect(hasConsecutiveMisses(slots, 3)).toBe(false);
  });
  test('false when there are fewer past slots than the threshold', () => {
    expect(hasConsecutiveMisses([s(1, 'missed'), s(2, 'missed')], 3)).toBe(false);
  });
});