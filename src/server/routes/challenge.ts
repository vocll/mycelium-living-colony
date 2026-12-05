import { Hono } from 'hono';
import type { ChallengeApiResponse } from '../../shared/api';
import {
  type RedisClientLike,
  createBaseRedisWrapper,
} from '../repositories/redis-repository';
import {
  type ChallengeCatalog,
  createChallengeService,
  curatedChallengeCatalog,
} from '../services/challenge-service';
import { loadColonySnapshot } from '../services/community-optimizer';
import { type Clock, systemClock } from '../services/time-service';

export type ChallengeRouteDeps = {
  client: RedisClientLike;
  catalog?: ChallengeCatalog;
  clock?: Clock;
};

/**
 * Creates Hono routes for `/api/challenge/*`.
 */
export const createChallengeRoutes = (deps: ChallengeRouteDeps): Hono => {
  const router = new Hono();
  const challengeService = createChallengeService(
    deps.catalog ?? curatedChallengeCatalog,
    deps.clock ?? systemClock
  );
  const repo = createBaseRedisWrapper(deps.client);

  router.get('/today', async (c) => {
    const challenge = challengeService.getTodayChallenge();
    await repo.saveDailyChallengeIfAbsent(challenge);
    const universe = challengeService.getWeeklyUniverseById(
      challenge.weeklyUniverseId
    );
    const snapshot = await loadColonySnapshot(deps.client, universe, false);

    const payload: ChallengeApiResponse = {
      challenge,
      weeklyUniverseId: universe.id,
      colonySummary: {
        weekId: snapshot.colony.weekId,
        weeklyUniverseId: snapshot.colony.weeklyUniverseId,
        selectedEdgeIds: snapshot.colony.selectedEdgeIds,
        communityBudget: snapshot.colony.communityBudget,
        version: snapshot.colony.version,
        vulnerability: snapshot.vulnerability,
        seededState: snapshot.colony.seededState,
      },
    };
    return c.json(payload, 200);
  });

  return router;
};
