const {
  slotsForDay,
  canMarkTaken,
  adherencePercent,
  hasConsecutiveMisses,
} = require('../../src/services/doses.service');

const s = (hour, status) => ({
  scheduledAt: new Date(`2026-12-19T${String(hour).padStart(2, '0')}:00:00.000Z`),
  status,
});

describe('canMarkTaken (edges)', () => {
  const due = new Date('2026-12-19T02:30:00.000Z');
  test('allowed exactly at the due time', () => {
    expect(canMarkTaken(due, due)).toBe(true);
  });
  test('allowed long after the due time (late dose)', () => {
    expect(canMarkTaken(due, new Date('2026-12-19T10:00:00.000Z'))).toBe(true);
  });
});

describe('adherencePercent (edges)', () => {
  test('all taken is 100', () => {
    expect(adherencePercent([s(1, 'taken'), s(2, 'taken')])).toBe(100);
  });
  test('all missed is 0', () => {
    expect(adherencePercent([s(1, 'missed'), s(2, 'missed')])).toBe(0);
  });
  test('empty list is null', () => {
    expect(adherencePercent([])).toBeNull();
  });
  test('1 taken of 8 is exactly 12.5 and rounds up to 13', () => {
    const slots = [s(1, 'taken'), ...Array.from({ length: 7 }, (_, i) => s(i + 2, 'missed'))];
    expect(adherencePercent(slots)).toBe(13);
  });
  test('3 taken of 8 is exactly 37.5 and rounds up to 38', () => {
    const slots = [
      s(1, 'taken'), s(2, 'taken'), s(3, 'taken'),
      ...Array.from({ length: 5 }, (_, i) => s(i + 4, 'missed')),
    ];
    expect(adherencePercent(slots)).toBe(38);
  });
});

describe('hasConsecutiveMisses (edges)', () => {
  test('threshold 1 with one missed slot is true', () => {
    expect(hasConsecutiveMisses([s(1, 'missed')], 1)).toBe(true);
  });
  test('threshold 1 with one taken slot is false', () => {
    expect(hasConsecutiveMisses([s(1, 'taken')], 1)).toBe(false);
  });
  test('exactly threshold slots, all missed, is true', () => {
    expect(hasConsecutiveMisses([s(1, 'missed'), s(2, 'missed'), s(3, 'missed')], 3)).toBe(true);
  });
  test('unsorted input is sorted internally', () => {
    const slots = [s(4, 'missed'), s(1, 'taken'), s(3, 'missed'), s(2, 'missed')];
    expect(hasConsecutiveMisses(slots, 3)).toBe(true);
  });
});

describe('slotsForDay across a DST change (New York, 2027)', () => {
  const med = { times: ['08:00'] };
  test('the day before spring-forward, 08:00 is 13:00 UTC (EST)', () => {
    expect(slotsForDay(med, 'America/New_York', '2027-03-13')[0].toISOString()).toBe('2027-03-13T13:00:00.000Z');
  });
  test('the day of spring-forward, 08:00 is 12:00 UTC (EDT)', () => {
    expect(slotsForDay(med, 'America/New_York', '2027-03-14')[0].toISOString()).toBe('2027-03-14T12:00:00.000Z');
  });
});