import {
  getCuratedChallengeByDate,
  getCuratedChallengeById,
} from '../../challenges/daily-challenges';
import {
  getWeeklyUniverseById,
  getWeeklyUniverseForWeek,
} from '../../challenges/weekly-universes';
import {
  validateChallengeSchema,
  validateWeeklyUniverseSchema,
} from '../../shared/challenge-schema';
import type { NetworkChallenge, WeeklyUniverse } from '../../shared/types';
import {
  type Clock,
  getUtcDateString,
  getUtcWeekId,
  systemClock,
} from './time-service';

export type ChallengeErrorCode =
  | 'CHALLENGE_NOT_FOUND'
  | 'CHALLENGE_INVALID'
  | 'WEEKLY_UNIVERSE_NOT_FOUND';

export class ChallengeServiceError extends Error {
  public readonly code: ChallengeErrorCode;

  constructor(code: ChallengeErrorCode, message: string) {
    super(message);
    this.name = 'ChallengeServiceError';
    this.code = code;
  }
}

export type ChallengeCatalog = {
  getChallengeByDate: (date: string) => NetworkChallenge | undefined;
  getChallengeById: (id: string) => NetworkChallenge | undefined;
  getUniverseById: (id: string) => WeeklyUniverse | undefined;
  getUniverseByWeek: (weekId: string) => WeeklyUniverse | undefined;
};

export const curatedChallengeCatalog: ChallengeCatalog = {
  getChallengeByDate: getCuratedChallengeByDate,
  getChallengeById: getCuratedChallengeById,
  getUniverseById: getWeeklyUniverseById,
  getUniverseByWeek: getWeeklyUniverseForWeek,
};

const validateAndReturnUniverse = (
  rawUniverse: WeeklyUniverse | undefined,
  identifier: string
): WeeklyUniverse => {
  if (!rawUniverse) {
    throw new ChallengeServiceError(
      'WEEKLY_UNIVERSE_NOT_FOUND',
      `Weekly universe unavailable for ${identifier}`
    );
  }
  const checked = validateWeeklyUniverseSchema(rawUniverse);
  if (!checked.ok) {
    throw new ChallengeServiceError(
      'CHALLENGE_INVALID',
      `Weekly universe ${identifier} failed validation: ${checked.errors.join('; ')}`
    );
  }
  return checked.value;
};

const validateAndReturnChallenge = (
  rawChallenge: NetworkChallenge | undefined,
  catalog: ChallengeCatalog,
  identifier: string
): NetworkChallenge => {
  if (!rawChallenge) {
    throw new ChallengeServiceError(
      'CHALLENGE_NOT_FOUND',
      `Daily challenge unavailable for ${identifier}`
    );
  }
  const checked = validateChallengeSchema(rawChallenge);
  if (!checked.ok) {
    throw new ChallengeServiceError(
      'CHALLENGE_INVALID',
      `Daily challenge ${identifier} failed validation: ${checked.errors.join('; ')}`
    );
  }
  const challenge = checked.value;
  const universe = validateAndReturnUniverse(
    catalog.getUniverseById(challenge.weeklyUniverseId),
    challenge.weeklyUniverseId
  );
  if (
    challenge.weekId !== universe.weekId ||
    challenge.communityBudget !== universe.communityBudget
  ) {
    throw new ChallengeServiceError(
      'CHALLENGE_INVALID',
      `Challenge ${challenge.id} does not match weekly universe ${universe.id}`
    );
  }
  return challenge;
};

export const createChallengeService = (
  catalog: ChallengeCatalog = curatedChallengeCatalog,
  clock: Clock = systemClock
) => {
  return {
    getTodayChallenge: (): NetworkChallenge => {
      const date = getUtcDateString(clock());
      const challenge = validateAndReturnChallenge(
        catalog.getChallengeByDate(date),
        catalog,
        date
      );
      if (challenge.date !== date) {
        throw new ChallengeServiceError(
          'CHALLENGE_INVALID',
          `Challenge ${challenge.id} date (${challenge.date}) does not match ${date}`
        );
      }
      return challenge;
    },
    getChallengeForDate: (date: string): NetworkChallenge => {
      const challenge = validateAndReturnChallenge(
        catalog.getChallengeByDate(date),
        catalog,
        date
      );
      if (challenge.date !== date) {
        throw new ChallengeServiceError(
          'CHALLENGE_INVALID',
          `Challenge ${challenge.id} date (${challenge.date}) does not match ${date}`
        );
      }
      return challenge;
    },
    getChallengeById: (id: string): NetworkChallenge => {
      return validateAndReturnChallenge(
        catalog.getChallengeById(id),
        catalog,
        id
      );
    },
    getCurrentWeeklyUniverse: (): WeeklyUniverse => {
      const weekId = getUtcWeekId(clock());
      return validateAndReturnUniverse(
        catalog.getUniverseByWeek(weekId),
        weekId
      );
    },
    getWeeklyUniverseById: (id: string): WeeklyUniverse => {
      return validateAndReturnUniverse(catalog.getUniverseById(id), id);
    },
  };
};
