import { Hono } from 'hono';
import type {
  ColonyResponse,
  ContributeApiResponse,
  StressReportApiResponse,
} from '../../shared/api';
import type { WeeklyColony } from '../../shared/types';
import {
  type IdentityReader,
  createRequireAuthMiddleware,
  defaultIdentityReader,
  getOptionalAuthenticatedUserId,
} from '../middleware/identity';
import {
  parseContributeRequest,
  readBoundedJsonBody,
} from '../middleware/validation';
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
import { contributeToWeeklyColony } from '../services/contribution-service';
import { getOrGenerateStressReport } from '../services/stress-report-service';
import { type Clock, systemClock } from '../services/time-service';

export type CommunityRouteDeps = {
  client: RedisClientLike;
  catalog?: ChallengeCatalog;
  clock?: Clock;
  readIdentity?: IdentityReader;
  seededStateDefault?: boolean;
};

/**
 * Creates Hono routes for `/api/community/*`.
 */
export const createCommunityRoutes = (deps: CommunityRouteDeps): Hono => {
  const router = new Hono();
  const clock = deps.clock ?? systemClock;
  const challengeService = createChallengeService(
    deps.catalog ?? curatedChallengeCatalog,
    clock
  );
  const repo = createBaseRedisWrapper(deps.client);
  const readIdentity = deps.readIdentity ?? defaultIdentityReader;
  const requireAuth = createRequireAuthMiddleware(readIdentity);
  const seededStateDefault = deps.seededStateDefault ?? false;

  router.get('/colony', async (c) => {
    const challenge = challengeService.getTodayChallenge();
    const universe = challengeService.getWeeklyUniverseById(
      challenge.weeklyUniverseId
    );
    const snapshot = await loadColonySnapshot(
      deps.client,
      universe,
      seededStateDefault
    );
    const userId = getOptionalAuthenticatedUserId(readIdentity);
    const hasContributedThisWeek =
      userId !== undefined
        ? (await repo.getUserWeeklyContribution(universe.weekId, userId)) !==
          undefined
        : false;

    const colony: WeeklyColony = {
      weekId: snapshot.colony.weekId,
      weeklyUniverseId: snapshot.colony.weeklyUniverseId,
      selectedEdgeIds: snapshot.colony.selectedEdgeIds,
      communityBudget: snapshot.colony.communityBudget,
      version: snapshot.colony.version,
    };

    const payload: ColonyResponse = {
      colony,
      universe,
      vulnerability: snapshot.vulnerability,
      supportCounts: snapshot.supportCounts,
      seededState: snapshot.colony.seededState,
      hasContributedThisWeek,
    };
    return c.json(payload, 200);
  });

  router.post('/contribute', requireAuth, async (c) => {
    const userId = c.get('userId');
    const body = await readBoundedJsonBody(c);
    const parsed = parseContributeRequest(body);
    const challenge = challengeService.getTodayChallenge();
    const universe = challengeService.getWeeklyUniverseById(
      challenge.weeklyUniverseId
    );
    const result: ContributeApiResponse = await contributeToWeeklyColony({
      client: deps.client,
      challenge,
      universe,
      userId,
      edgeId: parsed.edgeId,
      requestId: parsed.requestId,
      seededStateDefault,
    });
    return c.json(result, 200);
  });

  router.get('/stress-test', async (c) => {
    const challenge = challengeService.getTodayChallenge();
    const universe = challengeService.getWeeklyUniverseById(
      challenge.weeklyUniverseId
    );
    const report: StressReportApiResponse = await getOrGenerateStressReport(
      deps.client,
      universe,
      { seededStateDefault }
    );
    return c.json(report, 200);
  });

  return router;
};
