import { redis } from '@devvit/web/server';
import { validateChallengeSchema } from '../../shared/challenge-schema';
import {
  DAILY_LEADERBOARD_TTL_SECONDS,
  MAX_LEADERBOARD_ENTRIES,
  PLAYER_RESULT_TTL_SECONDS,
  REDIS_TX_MAX_RETRIES,
  WEEKLY_STATE_TTL_SECONDS,
  redisKeys,
} from '../../shared/constants';
import type {
  ContributionRequestRecord,
  NetworkChallenge,
  StressTestResponse,
  ValidatedResult,
  WeeklyColony,
} from '../../shared/types';

export type StoredWeeklyColony = WeeklyColony & {
  seededState: boolean;
};

export type RedisClientLike = typeof redis;
export type RedisTxLike = Awaited<ReturnType<RedisClientLike['watch']>>;

export type WatchTxLike = {
  multi(): Promise<void>;
  exec(): Promise<unknown[]>;
  discard(): Promise<void>;
  unwatch(): Promise<unknown>;
};

export type WatchableRedisClient = {
  watch(...keys: string[]): Promise<WatchTxLike>;
};

export class RedisConflictError extends Error {
  constructor(message = 'Redis optimistic transaction conflict') {
    super(message);
    this.name = 'RedisConflictError';
  }
}

