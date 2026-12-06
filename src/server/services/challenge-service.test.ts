import { describe, expect, it } from 'vitest';
import {
  demoDailyChallenge,
  demoWeeklyUniverse,
} from '../../challenges/fixtures/demo-fixture';
import {
  type ChallengeCatalog,
  ChallengeServiceError,
  createChallengeService,
  curatedChallengeCatalog,
} from './challenge-service';

describe('challenge-service authoritative retrieval', () => {
  it('resolves the curated daily challenge and weekly universe using the injected UTC clock', () => {
    const service = createChallengeService(
      curatedChallengeCatalog,
      () => new Date('2026-12-05T18:30:00.000Z')
    );

    const today = service.getTodayChallenge();
    expect(today).toEqual(demoDailyChallenge);

    const universe = service.getCurrentWeeklyUniverse();
    expect(universe).toEqual(demoWeeklyUniverse);
  });

  it('retrieves challenges across UTC week transitions consistently', () => {
    const dec06Service = createChallengeService(
      curatedChallengeCatalog,
      () => new Date('2026-12-06T23:59:59.000Z')
    );
    expect(dec06Service.getTodayChallenge().id).toBe('daily-2026-12-06');
    expect(dec06Service.getCurrentWeeklyUniverse().weekId).toBe('2026-11-30');

    const dec07Service = createChallengeService(
      curatedChallengeCatalog,
      () => new Date('2026-12-07T00:00:00.000Z')
    );
    expect(dec07Service.getTodayChallenge().id).toBe('daily-2026-12-07');
    expect(dec07Service.getCurrentWeeklyUniverse().weekId).toBe('2026-12-07');
  });

  it('resolves rotated daily challenges and weekly universes seamlessly past 2026-12-20', () => {
    const dec21Service = createChallengeService(
      curatedChallengeCatalog,
      () => new Date('2026-12-21T08:00:00.000Z')
    );
    const dec21Challenge = dec21Service.getTodayChallenge();
    const dec21Universe = dec21Service.getCurrentWeeklyUniverse();
    expect(dec21Challenge.id).toBe('daily-2026-12-21');
    expect(dec21Challenge.weekId).toBe('2026-12-21');
    expect(dec21Challenge.weeklyUniverseId).toBe(dec21Universe.id);
    expect(dec21Service.getChallengeById('daily-2026-12-21')).toEqual(
      dec21Challenge
    );

    const jan01Service = createChallengeService(
      curatedChallengeCatalog,
      () => new Date('2027-01-01T15:00:00.000Z')
    );
    const jan01Challenge = jan01Service.getTodayChallenge();
    const jan01Universe = jan01Service.getCurrentWeeklyUniverse();
    expect(jan01Challenge.id).toBe('daily-2027-01-01');
    expect(jan01Challenge.weekId).toBe('2026-12-28');
    expect(jan01Universe.id).toBe('universe-2026-12-28-rot-2');
    expect(jan01Challenge.weeklyUniverseId).toBe(jan01Universe.id);
  });

  it('rejects missing daily challenges, missing universes, and corrupted schemas cleanly', () => {
    const missingDateService = createChallengeService(
      curatedChallengeCatalog,
      () => new Date('2026-12-03T00:00:00.000Z')
    );
    expect(() => missingDateService.getTodayChallenge()).toThrowError(
      ChallengeServiceError
    );
    try {
      missingDateService.getTodayChallenge();
    } catch (error) {
      expect(error).toBeInstanceOf(ChallengeServiceError);
      if (error instanceof ChallengeServiceError) {
        expect(error.code).toBe('CHALLENGE_NOT_FOUND');
      }
    }

    const noUniverseCatalog: ChallengeCatalog = {
      ...curatedChallengeCatalog,
      getUniverseById: () => undefined,
    };
    const noUniverseService = createChallengeService(
      noUniverseCatalog,
      () => new Date('2026-12-05T12:00:00.000Z')
    );
    try {
      noUniverseService.getTodayChallenge();
      expect.unreachable('Expected WEEKLY_UNIVERSE_NOT_FOUND');
    } catch (error) {
      expect(error).toBeInstanceOf(ChallengeServiceError);
      if (error instanceof ChallengeServiceError) {
        expect(error.code).toBe('WEEKLY_UNIVERSE_NOT_FOUND');
      }
    }

    const mismatchedCatalog: ChallengeCatalog = {
      ...curatedChallengeCatalog,
      getChallengeByDate: () => ({
        ...demoDailyChallenge,
        date: '2026-12-04',
      }),
    };
    const mismatchedService = createChallengeService(
      mismatchedCatalog,
      () => new Date('2026-12-05T12:00:00.000Z')
    );
    try {
      mismatchedService.getTodayChallenge();
      expect.unreachable('Expected CHALLENGE_INVALID');
    } catch (error) {
      expect(error).toBeInstanceOf(ChallengeServiceError);
      if (error instanceof ChallengeServiceError) {
        expect(error.code).toBe('CHALLENGE_INVALID');
      }
    }
  });
});
