import { isValidUtcDateString } from '../../shared/challenge-schema';

export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

/**
 * Formats a Date into UTC YYYY-MM-DD.
 */
export const getUtcDateString = (now: Date = new Date()): string => {
  if (Number.isNaN(now.getTime())) {
    throw new Error('Invalid Date provided to getUtcDateString');
  }
  return now.toISOString().slice(0, 10);
};

/**
 * Resolves the stable 7-day UTC cycle ID anchored to the Monday of that UTC week.
 * Example: Saturday 2026-12-05 -> Monday 2026-11-30.
 */
export const getUtcWeekId = (now: Date = new Date()): string => {
  if (Number.isNaN(now.getTime())) {
    throw new Error('Invalid Date provided to getUtcWeekId');
  }
  const day = now.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const daysSinceMonday = (day + 6) % 7;
  const mondayUtcMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - daysSinceMonday
  );
  return new Date(mondayUtcMs).toISOString().slice(0, 10);
};

export const getUtcWeekIdForDate = (date: string): string => {
  if (!isValidUtcDateString(date)) {
    throw new Error(`Invalid UTC date string: ${date}`);
  }
  return getUtcWeekId(new Date(`${date}T00:00:00.000Z`));
};