export const parseJsonSafe = <T>(
  raw: string | undefined,
  guard: (value: unknown) => T | null
): T | null => {
  if (raw === undefined || raw.length === 0) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return guard(parsed);
  } catch {
    return null;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

export const parseValidatedResult = (raw: unknown): ValidatedResult | null => {
  if (!isRecord(raw)) return null;
  const userId = raw['userId'];
  const challengeId = raw['challengeId'];
  const selectedEdgeIds = raw['selectedEdgeIds'];
  const totalCost = raw['totalCost'];
  const valid = raw['valid'];
  const submittedAt = raw['submittedAt'];

  if (
    typeof userId !== 'string' ||
    typeof challengeId !== 'string' ||
    !Array.isArray(selectedEdgeIds) ||
    !selectedEdgeIds.every((id) => typeof id === 'string') ||
    typeof totalCost !== 'number' ||
    !Number.isInteger(totalCost) ||
    valid !== true ||
    typeof submittedAt !== 'number'
  ) {
    return null;
  }
  return {
    userId,
    challengeId,
    selectedEdgeIds: [...selectedEdgeIds],
    totalCost,
    valid: true,
    submittedAt,
  };
};

export const parseContributionRequestRecord = (
  raw: unknown
): ContributionRequestRecord | null => {
  if (!isRecord(raw)) return null;
  const status = raw['status'];
  const requestId = raw['requestId'];
  const edgeId = raw['edgeId'];
  if (
    (status !== 'pending' && status !== 'completed') ||
    typeof requestId !== 'string' ||
    typeof edgeId !== 'string'
  ) {
    return null;
  }
  const finalRaw = raw['finalResponse'];
  if (finalRaw === undefined) {
    return { status, requestId, edgeId };
  }
  if (!isRecord(finalRaw)) return null;
  if (
    typeof finalRaw['accepted'] !== 'boolean' ||
    typeof finalRaw['edgeId'] !== 'string' ||
    typeof finalRaw['contributionCount'] !== 'number' ||
    typeof finalRaw['selectedGraphChanged'] !== 'boolean' ||
    typeof finalRaw['vulnerabilityBefore'] !== 'number' ||
    typeof finalRaw['vulnerabilityAfter'] !== 'number' ||
    typeof finalRaw['colonyVersion'] !== 'number' ||
    (finalRaw['status'] !== 'completed' && finalRaw['status'] !== 'pending')
  ) {
    return null;
  }
  return {
    status,
    requestId,
    edgeId,
    finalResponse: {
      accepted: finalRaw['accepted'],
      edgeId: finalRaw['edgeId'],
      contributionCount: finalRaw['contributionCount'],
      selectedGraphChanged: finalRaw['selectedGraphChanged'],
      vulnerabilityBefore: finalRaw['vulnerabilityBefore'],
      vulnerabilityAfter: finalRaw['vulnerabilityAfter'],
      colonyVersion: finalRaw['colonyVersion'],
      status: finalRaw['status'],
    },
  };
};

export const parseStressReport = (raw: unknown): StressTestResponse | null => {
  if (!isRecord(raw)) return null;
  const weekId = raw['weekId'];
  const colonyVersion = raw['colonyVersion'];
  const vulnerability = raw['vulnerability'];
  const testsRaw = raw['tests'];
  if (
    typeof weekId !== 'string' ||
    typeof colonyVersion !== 'number' ||
    !Number.isInteger(colonyVersion) ||
    typeof vulnerability !== 'number' ||
    !Number.isInteger(vulnerability) ||
    !Array.isArray(testsRaw)
  ) {
    return null;
  }
  const tests: StressTestResponse['tests'] = [];
  for (const item of testsRaw) {
    if (!isRecord(item)) return null;
    const removedEdgeId = item['removedEdgeId'];
    const disconnectedTargets = item['disconnectedTargets'];
    if (
      typeof removedEdgeId !== 'string' ||
      !Array.isArray(disconnectedTargets) ||
      !disconnectedTargets.every((t) => typeof t === 'string')
    ) {
      return null;
    }
    tests.push({
      removedEdgeId,
      disconnectedTargets: [...disconnectedTargets],
    });
  }
  return { weekId, colonyVersion, vulnerability, tests };
};

export const parseColonyHash = (
  weekId: string,
  hash: Record<string, string>
): StoredWeeklyColony | null => {
  const weeklyUniverseId = hash['weeklyUniverseId'];
  const selectedRaw = hash['selectedEdgeIds'];
  const budgetRaw = hash['communityBudget'];
  const versionRaw = hash['version'];
  if (
    !weeklyUniverseId ||
    selectedRaw === undefined ||
    budgetRaw === undefined ||
    versionRaw === undefined
  ) {
    return null;
  }
  const selectedEdgeIds = parseJsonSafe<string[]>(selectedRaw, (v) =>
    Array.isArray(v) && v.every((id) => typeof id === 'string') ? [...v] : null
  );
  const communityBudget = Number(budgetRaw);
  const version = Number(versionRaw);
  if (
    selectedEdgeIds === null ||
    !Number.isInteger(communityBudget) ||
    !Number.isInteger(version)
  ) {
    return null;
  }
  return {
    weekId,
    weeklyUniverseId,
    selectedEdgeIds,
    communityBudget,
    version,
    seededState: hash['seededState'] === 'true',
  };
};

export const isWatchConflictError = (error: unknown): boolean => {
  if (error instanceof RedisConflictError) {
    return true;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes('watch') ||
      msg.includes('execabort') ||
      msg.includes('transaction') ||
      msg.includes('conflict')
    );
  }
  return false;
};

/**
 * Executes a short optimistic Redis WATCH/MULTI/EXEC transaction with bounded
 * retries and guaranteed cleanup (`unwatch`/`discard`) on abort.
 */
export const runWatchedTransaction = async <T, TTx extends WatchTxLike = RedisTxLike>(
  client: { watch(...keys: string[]): Promise<TTx> },
  watchKeys: string[],
  step: (
    tx: TTx
  ) => Promise<
    | { commit: false; value: T }
    | {
        commit: true;
        buildResult: (execReplies: unknown[]) => {
          ok: boolean;
          value?: T;
        };
      }
  >,
  maxRetries: number = REDIS_TX_MAX_RETRIES
): Promise<T> => {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const tx = await client.watch(...watchKeys);
    let multiStarted = false;
    try {
      const decision = await step(tx);
      if (!decision.commit) {
        await tx.unwatch();
        return decision.value;
      }
      multiStarted = true;
      const replies = await tx.exec();
      const built = decision.buildResult(replies);
      if (built.ok && built.value !== undefined) {
        return built.value;
      }
    } catch (error) {
      if (multiStarted) {
        await tx.discard().catch(() => undefined);
      } else {
        await tx.unwatch().catch(() => undefined);
      }
      if (!isWatchConflictError(error) || attempt === maxRetries - 1) {
        throw error;
      }
      continue;
    }
  }
  throw new RedisConflictError(
    `Exceeded max Redis transaction retries (${maxRetries})`
  );
};

