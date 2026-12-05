import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect } from 'vitest';
import { demoDailyChallenge } from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import type { ValidatedResult } from '../../shared/types';
import {
  RedisConflictError,
  createBaseRedisWrapper,
  runWatchedTransaction,
} from './redis-repository';

const test = createDevvitTest();

describe('redis-repository wrapper (BE-07.1)', () => {
  test('reads and writes JSON with bounded TTL and runs watched transactions cleanly', async () => {
    const repo = createBaseRedisWrapper(redis);
    const key = redisKeys.dailyChallenge('2026-12-05');
    await repo.setJson(key, { id: 'daily-2026-12-05' }, 120);

    const parsed = await repo.getJson(key, (raw) =>
      typeof raw === 'object' &&
      raw !== null &&
      'id' in raw &&
      typeof raw.id === 'string'
        ? { id: raw.id }
        : null
    );
    expect(parsed).toEqual({ id: 'daily-2026-12-05' });
    expect(await redis.expireTime(key)).toBeGreaterThan(0);

    const txResult = await repo.runWatchedTransaction([key], async (tx) => {
      await tx.multi();
      await tx.set(key, JSON.stringify({ id: 'updated' }));
      return {
        commit: true,
        buildResult: () => ({ ok: true, value: 'committed' }),
      };
    });
    expect(txResult).toBe('committed');
  });

  test('retries on WATCH conflict and throws RedisConflictError if retries exhaust', async () => {
    let attempts = 0;
    const txStub = {
      multi: async () => undefined,
      exec: async () => {
        attempts++;
        throw new RedisConflictError('simulated watch conflict');
      },
      discard: async () => undefined,
      unwatch: async () => txStub,
    };
    const fakeClient = {
      watch: async () => txStub,
    };

    await expect(
      runWatchedTransaction(
        fakeClient,
        ['k'],
        async (tx) => {
          await tx.multi();
          return {
            commit: true,
            buildResult: () => ({ ok: true, value: true }),
          };
        },
        3
      )
    ).rejects.toBeInstanceOf(RedisConflictError);
    expect(attempts).toBe(3);
  });

  test('persists daily challenge immutably and validates schema on read (BE-07.2)', async () => {
    const repo = createBaseRedisWrapper(redis);
    await repo.saveDailyChallengeIfAbsent(demoDailyChallenge);
    const loaded = await repo.getDailyChallenge(demoDailyChallenge.date);
    expect(loaded).toEqual(demoDailyChallenge);

    // Attempting to overwrite same date with modified budget leaves original immutable
    await repo.saveDailyChallengeIfAbsent({
      ...demoDailyChallenge,
      individualBudget: 99,
    });
    expect((await repo.getDailyChallenge(demoDailyChallenge.date))?.individualBudget).toBe(10);
  });

  test('saves, retrieves, and deletes player daily results with bounded TTL (BE-07.3)', async () => {
    const repo = createBaseRedisWrapper(redis);
    const saved: ValidatedResult = {
      userId: 't2_player1',
      challengeId: demoDailyChallenge.id,
      selectedEdgeIds: ['e-a-t1', 'e-b-t1'],
      totalCost: 2,
      valid: true,
      submittedAt: 1796432400000,
    };
    await repo.savePlayerResult(demoDailyChallenge.date, saved);
    expect(
      await repo.getPlayerResult(demoDailyChallenge.date, 't2_player1')
    ).toEqual(saved);
    expect(
      await redis.expireTime(
        redisKeys.dailyPlayer(demoDailyChallenge.date, 't2_player1')
      )
    ).toBeGreaterThan(0);

    await repo.deletePlayerResult(demoDailyChallenge.date, 't2_player1');
    expect(
      await repo.getPlayerResult(demoDailyChallenge.date, 't2_player1')
    ).toBeNull();
  });

  test('bounds leaderboard sorted set to top 25 entries and resolves 1-based rank (BE-07.4)', async () => {
    const repo = createBaseRedisWrapper(redis);
    const date = demoDailyChallenge.date;

    for (let i = 1; i <= 30; i++) {
      const userId = `t2_user_${i}`;
      await repo.savePlayerResult(date, {
        userId,
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: ['e-a-t1'],
        totalCost: i,
        valid: true,
        submittedAt: 1796432400000 + i,
      });
      await repo.upsertLeaderboardEntry(date, userId, i * 1_000_000_000_000);
    }

    expect(await redis.zCard(redisKeys.dailyLeaderboard(date))).toBe(25);
    expect(await repo.getPlayerRank(date, 't2_user_1')).toBe(1);
    expect(await repo.getPlayerRank(date, 't2_user_25')).toBe(25);
    expect(await repo.getPlayerRank(date, 't2_user_26')).toBeNull();

    const top = await repo.getLeaderboardResults(date, 25);
    expect(top).toHaveLength(25);
    expect(top[0]?.userId).toBe('t2_user_1');
    expect(top[24]?.userId).toBe('t2_user_25');

    await repo.removeLeaderboardMember(date, 't2_user_1');
    expect(await repo.getPlayerRank(date, 't2_user_1')).toBeNull();
  });

  test('persists and retrieves weekly colony, edge support, requests, and stress report (BE-07.5)', async () => {
    const repo = createBaseRedisWrapper(redis);
    const weekId = '2026-11-30';

    await repo.saveWeeklyColony({
      weekId,
      weeklyUniverseId: 'universe-2026-11-30-demo-01',
      selectedEdgeIds: ['e-a-t5'],
      communityBudget: 9,
      version: 2,
      seededState: true,
    });
    expect(await repo.getWeeklyColony(weekId)).toEqual({
      weekId,
      weeklyUniverseId: 'universe-2026-11-30-demo-01',
      selectedEdgeIds: ['e-a-t5'],
      communityBudget: 9,
      version: 2,
      seededState: true,
    });

    await redis.hIncrBy(redisKeys.edgeSupport(weekId), 'e-a-t5', 3);
    expect(await repo.getEdgeSupportCounts(weekId)).toEqual({ 'e-a-t5': 3 });

    await repo.saveContributionRequest(weekId, {
      status: 'completed',
      requestId: 'req-abc',
      edgeId: 'e-a-t5',
      finalResponse: {
        accepted: true,
        edgeId: 'e-a-t5',
        contributionCount: 3,
        selectedGraphChanged: true,
        vulnerabilityBefore: 2,
        vulnerabilityAfter: 1,
        colonyVersion: 2,
        status: 'completed',
      },
    });
    expect((await repo.getContributionRequest(weekId, 'req-abc'))?.status).toBe(
      'completed'
    );

    await repo.saveStressReport({
      weekId,
      colonyVersion: 2,
      vulnerability: 1,
      tests: [{ removedEdgeId: 'e-b-t4', disconnectedTargets: ['T4'] }],
    });
    expect((await repo.getStressReport(weekId))?.vulnerability).toBe(1);
  });

  test('applies bounded TTL expiration across daily and weekly Redis keys (BE-07.6)', async () => {
    const repo = createBaseRedisWrapper(redis);
    const date = demoDailyChallenge.date;
    const weekId = '2026-11-30';

    await repo.saveDailyChallengeIfAbsent(demoDailyChallenge);
    await repo.savePlayerResult(date, {
      userId: 't2_ttl_user',
      challengeId: demoDailyChallenge.id,
      selectedEdgeIds: ['e-a-t1'],
      totalCost: 1,
      valid: true,
      submittedAt: 1796432400000,
    });
    await repo.upsertLeaderboardEntry(date, 't2_ttl_user', 1_000_000_000_000);

    await repo.saveWeeklyColony({
      weekId,
      weeklyUniverseId: 'universe-2026-11-30-demo-01',
      selectedEdgeIds: [],
      communityBudget: 9,
      version: 1,
      seededState: true,
    });
    await redis.hIncrBy(redisKeys.edgeSupport(weekId), 'e-a-t5', 1);
    await redis.hSetNX(redisKeys.weeklyContributions(weekId), 't2_ttl_user', 'e-a-t5');
    await repo.saveStressReport({
      weekId,
      colonyVersion: 1,
      vulnerability: 2,
      tests: [],
    });
    await repo.saveContributionRequest(weekId, {
      status: 'completed',
      requestId: 'req-ttl',
      edgeId: 'e-a-t5',
    });
    await repo.applyWeeklyExpiration(weekId, 600);

    const boundedKeys = [
      redisKeys.dailyChallenge(date),
      redisKeys.dailyPlayer(date, 't2_ttl_user'),
      redisKeys.dailyLeaderboard(date),
      redisKeys.weeklyColony(weekId),
      redisKeys.edgeSupport(weekId),
      redisKeys.weeklyContributions(weekId),
      redisKeys.stressReport(weekId),
      redisKeys.contributionRequest(weekId, 'req-ttl'),
    ];
    for (const key of boundedKeys) {
      expect(await redis.expireTime(key), key).toBeGreaterThan(0);
    }
  });
});
