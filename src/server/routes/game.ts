import { Hono } from 'hono';
import {
  type SavedResultResponse,
  type SubmitSolutionResponse,
  type ValidateNetworkResponse,
  toPublicValidatedResult,
} from '../../shared/api';
import { describeValidationOutcome } from '../../shared/graph-utils';
import { HttpError } from '../middleware/errors';
import {
  type IdentityReader,
  createRequireAuthMiddleware,
  defaultIdentityReader,
} from '../middleware/identity';
import {
  parseGameSelectionRequest,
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
import { isValidNetwork } from '../services/graph-validator';
import { createScoringService } from '../services/scoring-service';
import { type Clock, systemClock } from '../services/time-service';

export type GameRouteDeps = {
  client: RedisClientLike;
  catalog?: ChallengeCatalog;
  clock?: Clock;
  readIdentity?: IdentityReader;
};

/**
 * Creates Hono routes for `/api/game/*`.
 */
export const createGameRoutes = (deps: GameRouteDeps): Hono => {
  const router = new Hono();
  const clock = deps.clock ?? systemClock;
  const challengeService = createChallengeService(
    deps.catalog ?? curatedChallengeCatalog,
    clock
  );
  const repo = createBaseRedisWrapper(deps.client);
  const scoringService = createScoringService(repo, clock);
  const requireAuth = createRequireAuthMiddleware(
    deps.readIdentity ?? defaultIdentityReader
  );

  router.post('/validate', async (c) => {
    const body = await readBoundedJsonBody(c);
    const parsed = parseGameSelectionRequest(body);
    const challenge = challengeService.getTodayChallenge();
    if (challenge.id !== parsed.challengeId) {
      throw new HttpError(404, 'CHALLENGE_NOT_FOUND', 'Challenge unavailable.');
    }
    const result = isValidNetwork(challenge, parsed.selectedEdgeIds);
    const payload: ValidateNetworkResponse = { result };
    return c.json(payload, 200);
  });

  router.post('/submit', requireAuth, async (c) => {
    const userId = c.get('userId');
    const body = await readBoundedJsonBody(c);
    const parsed = parseGameSelectionRequest(body);
    const challenge = challengeService.getTodayChallenge();
    if (challenge.id !== parsed.challengeId) {
      throw new HttpError(404, 'CHALLENGE_NOT_FOUND', 'Challenge unavailable.');
    }
    await repo.saveDailyChallengeIfAbsent(challenge);
    const checked = isValidNetwork(challenge, parsed.selectedEdgeIds);
    if (!checked.valid) {
      const summary = describeValidationOutcome(challenge, checked);
      throw new HttpError(422, 'INVALID_NETWORK', summary.message);
    }

    const saved = await scoringService.saveBest({
      userId,
      challenge,
      checked,
    });
    const payload: SubmitSolutionResponse = {
      result: toPublicValidatedResult(saved.saved),
      rank: saved.rank,
      edgeCount: saved.edgeCount,
      parCost: challenge.parCost,
      bestCost: saved.bestCost,
    };
    return c.json(payload, 200);
  });

  router.get('/result', requireAuth, async (c) => {
    const userId = c.get('userId');
    const challenge = challengeService.getTodayChallenge();
    const requestedChallengeId = c.req.query('challengeId');
    if (
      requestedChallengeId !== undefined &&
      requestedChallengeId.trim().length > 0 &&
      requestedChallengeId !== challenge.id
    ) {
      throw new HttpError(404, 'CHALLENGE_NOT_FOUND', 'Challenge unavailable.');
    }

    const saved = await scoringService.getSavedResult({ challenge, userId });
    const payload: SavedResultResponse = {
      result: saved.result ? toPublicValidatedResult(saved.result) : null,
      rank: saved.rank,
    };
    return c.json(payload, 200);
  });

  return router;
};
