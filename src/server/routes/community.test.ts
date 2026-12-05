import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { Hono } from 'hono';
import { describe, expect } from 'vitest';
import {
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
  demoWeeklyUniverse,
} from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import { registerErrorHandlers } from '../middleware/errors';
import { isValidNetwork } from '../services/graph-validator';
import { createGameRoutes } from './game';
import { createCommunityRoutes } from './community';

const test = createDevvitTest();

describe('/api/community routes', () => {
  const defaultClock = () => new Date('2026-12-05T12:00:00.000Z');

  const buildCommunityApp = (readIdentity: () => string | undefined) => {
    const app = new Hono();
    registerErrorHandlers(app);
    app.route(
      '/api/community',
      createCommunityRoutes({
        client: redis,
        clock: defaultClock,
        readIdentity,
      })
    );
    return app;
  };

  test('BE-10.4 GET /api/community/colony returns initialized colony, vulnerability, and auth-aware contribution flag', async () => {
    const loggedOutApp = buildCommunityApp(() => undefined);
    const res1 = await loggedOutApp.request('/api/community/colony');
    expect(res1.status).toBe(200);
    const payload1 = await res1.json();
    expect(payload1).toEqual({
      colony: {
        weekId: demoWeeklyUniverse.weekId,
        weeklyUniverseId: demoWeeklyUniverse.id,
        selectedEdgeIds: [],
        communityBudget: demoWeeklyUniverse.communityBudget,
        version: 1,
      },
      universe: demoWeeklyUniverse,
      vulnerability: 2,
      supportCounts: {},
      seededState: false,
      hasContributedThisWeek: false,
    });

    await redis.hSet(redisKeys.weeklyContributions(demoWeeklyUniverse.weekId), {
      t2_contributor_1: 'e-a-t5',
    });

    const contributedApp = buildCommunityApp(() => 't2_contributor_1');
    const res2 = await contributedApp.request('/api/community/colony');
    expect(res2.status).toBe(200);
    const text2 = await res2.text();
    expect(text2).not.toContain('t2_contributor_1');
    expect(JSON.parse(text2).hasContributedThisWeek).toBe(true);
  });

  test('BE-10.5 POST /api/community/contribute enforces auth, verified daily solve, eligible edge, idempotency, and once-per-week limit', async () => {
    const reqUuid1 = '11111111-1111-4111-8111-111111111111';
    const reqUuid2 = '22222222-2222-4222-8222-222222222222';
    const eligibleEdge = demoWeeklyUniverse.candidateEdges[0]?.id ?? '';
    expect(eligibleEdge.length).toBeGreaterThan(0);

    // 1. Logged out -> 401
    const loggedOutApp = buildCommunityApp(() => undefined);
    const unauthRes = await loggedOutApp.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({ edgeId: eligibleEdge, requestId: reqUuid1 }),
    });
    expect(unauthRes.status).toBe(401);

    // 2. Signed in without verified daily solve -> 403 VERIFIED_RESULT_REQUIRED
    const app = new Hono();
    registerErrorHandlers(app);
    const userId = 't2_alice_contrib';
    app.route(
      '/api/game',
      createGameRoutes({
        client: redis,
        clock: defaultClock,
        readIdentity: () => userId,
      })
    );
    app.route(
      '/api/community',
      createCommunityRoutes({
        client: redis,
        clock: defaultClock,
        readIdentity: () => userId,
      })
    );

    const noSolveRes = await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({ edgeId: eligibleEdge, requestId: reqUuid1 }),
    });
    expect(noSolveRes.status).toBe(403);

    // Verify solve first
    const checked = isValidNetwork(demoDailyChallenge, DEMO_VALID_SELECTION);
    expect(checked.valid).toBe(true);
    const submitRes = await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });
    expect(submitRes.status).toBe(200);

    // 3. Ineligible edge -> 422 INELIGIBLE_EDGE
    const badEdgeRes = await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({ edgeId: 'nonexistent-edge', requestId: reqUuid1 }),
    });
    expect(badEdgeRes.status).toBe(422);

    // 4. First valid contribution -> 200
    const firstRes = await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({ edgeId: eligibleEdge, requestId: reqUuid1 }),
    });
    expect(firstRes.status).toBe(200);
    const firstBody = await firstRes.json();
    expect(firstBody.accepted).toBe(true);
    expect(firstBody.contributionCount).toBe(1);
    expect(firstBody.status).toBe('completed');

    // 5. Idempotent replay with same requestId -> 200 with exact same result
    const replayRes = await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({ edgeId: eligibleEdge, requestId: reqUuid1 }),
    });
    expect(replayRes.status).toBe(200);
    expect(await replayRes.json()).toEqual(firstBody);

    // 6. Second contribution with different requestId in same week -> 409 ALREADY_CONTRIBUTED
    const secondRes = await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({ edgeId: eligibleEdge, requestId: reqUuid2 }),
    });
    expect(secondRes.status).toBe(409);
  });

  test('BE-10.6 GET /api/community/stress-test returns report aligned with live colonyVersion after contribution', async () => {
    let activeUser = 't2_alice_stress';
    const app = new Hono();
    registerErrorHandlers(app);
    app.route(
      '/api/game',
      createGameRoutes({
        client: redis,
        clock: defaultClock,
        readIdentity: () => activeUser,
      })
    );
    app.route(
      '/api/community',
      createCommunityRoutes({
        client: redis,
        clock: defaultClock,
        readIdentity: () => activeUser,
      })
    );

    // Initial stress test (v1)
    const initialStressRes = await app.request('/api/community/stress-test');
    expect(initialStressRes.status).toBe(200);
    const initialReport = await initialStressRes.json();
    expect(initialReport.weekId).toBe(demoWeeklyUniverse.weekId);
    expect(initialReport.colonyVersion).toBe(1);
    expect(initialReport.vulnerability).toBe(2);
    expect(initialReport.tests.length).toBe(2);

    // Solve & contribute reinforcing edge that heals a vulnerability
    await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });

    const contribRes = await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({
        edgeId: 'e-a-t5',
        requestId: '33333333-3333-4333-8333-333333333333',
      }),
    });
    expect(contribRes.status).toBe(200);
    const contribBody = await contribRes.json();

    // Subsequent stress test reflects updated colonyVersion and vulnerability
    const afterColonyRes = await app.request('/api/community/colony');
    const afterColony = await afterColonyRes.json();
    const updatedStressRes = await app.request('/api/community/stress-test');
    expect(updatedStressRes.status).toBe(200);
    const updatedReport = await updatedStressRes.json();

    expect(updatedReport.colonyVersion).toBe(afterColony.colony.version);
    expect(updatedReport.colonyVersion).toBe(contribBody.colonyVersion);
    expect(updatedReport.vulnerability).toBe(afterColony.vulnerability);
    expect(updatedReport.vulnerability).toBeLessThan(initialReport.vulnerability);

    // Second user logged-out read also gets the up-to-date cached report cleanly
    activeUser = '';
    const cachedStressRes = await app.request('/api/community/stress-test');
    expect(cachedStressRes.status).toBe(200);
    expect(await cachedStressRes.json()).toEqual(updatedReport);
  });
});
