import { Hono } from 'hono';
import type { LeaderboardResponse } from '../../shared/api';
import { HttpError } from '../middleware/errors';
import {
  type IdentityReader,
  defaultIdentityReader,
  getOptionalAuthenticatedUserId,
} from '../middleware/identity';
import { parseLeaderboardLimit } from '../middleware/validation';
import {
  type RedisClientLike,
  createBaseRedisWrapper,
} from '../repositories/redis-repository';
import {
  type ChallengeCatalog,
  createChallengeService,
  curatedChallengeCatalog,
} from '../services/challenge-service';
import { createScoringService } from '../services/scoring-service';
import { type Clock, systemClock } from '../services/time-service';

export type LeaderboardRouteDeps = {
  client: RedisClientLike;
  catalog?: ChallengeCatalog;
  clock?: Clock;
  readIdentity?: IdentityReader;
};

const DATE_PARAM_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Creates Hono routes for `/api/leaderboard`.
 */
export const createLeaderboardRoutes = (deps: LeaderboardRouteDeps): Hono => {
  const router = new Hono();
  const clock = deps.clock ?? systemClock;
  const challengeService = createChallengeService(
    deps.catalog ?? curatedChallengeCatalog,
    clock
  );
  const repo = createBaseRedisWrapper(deps.client);
  const scoringService = createScoringService(repo, clock);
  const readIdentity = deps.readIdentity ?? defaultIdentityReader;

  router.get('/', async (c) => {
    const limit = parseLeaderboardLimit(c.req.query('limit'));
    const dateParam = c.req.query('date');
    let challenge;
    if (dateParam !== undefined && dateParam.trim().length > 0) {
      const cleanDate = dateParam.trim();
      if (!DATE_PARAM_REGEX.test(cleanDate)) {
        throw new HttpError(
          400,
          'INVALID_REQUEST',
          'date query parameter must use YYYY-MM-DD format.'
        );
      }
      challenge = challengeService.getChallengeForDate(cleanDate);
    } else {
      challenge = challengeService.getTodayChallenge();
    }

    const currentUserId = getOptionalAuthenticatedUserId(readIdentity);
    const board = await scoringService.getLeaderboard({
      challenge,
      ...(currentUserId !== undefined ? { currentUserId } : {}),
      limit,
    });

    const payload: LeaderboardResponse = {
      challengeId: challenge.id,
      date: challenge.date,
      entries: board.entries,
      bestCost: board.bestCost,
      currentUserRank: board.currentUserRank,
    };
    return c.json(payload, 200);
  });

  return router;
};
