import { CURATED_DAILY_CHALLENGES } from '../../challenges/daily-challenges';
import { WEEKLY_UNIVERSES } from '../../challenges/weekly-universes';
import {
  DAILY_LEADERBOARD_TTL_SECONDS,
  PLAYER_RESULT_TTL_SECONDS,
  WEEKLY_STATE_TTL_SECONDS,
  redisKeys,
} from '../../shared/constants';
import {
  type RedisClientLike,
  createBaseRedisWrapper,
} from '../repositories/redis-repository';
import {
  type Clock,
  getUtcDateString,
  getUtcWeekId,
  systemClock,
} from './time-service';

export const RETENTION_POLICY = {
  dailyPlayerTtlSeconds: PLAYER_RESULT_TTL_SECONDS,
  dailyLeaderboardTtlSeconds: DAILY_LEADERBOARD_TTL_SECONDS,
  weeklyStateTtlSeconds: WEEKLY_STATE_TTL_SECONDS,
  dailyMaxRetentionDays: 30,
  weeklyMaxRetentionDays: 14,
} as const;

export const IDENTITY_STORAGE_INVENTORY = {
  storedIdentifier: 'Reddit context.userId only (no usernames, emails, avatars, or IPs)',
  userScopedKeys: [
    'mycelium:v2:daily:{date}:player:{userId}',
    'mycelium:v2:daily:{date}:leaderboard (ZSET member = userId)',
    'mycelium:v2:weekly:{weekId}:user-contributions (HASH field = userId)',
  ],
  anonymousAggregateKeys: [
    'mycelium:v2:daily:{date}:challenge',
    'mycelium:v2:weekly:{weekId}:colony',
    'mycelium:v2:weekly:{weekId}:edge-support',
    'mycelium:v2:weekly:{weekId}:stress-report',
  ],
  accountDeletionMechanism: {
    devvitConfigTriggerSupportedInSdk: false,
    sdkVersionChecked: '@devvit/web@0.15.6 (@devvit/shared TriggerRequest)',
    procedure:
      'Use purgeUserData(client, { userId }) for explicit deletion; unclaimed records expire automatically within 14d (weekly) / 30d (daily).',
  },
} as const;

export type PurgeUserDataResult = {
  userIdRemoved: boolean;
  clearedDailyResultDates: string[];
  clearedLeaderboardDates: string[];
  clearedWeeklyContributionWeeks: string[];
  preservedAnonymousAggregates: true;
};

export type KeyRetentionCheck = {
  key: string;
  exists: boolean;
  expiresAtSeconds: number | null;
  withinPolicyBounds: boolean;
};

/**
 * Builds bounded deterministic date and week scopes covering all curated
 * boards plus rolling 31 UTC daily and 4 UTC weekly windows so user-data
 * deletion works cleanly without relying on Redis KEYS/SCAN.
 */
export const buildDefaultDeletionScope = (
  clock: Clock = systemClock
): { dates: string[]; weekIds: string[] } => {
  const dateSet = new Set<string>(CURATED_DAILY_CHALLENGES.map((c) => c.date));
  const weekSet = new Set<string>(WEEKLY_UNIVERSES.map((u) => u.weekId));

  const now = clock();
  const dayMs = 24 * 60 * 60 * 1000;
  for (let offset = 0; offset <= 30; offset++) {
    const point = new Date(now.getTime() - offset * dayMs);
    dateSet.add(getUtcDateString(point));
    weekSet.add(getUtcWeekId(point));
  }

  return {
    dates: [...dateSet].sort(),
    weekIds: [...weekSet].sort(),
  };
};

/**
 * Removes user-identifying weekly contribution uniqueness fields while preserving
 * anonymous aggregate edge support counters, colony state, and stress reports.
 */
