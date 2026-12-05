import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { Hono } from 'hono';
import { describe, expect } from 'vitest';
import {
  DEMO_FRAGILE_SELECTION,
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
} from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import { registerErrorHandlers } from '../middleware/errors';
import { createGameRoutes } from './game';

const test = createDevvitTest();

describe('/api/game routes (BE-10.2)', () => {
  test('POST /api/game/validate validates logged-out networks without persisting rank', async () => {
    const app = new Hono();
    registerErrorHandlers(app);
    app.route(
      '/api/game',
      createGameRoutes({
        client: redis,
        clock: () => new Date('2026-12-05T12:00:00.000Z'),
        readIdentity: () => undefined,
      })
    );

    const fragileRes = await app.request('/api/game/validate', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_FRAGILE_SELECTION,
      }),
    });
    expect(fragileRes.status).toBe(200);
    expect(await fragileRes.json()).toEqual({
      result: {
        valid: false,
        reason: 'single-edge-failure',
        totalCost: 9,
        failedEdgeId: 'e-b-t5',
        disconnectedTarget: 'T5',
      },
    });

    const validRes = await app.request('/api/game/validate', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });
    expect(validRes.status).toBe(200);
    expect(await validRes.json()).toEqual({
      result: {
        valid: true,
        totalCost: 10,
        selectedEdgeIds: [...DEMO_VALID_SELECTION].sort(),
      },
    });

    // No rank or player result persisted
    expect(
      await redis.zCard(redisKeys.dailyLeaderboard(demoDailyChallenge.date))
    ).toBe(0);

    // Unknown challenge returns 404
    const missingChallengeRes = await app.request('/api/game/validate', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: 'daily-1999-01-01',
        selectedEdgeIds: [],
      }),
    });
    expect(missingChallengeRes.status).toBe(404);
  });
});

describe('/api/game submit & result routes (BE-10.3)', () => {
  const defaultTestNowMs = Date.parse('2026-12-05T12:00:00.000Z');
  const buildGameApp = (
    readIdentity: () => string | undefined,
    nowMs = defaultTestNowMs
  ) => {
    const app = new Hono();
    registerErrorHandlers(app);
    app.route(
      '/api/game',
      createGameRoutes({
        client: redis,
        clock: () => new Date(nowMs),
        readIdentity,
      })
    );
    return app;
  };

  test('logged-out submit and result return 401 AUTH_REQUIRED cleanly', async () => {
    const app = buildGameApp(() => undefined);

    const submitRes = await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });
    expect(submitRes.status).toBe(401);
    expect(await submitRes.json()).toEqual({
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Sign in to save or contribute.',
      },
    });

    const resultRes = await app.request('/api/game/result');
    expect(resultRes.status).toBe(401);
  });

  test('rejects fragile networks with 422 without saving rank', async () => {
    const app = buildGameApp(() => 't2_user_fragile');

    const submitRes = await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_FRAGILE_SELECTION,
      }),
    });
    expect(submitRes.status).toBe(422);
    const bodyText = JSON.stringify(await submitRes.json());
    expect(bodyText).toContain('INVALID_NETWORK');

    expect(
      await redis.zCard(redisKeys.dailyLeaderboard(demoDailyChallenge.date))
    ).toBe(0);
    expect(
      await redis.get(redisKeys.dailyPlayer(demoDailyChallenge.date, 't2_user_fragile'))
    ).toBeUndefined();
  });

  test('authenticated submit saves valid best score and omits userId on reload', async () => {
    let activeUser = 't2_alice_secret';
    const app = buildGameApp(() => activeUser);

    const initialResultRes = await app.request('/api/game/result');
    expect(initialResultRes.status).toBe(200);
    expect(await initialResultRes.json()).toEqual({ result: null, rank: null });

    const submitRes = await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });
    expect(submitRes.status).toBe(200);
    const submitRawText = await submitRes.text();
    expect(submitRawText).not.toContain('t2_alice_secret');

    const submitPayload = JSON.parse(submitRawText);
    expect(submitPayload).toEqual({
      result: {
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: [...DEMO_VALID_SELECTION].sort(),
        totalCost: 10,
        valid: true,
        submittedAt: defaultTestNowMs,
      },
      rank: 1,
      edgeCount:
        demoDailyChallenge.seedEdges.length + DEMO_VALID_SELECTION.length,
      parCost: demoDailyChallenge.parCost,
      bestCost: 10,
    });

    const reloadRes = await app.request('/api/game/result');
    expect(reloadRes.status).toBe(200);
    const reloadRawText = await reloadRes.text();
    expect(reloadRawText).not.toContain('t2_alice_secret');
    expect(JSON.parse(reloadRawText)).toEqual({
      result: {
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: [...DEMO_VALID_SELECTION].sort(),
        totalCost: 10,
        valid: true,
        submittedAt: defaultTestNowMs,
      },
      rank: 1,
    });

    // Rejects client-forged userId / cost in body
    activeUser = 't2_bob_secret';
    const forgedRes = await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
        userId: 't2_spoofed',
      }),
    });
    expect(forgedRes.status).toBe(400);
  });
});
