import { WEEKLY_STATE_TTL_SECONDS, redisKeys } from '../../shared/constants';
import type {
  ContributionRequestRecord,
  ContributionResponse,
  NetworkChallenge,
  WeeklyUniverse,
} from '../../shared/types';
import {
  type RedisClientLike,
  createBaseRedisWrapper,
  parseContributionRequestRecord,
  parseJsonSafe,
  runWatchedTransaction,
} from '../repositories/redis-repository';
import { recomputeAndCommitColony } from './community-optimizer';

export type ContributionErrorCode =
  | 'INVALID_REQUEST'
  | 'INELIGIBLE_EDGE'
  | 'VERIFIED_RESULT_REQUIRED'
  | 'ALREADY_CONTRIBUTED'
  | 'CONTRIBUTION_IN_PROGRESS'
  | 'CONTRIBUTION_CONFLICT';

export class ContributionServiceError extends Error {
  public readonly status: number;
  public readonly code: ContributionErrorCode;

  constructor(status: number, code: ContributionErrorCode, message: string) {
    super(message);
    this.name = 'ContributionServiceError';
    this.status = status;
    this.code = code;
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isValidUuid = (value: string): boolean => UUID_REGEX.test(value);

/**
 * Validates all preconditions prior to entering any Redis contribution transaction:
 * 1. Valid UUID requestId
 * 2. Edge exists in current weekly universe with eligibleForCommunity === true
 * 3. Player has a persisted server-verified valid daily solution for today
 */
export const validateContributionPrerequisites = async (params: {
  client: RedisClientLike;
  userId: string;
  challenge: NetworkChallenge;
  universe: WeeklyUniverse;
  edgeId: string;
  requestId: string;
}): Promise<void> => {
  const { client, userId, challenge, universe, edgeId, requestId } = params;

  if (!isValidUuid(requestId)) {
    throw new ContributionServiceError(
      400,
      'INVALID_REQUEST',
      'requestId must be a valid UUID.'
    );
  }

  const eligible = universe.candidateEdges.find(
    (edge) => edge.id === edgeId && edge.eligibleForCommunity === true
  );
  if (!eligible) {
    throw new ContributionServiceError(
      422,
      'INELIGIBLE_EDGE',
      'Selected edge is not eligible for this week’s colony.'
    );
  }

  const repo = createBaseRedisWrapper(client);
  const saved = await repo.getPlayerResult(challenge.date, userId);
  if (!saved || !saved.valid || saved.challengeId !== challenge.id) {
    throw new ContributionServiceError(
      403,
      'VERIFIED_RESULT_REQUIRED',
      'Complete and save a valid daily puzzle solution before contributing.'
    );
  }
};

export type StoredUserContribution = {
  edgeId: string;
  requestId: string;
};

export const parseUserContribution = (
  raw: string | undefined
): StoredUserContribution | null => {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'edgeId' in parsed &&
      'requestId' in parsed &&
      typeof parsed.edgeId === 'string' &&
      typeof parsed.requestId === 'string'
    ) {
      return { edgeId: parsed.edgeId, requestId: parsed.requestId };
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Atomically claims the authenticated user's single contribution slot for the
 * given week using HSETNX. Returns 'claimed' for a new claim, 'same-request'
 * when retrying the owning requestId, or throws 409 if a different requestId
 * already holds the user's weekly slot.
 */
export const claimWeeklyContributionSlot = async (params: {
  client: RedisClientLike;
  weekId: string;
  userId: string;
  edgeId: string;
  requestId: string;
}): Promise<'claimed' | 'same-request'> => {
  const { client, weekId, userId, edgeId, requestId } = params;
  const key = redisKeys.weeklyContributions(weekId);
  const inserted = await client.hSetNX(
    key,
    userId,
    JSON.stringify({ edgeId, requestId })
  );
  if (inserted === 1) {
    await client.expire(key, WEEKLY_STATE_TTL_SECONDS);
    return 'claimed';
  }

  const existing = parseUserContribution(await client.hGet(key, userId));
  if (existing && existing.requestId === requestId) {
    if (existing.edgeId !== edgeId) {
      throw new ContributionServiceError(
        409,
        'ALREADY_CONTRIBUTED',
        'A different reinforcement edge was already submitted for this request.'
      );
    }
    return 'same-request';
  }

  throw new ContributionServiceError(
    409,
    'ALREADY_CONTRIBUTED',
    'You have already contributed one reinforcement to this week’s colony.'
  );
};

export type InternalRequestRecord = ContributionRequestRecord & {
  supportApplied?: boolean;
};

export type IdempotencyLookup =
  | { state: 'new' }
  | { state: 'completed'; response: ContributionResponse }
  | { state: 'pending'; supportApplied: boolean };

export const parseInternalRequestRecord = (
  raw: string | undefined
): InternalRequestRecord | null => {
  return parseJsonSafe(raw, (value) => {
    const base = parseContributionRequestRecord(value);
    if (!base) return null;
    const supportApplied =
      typeof value === 'object' &&
      value !== null &&
      'supportApplied' in value &&
      value.supportApplied === true;
    return supportApplied ? { ...base, supportApplied: true } : base;
  });
};

/**
 * Inspects an existing idempotency request record before mutating state:
 * - Completed records return the exact persisted ContributionResponse unchanged.
 * - Pending records expose whether support increment has already executed so
 *   recovery never double-increments edge support.
 */
export const checkContributionRequestState = async (params: {
  client: RedisClientLike;
  weekId: string;
  userId: string;
  edgeId: string;
  requestId: string;
}): Promise<IdempotencyLookup> => {
  const { client, weekId, userId, edgeId, requestId } = params;
  const raw = await client.get(redisKeys.contributionRequest(weekId, requestId));
  const record = parseInternalRequestRecord(raw);
  if (!record) {
    return { state: 'new' };
  }

  const owner = parseUserContribution(
    await client.hGet(redisKeys.weeklyContributions(weekId), userId)
  );
  if (!owner || owner.requestId !== requestId) {
    throw new ContributionServiceError(
      409,
      'ALREADY_CONTRIBUTED',
      'Request ID does not belong to this user’s weekly contribution.'
    );
  }
  if (record.edgeId !== edgeId) {
    throw new ContributionServiceError(
      409,
      'ALREADY_CONTRIBUTED',
      'Request ID was already used with a different reinforcement edge.'
    );
  }

  if (record.status === 'completed' && record.finalResponse) {
    return { state: 'completed', response: record.finalResponse };
  }
  return {
    state: 'pending',
    supportApplied: record.supportApplied === true,
  };
};

/**
 * Atomically records a single accepted weekly contribution and increments edge
 * support exactly once. Idempotent replays of completed requests return the
 * stored response immediately; pending requests recover without re-incrementing
 * support when `supportApplied` is already committed.
 */
export const recordPendingContributionAtomically = async (params: {
  client: RedisClientLike;
  challenge: NetworkChallenge;
  universe: WeeklyUniverse;
  userId: string;
  edgeId: string;
  requestId: string;
}): Promise<
  | { kind: 'completed'; response: ContributionResponse }
  | { kind: 'ready-for-recompute'; contributionCount: number }
> => {
  const { client, challenge, universe, userId, edgeId, requestId } = params;
  const weekId = universe.weekId;

  // 1. Check idempotency record first.
  const initialLookup = await checkContributionRequestState({
    client,
    weekId,
    userId,
    edgeId,
    requestId,
  });
  if (initialLookup.state === 'completed') {
    return { kind: 'completed', response: initialLookup.response };
  }

  // 2. Verify saved daily solve and weekly eligibility prior to locking.
  await validateContributionPrerequisites({
    client,
    userId,
    challenge,
    universe,
    edgeId,
    requestId,
  });

  // 3. Claim user's single slot for the week (atomic HSETNX).
  await claimWeeklyContributionSlot({
    client,
    weekId,
    userId,
    edgeId,
    requestId,
  });

  const requestKey = redisKeys.contributionRequest(weekId, requestId);
  const supportKey = redisKeys.edgeSupport(weekId);
  const expiration = new Date(Date.now() + WEEKLY_STATE_TTL_SECONDS * 1000);

  // Ensure pending request key exists before entering support transaction.
  const initialRecord: InternalRequestRecord = {
    status: 'pending',
    requestId,
    edgeId,
    supportApplied: false,
  };
  const lockOutcome = await client.set(requestKey, JSON.stringify(initialRecord), {
    nx: true,
    expiration,
  });

  // If a concurrent request with the exact same requestId just created the
  // pending key, yield briefly so the winner commits supportApplied/completed
  // cleanly before recovery inspection.
  if (lockOutcome !== 'OK' && initialLookup.state === 'new') {
    for (let wait = 0; wait < 10; wait++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      const observed = parseInternalRequestRecord(await client.get(requestKey));
      if (observed?.status === 'completed' && observed.finalResponse) {
        return { kind: 'completed', response: observed.finalResponse };
      }
      if (observed?.supportApplied === true) {
        break;
      }
    }
  }

  // 4. Atomically increment edge support at most once for this requestId.
  const stepResult = await runWatchedTransaction<
    | { kind: 'completed'; response: ContributionResponse }
    | { kind: 'ready'; appliedNow: boolean }
  >(client, [requestKey, supportKey], async (tx) => {
    const current = parseInternalRequestRecord(await client.get(requestKey));
    if (current?.status === 'completed' && current.finalResponse) {
      return {
        commit: false,
        value: { kind: 'completed', response: current.finalResponse },
      };
    }
    if (current?.supportApplied === true) {
      return {
        commit: false,
        value: { kind: 'ready', appliedNow: false },
      };
    }

    const updatedPending: InternalRequestRecord = {
      status: 'pending',
      requestId,
      edgeId,
      supportApplied: true,
    };
    await tx.multi();
    await tx.hIncrBy(supportKey, edgeId, 1);
    await tx.expire(supportKey, WEEKLY_STATE_TTL_SECONDS);
    await tx.set(requestKey, JSON.stringify(updatedPending), { expiration });
    return {
      commit: true,
      buildResult: () => ({
        ok: true,
        value: { kind: 'ready', appliedNow: true },
      }),
    };
  });

  if (stepResult.kind === 'completed') {
    return stepResult;
  }

  const rawCount = await client.hGet(supportKey, edgeId);
  const contributionCount = Number(rawCount ?? '0');
  return {
    kind: 'ready-for-recompute',
    contributionCount: Number.isInteger(contributionCount)
      ? contributionCount
      : 0,
  };
};

/**
 * Full atomic & idempotent weekly contribution flow:
 * 1. Atomically records accepted contribution + single support increment.
 * 2. Recomputes bounded community optimiser outside Redis transaction (COR-03)
 *    with optimistic version commit.
 * 3. Persists final completed idempotency outcome (COR-02) and returns it.
 */
export const contributeToWeeklyColony = async (params: {
  client: RedisClientLike;
  challenge: NetworkChallenge;
  universe: WeeklyUniverse;
  userId: string;
  edgeId: string;
  requestId: string;
  seededStateDefault?: boolean;
}): Promise<ContributionResponse> => {
  const {
    client,
    challenge,
    universe,
    userId,
    edgeId,
    requestId,
    seededStateDefault = false,
  } = params;

  const atomic = await recordPendingContributionAtomically({
    client,
    challenge,
    universe,
    userId,
    edgeId,
    requestId,
  });

  if (atomic.kind === 'completed') {
    return atomic.response;
  }

  const weekId = universe.weekId;
  const requestKey = redisKeys.contributionRequest(weekId, requestId);

  // Double-check if a concurrent same-requestId worker already finalized while we waited.
  const preCheck = parseInternalRequestRecord(await client.get(requestKey));
  if (preCheck?.status === 'completed' && preCheck.finalResponse) {
    return preCheck.finalResponse;
  }

  // Recompute outside Redis transaction (COR-03).
  const committed = await recomputeAndCommitColony(client, universe, {
    seededStateDefault,
    maxRetries: 24,
  });

  const latestRawCount = await client.hGet(
    redisKeys.edgeSupport(weekId),
    edgeId
  );
  const parsedCount = Number(latestRawCount ?? String(atomic.contributionCount));
  const contributionCount = Number.isInteger(parsedCount)
    ? parsedCount
    : atomic.contributionCount;

  const finalResponse: ContributionResponse = {
    accepted: true,
    edgeId,
    contributionCount,
    selectedGraphChanged: committed.selectedGraphChanged,
    vulnerabilityBefore: committed.vulnerabilityBefore,
    vulnerabilityAfter: committed.vulnerabilityAfter,
    colonyVersion: committed.colony.version,
    status: 'completed',
  };

  const expiration = new Date(Date.now() + WEEKLY_STATE_TTL_SECONDS * 1000);
  const completedRecord: InternalRequestRecord = {
    status: 'completed',
    requestId,
    edgeId,
    supportApplied: true,
    finalResponse,
  };

  return await runWatchedTransaction(client, [requestKey], async (tx) => {
    const existing = parseInternalRequestRecord(await client.get(requestKey));
    if (existing?.status === 'completed' && existing.finalResponse) {
      return { commit: false, value: existing.finalResponse };
    }
    await tx.multi();
    await tx.set(requestKey, JSON.stringify(completedRecord), { expiration });
    return {
      commit: true,
      buildResult: () => ({ ok: true, value: finalResponse }),
    };
  });
};
