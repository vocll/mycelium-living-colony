import { describe, expect, it } from 'vitest';
import {
  validateChallengeSchema,
  validateWeeklyUniverseSchema,
} from '../shared/challenge-schema';
import {
  CHALLENGE_PACK_VERSION,
  CURATED_DAILY_CHALLENGES,
  getCuratedChallengeByDate,
  getCuratedChallengeById,
} from './daily-challenges';
import {
  DEMO_FIXTURE_METADATA,
  demoDailyChallenge,
  demoWeeklyUniverse,
} from './fixtures/demo-fixture';
import {
  WEEKLY_UNIVERSES,
  WEEKLY_UNIVERSE_PACK_VERSION,
  getWeeklyUniverseById,
  getWeeklyUniverseForWeek,
} from './weekly-universes';

describe('weekly universes and curated daily challenges', () => {
  it('exposes the canonical demo weekly universe and multi-week curated universes', () => {
    expect(CHALLENGE_PACK_VERSION).toBe('v2');
    expect(WEEKLY_UNIVERSE_PACK_VERSION).toBe('v2');
    expect(DEMO_FIXTURE_METADATA.weeklyUniverseId).toBe(demoWeeklyUniverse.id);
    expect(getWeeklyUniverseById('universe-2026-11-30-demo-01')).toEqual(
      demoWeeklyUniverse
    );
    expect(getWeeklyUniverseForWeek('2026-12-07')?.id).toBe(
      'universe-2026-12-07-01'
    );
    expect(WEEKLY_UNIVERSES.every((u) => u.candidateEdges.length <= 12)).toBe(
      true
    );
  });

  it('exposes curated daily challenges from Dec 4 through Dec 20, 2026', () => {
    expect(CURATED_DAILY_CHALLENGES).toHaveLength(17);
    expect(getCuratedChallengeByDate('2026-12-04')?.weekId).toBe('2026-11-30');
    expect(getCuratedChallengeByDate('2026-12-05')).toEqual(demoDailyChallenge);
    expect(getCuratedChallengeById('daily-2026-12-05')).toEqual(
      demoDailyChallenge
    );
    expect(getCuratedChallengeByDate('2026-12-09')?.weekId).toBe('2026-12-07');
    expect(getCuratedChallengeByDate('2026-12-16')?.weekId).toBe('2026-12-14');

    for (const challenge of CURATED_DAILY_CHALLENGES) {
      const outcome = validateChallengeSchema(challenge);
      expect(outcome.ok, `${challenge.id}`).toBe(true);
    }
    for (const universe of WEEKLY_UNIVERSES) {
      const outcome = validateWeeklyUniverseSchema(universe);
      expect(outcome.ok, `${universe.id}`).toBe(true);
    }
  });
});
