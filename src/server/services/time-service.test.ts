import { describe, expect, it } from 'vitest';
import {
  getUtcDateString,
  getUtcWeekId,
  getUtcWeekIdForDate,
} from './time-service';

describe('time-service UTC date and week resolution', () => {
  it('resolves UTC YYYY-MM-DD across midnight boundaries cleanly', () => {
    // 2026-12-05 18:30:00Z is 2026-12-06 00:00:00+05:30 (IST), still 2026-12-05 in UTC
    const lateUtcDay = new Date('2026-12-05T23:59:59.999Z');
    const nextUtcDay = new Date('2026-12-06T00:00:00.000Z');
    expect(getUtcDateString(lateUtcDay)).toBe('2026-12-05');
    expect(getUtcDateString(nextUtcDay)).toBe('2026-12-06');
  });

  it('resolves stable Monday-anchored 7-day weekId across month and week boundaries', () => {
    expect(getUtcWeekId(new Date('2026-11-30T00:00:00.000Z'))).toBe('2026-11-30');
    expect(getUtcWeekId(new Date('2026-12-01T12:00:00.000Z'))).toBe('2026-11-30');
    expect(getUtcWeekId(new Date('2026-12-05T19:30:00.000Z'))).toBe('2026-11-30');
    expect(getUtcWeekId(new Date('2026-12-06T23:59:59.999Z'))).toBe('2026-11-30');
    expect(getUtcWeekId(new Date('2026-12-07T00:00:00.000Z'))).toBe('2026-12-07');
    expect(getUtcWeekIdForDate('2026-12-13')).toBe('2026-12-07');
    expect(getUtcWeekIdForDate('2026-12-14')).toBe('2026-12-14');
  });

  it('rejects invalid dates', () => {
    expect(() => getUtcDateString(new Date('invalid'))).toThrow();
    expect(() => getUtcWeekIdForDate('2026-02-30')).toThrow();
  });
});