export const createBaseRedisWrapper = (client: RedisClientLike = redis) => {
  return {
    client,
    getJson: async <T>(
      key: string,
      guard: (value: unknown) => T | null
    ): Promise<T | null> => {
      const raw = await client.get(key);
      return parseJsonSafe(raw, guard);
    },
    setJson: async (
      key: string,
      value: unknown,
      ttlSeconds?: number
    ): Promise<void> => {
      await client.set(key, JSON.stringify(value));
      if (ttlSeconds !== undefined && ttlSeconds > 0) {
        await client.expire(key, ttlSeconds);
      }
    },
    runWatchedTransaction: <T>(
      watchKeys: string[],
      step: Parameters<typeof runWatchedTransaction<T>>[2],
      maxRetries?: number
    ) => runWatchedTransaction(client, watchKeys, step, maxRetries),
    getDailyChallenge: async (date: string): Promise<NetworkChallenge | null> => {
      const raw = await client.get(redisKeys.dailyChallenge(date));
      return parseJsonSafe(raw, (value) => {
        const checked = validateChallengeSchema(value);
        return checked.ok ? checked.value : null;
      });
    },
    saveDailyChallengeIfAbsent: async (
      challenge: NetworkChallenge,
      ttlSeconds: number = DAILY_LEADERBOARD_TTL_SECONDS
    ): Promise<void> => {
      const key = redisKeys.dailyChallenge(challenge.date);
      const checked = validateChallengeSchema(challenge);
      if (!checked.ok) {
        throw new Error(
          `Refusing to persist invalid challenge ${challenge.id}: ${checked.errors.join('; ')}`
        );
      }
      const expiration = new Date(Date.now() + ttlSeconds * 1000);
      await client.set(key, JSON.stringify(checked.value), {
        nx: true,
        expiration,
      });
    },
    getPlayerResult: async (
      date: string,
      userId: string
    ): Promise<ValidatedResult | null> => {
      const raw = await client.get(redisKeys.dailyPlayer(date, userId));
      return parseJsonSafe(raw, parseValidatedResult);
    },
    savePlayerResult: async (
      date: string,
      result: ValidatedResult,
      ttlSeconds: number = PLAYER_RESULT_TTL_SECONDS
    ): Promise<void> => {
      const key = redisKeys.dailyPlayer(date, result.userId);
      const expiration = new Date(Date.now() + ttlSeconds * 1000);
      await client.set(key, JSON.stringify(result), { expiration });
    },
    deletePlayerResult: async (date: string, userId: string): Promise<void> => {
      await client.del(redisKeys.dailyPlayer(date, userId));
    },
    upsertLeaderboardEntry: async (
      date: string,
      userId: string,
      score: number,
      maxEntries: number = MAX_LEADERBOARD_ENTRIES,
      ttlSeconds: number = DAILY_LEADERBOARD_TTL_SECONDS
    ): Promise<void> => {
      const key = redisKeys.dailyLeaderboard(date);
      await client.zAdd(key, { member: userId, score });
      if (maxEntries > 0) {
        await client.zRemRangeByRank(key, maxEntries, -1);
      }
      if (ttlSeconds > 0) {
        await client.expire(key, ttlSeconds);
      }
    },
    getLeaderboardResults: async (
      date: string,
      limit: number = MAX_LEADERBOARD_ENTRIES
    ): Promise<ValidatedResult[]> => {
      const capped = Math.max(1, Math.min(limit, MAX_LEADERBOARD_ENTRIES));
      const key = redisKeys.dailyLeaderboard(date);
      const members = await client.zRange(key, 0, capped - 1, { by: 'rank' });
      const results: ValidatedResult[] = [];
      for (const entry of members) {
        const raw = await client.get(redisKeys.dailyPlayer(date, entry.member));
        const parsed = parseJsonSafe(raw, parseValidatedResult);
        if (parsed) {
          results.push(parsed);
        }
      }
      return results;
    },
    getPlayerRank: async (
      date: string,
      userId: string
    ): Promise<number | null> => {
      const rank = await client.zRank(redisKeys.dailyLeaderboard(date), userId);
      return rank !== undefined ? rank + 1 : null;
    },
    removeLeaderboardMember: async (
      date: string,
      userId: string
    ): Promise<void> => {
      await client.zRem(redisKeys.dailyLeaderboard(date), [userId]);
    },
    getWeeklyColony: async (
      weekId: string
    ): Promise<StoredWeeklyColony | null> => {
      const hash = await client.hGetAll(redisKeys.weeklyColony(weekId));
      return parseColonyHash(weekId, hash);
    },
    saveWeeklyColony: async (
      colony: StoredWeeklyColony,
      ttlSeconds: number = WEEKLY_STATE_TTL_SECONDS
    ): Promise<void> => {
      const key = redisKeys.weeklyColony(colony.weekId);
      await client.hSet(key, {
        weeklyUniverseId: colony.weeklyUniverseId,
        selectedEdgeIds: JSON.stringify(colony.selectedEdgeIds),
        communityBudget: String(colony.communityBudget),
        version: String(colony.version),
        seededState: colony.seededState ? 'true' : 'false',
      });
      if (ttlSeconds > 0) {
        await client.expire(key, ttlSeconds);
      }
    },
    getEdgeSupportCounts: async (
      weekId: string
    ): Promise<Record<string, number>> => {
      const hash = await client.hGetAll(redisKeys.edgeSupport(weekId));
      const counts: Record<string, number> = {};
      for (const [edgeId, rawCount] of Object.entries(hash)) {
        const num = Number(rawCount);
        if (Number.isInteger(num) && num >= 0) {
          counts[edgeId] = num;
        }
      }
      return counts;
    },
    getUserWeeklyContribution: async (
      weekId: string,
      userId: string
    ): Promise<string | undefined> => {
      return await client.hGet(redisKeys.weeklyContributions(weekId), userId);
    },
    deleteUserWeeklyContribution: async (
      weekId: string,
      userId: string
    ): Promise<void> => {
      await client.hDel(redisKeys.weeklyContributions(weekId), [userId]);
    },
    getContributionRequest: async (
      weekId: string,
      requestId: string
    ): Promise<ContributionRequestRecord | null> => {
      const raw = await client.get(
        redisKeys.contributionRequest(weekId, requestId)
      );
      return parseJsonSafe(raw, parseContributionRequestRecord);
    },
    saveContributionRequest: async (
      weekId: string,
      record: ContributionRequestRecord,
      ttlSeconds: number = WEEKLY_STATE_TTL_SECONDS
    ): Promise<void> => {
      const key = redisKeys.contributionRequest(weekId, record.requestId);
      const expiration = new Date(Date.now() + ttlSeconds * 1000);
      await client.set(key, JSON.stringify(record), { expiration });
    },
    getStressReport: async (
      weekId: string
    ): Promise<StressTestResponse | null> => {
      const raw = await client.get(redisKeys.stressReport(weekId));
      return parseJsonSafe(raw, parseStressReport);
    },
    saveStressReport: async (
      report: StressTestResponse,
      ttlSeconds: number = WEEKLY_STATE_TTL_SECONDS
    ): Promise<void> => {
      const key = redisKeys.stressReport(report.weekId);
      const expiration = new Date(Date.now() + ttlSeconds * 1000);
      await client.set(key, JSON.stringify(report), { expiration });
    },
    applyWeeklyExpiration: async (
      weekId: string,
      ttlSeconds: number = WEEKLY_STATE_TTL_SECONDS
    ): Promise<void> => {
      if (ttlSeconds <= 0) return;
      const keys = [
        redisKeys.weeklyColony(weekId),
        redisKeys.edgeSupport(weekId),
        redisKeys.weeklyContributions(weekId),
        redisKeys.stressReport(weekId),
      ];
      for (const key of keys) {
        if ((await client.exists(key)) > 0) {
          await client.expire(key, ttlSeconds);
        }
      }
    },
  };
};