export const purgeUserWeeklyIdentity = async (
  client: RedisClientLike,
  userId: string,
  weekIds?: string[],
  clock: Clock = systemClock
): Promise<string[]> => {
  const cleanUserId = userId.trim();
  if (cleanUserId.length === 0) {
    throw new Error('userId is required to purge weekly identity records');
  }

  const repo = createBaseRedisWrapper(client);
  const scopeWeeks = weekIds ?? buildDefaultDeletionScope(clock).weekIds;
  const cleared: string[] = [];

  for (const weekId of scopeWeeks) {
    const existing = await repo.getUserWeeklyContribution(weekId, cleanUserId);
    if (existing !== undefined) {
      await repo.deleteUserWeeklyContribution(weekId, cleanUserId);
      cleared.push(weekId);
    }
  }

  return cleared;
};

/**
 * Deletes all stored user-linked records across daily solutions, daily
 * leaderboards, and weekly contribution lock maps without disturbing
 * aggregate community colony vote counts or resilience state.
 */
export const purgeUserData = async (
  client: RedisClientLike,
  params: {
    userId: string;
    dates?: string[];
    weekIds?: string[];
    clock?: Clock;
  }
): Promise<PurgeUserDataResult> => {
  const cleanUserId = params.userId.trim();
  if (cleanUserId.length === 0) {
    throw new Error('userId is required to purge user data');
  }

  const clock = params.clock ?? systemClock;
  const defaultScope = buildDefaultDeletionScope(clock);
  const dates = params.dates ?? defaultScope.dates;
  const weekIds = params.weekIds ?? defaultScope.weekIds;
  const repo = createBaseRedisWrapper(client);

  const clearedDailyResultDates: string[] = [];
  const clearedLeaderboardDates: string[] = [];

  for (const date of dates) {
    const saved = await repo.getPlayerResult(date, cleanUserId);
    if (saved !== null) {
      await repo.deletePlayerResult(date, cleanUserId);
      clearedDailyResultDates.push(date);
    }

    const rank = await repo.getPlayerRank(date, cleanUserId);
    if (rank !== null) {
      await repo.removeLeaderboardMember(date, cleanUserId);
      clearedLeaderboardDates.push(date);
    }
  }

  const clearedWeeklyContributionWeeks = await purgeUserWeeklyIdentity(
    client,
    cleanUserId,
    weekIds,
    clock
  );

  return {
    userIdRemoved: true,
    clearedDailyResultDates,
    clearedLeaderboardDates,
    clearedWeeklyContributionWeeks,
    preservedAnonymousAggregates: true,
  };
};

/**
 * Verifies that existing user-identifying Redis keys have bounded expiration
 * timestamps consistent with MYCELIUM's retention policy.
 */
export const verifyUserKeyRetentionTTLs = async (
  client: RedisClientLike,
  params: {
    userId: string;
    date: string;
    weekId: string;
    nowMs?: number;
  }
): Promise<KeyRetentionCheck[]> => {
  const nowSeconds = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const candidates: Array<{ key: string; maxTtl: number }> = [
    {
      key: redisKeys.dailyPlayer(params.date, params.userId),
      maxTtl: RETENTION_POLICY.dailyPlayerTtlSeconds,
    },
    {
      key: redisKeys.dailyLeaderboard(params.date),
      maxTtl: RETENTION_POLICY.dailyLeaderboardTtlSeconds,
    },
    {
      key: redisKeys.weeklyContributions(params.weekId),
      maxTtl: RETENTION_POLICY.weeklyStateTtlSeconds,
    },
  ];

  const checks: KeyRetentionCheck[] = [];
  for (const entry of candidates) {
    const exists = (await client.exists(entry.key)) > 0;
    if (!exists) {
      checks.push({
        key: entry.key,
        exists: false,
        expiresAtSeconds: null,
        withinPolicyBounds: true,
      });
      continue;
    }

    const expireAt = await client.expireTime(entry.key);
    const hasExpiration = expireAt > 0;
    const remainingSeconds = hasExpiration ? expireAt - nowSeconds : Infinity;
    checks.push({
      key: entry.key,
      exists: true,
      expiresAtSeconds: hasExpiration ? expireAt : null,
      withinPolicyBounds:
        hasExpiration && remainingSeconds <= entry.maxTtl + 60,
    });
  }

  return checks;
};
