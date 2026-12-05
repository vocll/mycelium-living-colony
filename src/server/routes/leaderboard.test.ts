import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { Hono } from 'hono';
import { describe, expect } from 'vitest';
import {
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
} from '../../challenges/fixtures/demo-fixture';
import { registerErrorHandlers } from '../middleware/errors';
import { createGameRoutes } from './game';
import { createLeaderboardRoutes } from './leaderboard';

const test = createDevvitTest();

describe('/api/leaderboard routes (BE-10.7)', () => {
  test('returns ordered top entries, logged-out read-only view, signed-in highlight, and limit/date validation', async () => {
    let activeUser: string | undefined = 't2_bob_raw_id';
    let nowMs = Date.parse('2026-12-05T12:00:00.000Z');

    const app = new Hono();
    registerErrorHandlers(app);
    app.route(
      '/api/game',
      createGameRoutes({
        client: redis,
        clock: () => new Date(nowMs),
        readIdentity: () => activeUser,
      })
    );
    app.route(
      '/api/leaderboard',
      createLeaderboardRoutes({
        client: redis,
        clock: () => new Date(nowMs),
        readIdentity: () => activeUser,
      })
    );

    // Empty leaderboard initially
    const emptyRes = await app.request('/api/leaderboard');
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({
      challengeId: demoDailyChallenge.id,
      date: demoDailyChallenge.date,
      entries: [],
      bestCost: null,
      currentUserRank: null,
    });

    // Submit Bob first at t=0
    const bobRes = await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });
    expect(bobRes.status).toBe(200);

    // Submit Alice second at t=+5s with same cost & edge count -> ranks #2
    activeUser = 't2_alice_raw_id';
    nowMs += 5000;
    const aliceRes = await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });
    expect(aliceRes.status).toBe(200);

    // Logged-out read: anonymized labels, null currentUserRank, zero raw userId leak
    activeUser = undefined;
    const anonRes = await app.request('/api/leaderboard');
    expect(anonRes.status).toBe(200);
    const anonText = await anonRes.text();
    expect(anonText).not.toContain('t2_bob_raw_id');
    expect(anonText).not.toContain('t2_alice_raw_id');
    const anonPayload = JSON.parse(anonText);
    expect(anonPayload.currentUserRank).toBeNull();
    expect(anonPayload.bestCost).toBe(10);
    expect(anonPayload.entries).toHaveLength(2);
    expect(anonPayload.entries[0]?.playerLabel).toBe('Builder #1');
    expect(anonPayload.entries[0]?.isCurrentUser).toBe(false);
    expect(anonPayload.entries[1]?.playerLabel).toBe('Builder #2');
    expect(anonPayload.entries[1]?.isCurrentUser).toBe(false);

    // Signed-in as Alice -> sees currentUserRank = 2 and 'You' on row #2
    activeUser = 't2_alice_raw_id';
    const aliceBoardRes = await app.request('/api/leaderboard');
    expect(aliceBoardRes.status).toBe(200);
    const alicePayload = await aliceBoardRes.json();
    expect(alicePayload.currentUserRank).toBe(2);
    expect(alicePayload.entries[0]?.playerLabel).toBe('Builder #1');
    expect(alicePayload.entries[1]?.playerLabel).toBe('You');
    expect(alicePayload.entries[1]?.isCurrentUser).toBe(true);

    // Supports ?limit=1
    const limitedRes = await app.request('/api/leaderboard?limit=1');
    expect(limitedRes.status).toBe(200);
    const limitedPayload = await limitedRes.json();
    expect(limitedPayload.entries).toHaveLength(1);
    expect(limitedPayload.entries[0]?.rank).toBe(1);

    // Rejects invalid limit and malformed date
    const badLimitRes = await app.request('/api/leaderboard?limit=0');
    expect(badLimitRes.status).toBe(400);
    const badDateRes = await app.request('/api/leaderboard?date=bad-date');
    expect(badDateRes.status).toBe(400);
  });
});
