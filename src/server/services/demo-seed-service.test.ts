import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect } from 'vitest';
import {
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
  demoWeeklyUniverse,
} from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import { createApp } from '../app';
import {
  resetTestSubredditColonyState,
  seedDemoColonyBaseline,
} from './demo-seed-service';
import { removeEdge } from './resilience-engine';

const test = createDevvitTest();

describe('Honest demo seed, authenticity & copied-graph verification (SIM-01..SIM-05)', () => {
  test('SIM-02 seeds baseline with zero fake players and updates honestly on authentic contribution', async () => {
    await expect(
      seedDemoColonyBaseline(redis, { confirmedTestEnvironment: false })
    ).rejects.toThrow('confirmedTestEnvironment: true');

    const seeded = await seedDemoColonyBaseline(redis, {
      confirmedTestEnvironment: true,
    });
    expect(seeded.seededState).toBe(true);
    expect(seeded.fakePlayersSeeded).toBe(0);
    expect(seeded.vulnerability).toBe(2);
    expect(seeded.reportVersion).toBe(seeded.colonyVersion);

    // Zero fake leaderboard rows or fake contribution votes created
    expect(
      await redis.zCard(redisKeys.dailyLeaderboard(demoDailyChallenge.date))
    ).toBe(0);
    expect(
      await redis.hGetAll(redisKeys.weeklyContributions(demoWeeklyUniverse.weekId))
    ).toEqual({});

    // Authentic user solves and contributes on top of seeded baseline
    const activeUser = 't2_real_tester_01';
    const app = createApp({
      client: redis,
      clock: () => new Date('2026-12-05T12:00:00.000Z'),
      readIdentity: () => activeUser,
      seededStateDefault: true,
      logSink: () => undefined,
    });

    const colonyInitial = await (await app.request('/api/community/colony')).json();
    expect(colonyInitial.seededState).toBe(true);

    // Unauthenticated contribution is blocked cleanly (SIM-03.2)
    const anonApp = createApp({
      client: redis,
      clock: () => new Date('2026-12-05T12:00:00.000Z'),
      readIdentity: () => undefined,
      logSink: () => undefined,
    });
    expect(
      (
        await anonApp.request('/api/community/contribute', {
          method: 'POST',
          body: JSON.stringify({
            edgeId: 'e-a-t5',
            requestId: '99999999-9999-4999-8999-999999999999',
          }),
        })
      ).status
    ).toBe(401);

    // Real verified submission + genuine contribution recomputes seeded colony cleanly
    expect(
      (
        await app.request('/api/game/submit', {
          method: 'POST',
          body: JSON.stringify({
            challengeId: demoDailyChallenge.id,
            selectedEdgeIds: DEMO_VALID_SELECTION,
          }),
        })
      ).status
    ).toBe(200);

    const contribRes = await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({
        edgeId: 'e-a-t5',
        requestId: '99999999-9999-4999-8999-999999999999',
      }),
    });
    expect(contribRes.status).toBe(200);
    const contribJson = await contribRes.json();
    expect(contribJson.vulnerabilityAfter).toBe(1);

    await expect(
      resetTestSubredditColonyState(redis, {
        confirmedTestEnvironment: false,
      })
    ).rejects.toThrow('confirmedTestEnvironment: true');

    const reset = await resetTestSubredditColonyState(redis, {
      confirmedTestEnvironment: true,
      dates: [demoDailyChallenge.date],
      weekIds: [demoWeeklyUniverse.weekId],
      userIds: [activeUser],
    });
    expect(reset.clearedKeys).toBeGreaterThan(0);
    expect(
      await redis.get(redisKeys.dailyPlayer(demoDailyChallenge.date, activeUser))
    ).toBeUndefined();
  });

  test('SIM-04.1 removeEdge mutates only a copied graph and leaves fixture immutable', () => {
    const originalSeedCount = demoDailyChallenge.seedEdges.length;
    const cut = removeEdge(demoDailyChallenge.seedEdges, 'base-s-a');
    expect(cut).toHaveLength(originalSeedCount - 1);
    expect(cut.some((edge) => edge.id === 'base-s-a')).toBe(false);
    expect(demoDailyChallenge.seedEdges).toHaveLength(originalSeedCount);
    expect(demoDailyChallenge.seedEdges.some((edge) => edge.id === 'base-s-a')).toBe(
      true
    );
  });
});
