import { CURATED_DAILY_CHALLENGES } from '../../challenges/daily-challenges';
import { demoDailyChallenge, demoWeeklyUniverse } from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import type { NetworkChallenge, WeeklyUniverse } from '../../shared/types';
import {
  type RedisClientLike,
  createBaseRedisWrapper,
} from '../repositories/redis-repository';
import { computeColonyVulnerability, ensureWeeklyColonyInitialized } from './community-optimizer';
import { getOrGenerateStressReport } from './stress-report-service';

export type DemoSeedResult = {
  challengeId: string;
  challengeDate: string;
  weekId: string;
  colonyVersion: number;
  vulnerability: number;
  selectedEdgeIds: string[];
  seededState: true;
  fakePlayersSeeded: 0;
  reportVersion: number;
};

/**
 * Isolated test-only seed helper (SIM-02). Seeds ONLY challenge metadata and
 * the starting weekly colony baseline (`seededState: true`) computing V(G) and
 * stress report through the real graph engine—never hardcoding vulnerability
 * metrics and never inventing fake players, leaderboard ranks, or fake votes.
 */
export const seedDemoColonyBaseline = async (
  client: RedisClientLike,
  options: {
    confirmedTestEnvironment: boolean;
    challenge?: NetworkChallenge;
    universe?: WeeklyUniverse;
  }
): Promise<DemoSeedResult> => {
  if (!options.confirmedTestEnvironment) {
    throw new Error(
      'Refusing to seed demo baseline without confirmedTestEnvironment: true'
    );
  }
  const challenge = options.challenge ?? demoDailyChallenge;
  const universe = options.universe ?? demoWeeklyUniverse;
  if (
    challenge.weeklyUniverseId !== universe.id ||
    challenge.weekId !== universe.weekId
  ) {
    throw new Error(
      `Challenge ${challenge.id} does not align with weekly universe ${universe.id}`
    );
  }

  const repo = createBaseRedisWrapper(client);
  await repo.saveDailyChallengeIfAbsent(challenge);

  const initialColony = await ensureWeeklyColonyInitialized(client, universe, true);
  const vulnerability = computeColonyVulnerability(
    universe,
    initialColony.selectedEdgeIds
  );
  const report = await getOrGenerateStressReport(client, universe, {
    seededStateDefault: true,
  });

  return {
    challengeId: challenge.id,
    challengeDate: challenge.date,
    weekId: universe.weekId,
    colonyVersion: initialColony.version,
    vulnerability,
    selectedEdgeIds: initialColony.selectedEdgeIds,
    seededState: true,
    fakePlayersSeeded: 0,
    reportVersion: report.colonyVersion,
  };
};

/**
 * Isolated test-only reset helper removing only test-scoped namespace keys for
 * explicit dates and weeks within the active subreddit test installation.
 */
export const resetTestSubredditColonyState = async (
  client: RedisClientLike,
  scope: {
    confirmedTestEnvironment: boolean;
    dates?: string[];
    weekIds?: string[];
    userIds?: string[];
  }
): Promise<{ clearedKeys: number }> => {
  if (!scope.confirmedTestEnvironment) {
    throw new Error(
      'Refusing to reset test namespace without confirmedTestEnvironment: true'
    );
  }
  const dates = scope.dates ?? CURATED_DAILY_CHALLENGES.map((c) => c.date);
  const weekIds = scope.weekIds ?? [demoWeeklyUniverse.weekId];
  const userIds = scope.userIds ?? [];

  const keysToDelete: string[] = [];
  for (const date of dates) {
    keysToDelete.push(
      redisKeys.dailyChallenge(date),
      redisKeys.dailyLeaderboard(date)
    );
    for (const userId of userIds) {
      keysToDelete.push(redisKeys.dailyPlayer(date, userId));
    }
  }
  for (const weekId of weekIds) {
    keysToDelete.push(
      redisKeys.weeklyColony(weekId),
      redisKeys.edgeSupport(weekId),
      redisKeys.weeklyContributions(weekId),
      redisKeys.stressReport(weekId)
    );
  }

  let clearedKeys = 0;
  for (const key of keysToDelete) {
    if ((await client.exists(key)) > 0) {
      await client.del(key);
      clearedKeys += 1;
    }
  }
  return { clearedKeys };
};
