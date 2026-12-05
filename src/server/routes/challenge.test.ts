import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { Hono } from 'hono';
import { describe, expect } from 'vitest';
import { demoDailyChallenge } from '../../challenges/fixtures/demo-fixture';
import { registerErrorHandlers } from '../middleware/errors';
import { createChallengeRoutes } from './challenge';

const test = createDevvitTest();

describe('GET /api/challenge/today (BE-10.1)', () => {
  test('returns curated daily challenge, weeklyUniverseId, and live colony summary', async () => {
    const app = new Hono();
    registerErrorHandlers(app);
    app.route(
      '/api/challenge',
      createChallengeRoutes({
        client: redis,
        clock: () => new Date('2026-12-05T14:00:00.000Z'),
      })
    );

    const res = await app.request('/api/challenge/today');
    expect(res.status).toBe(200);
    const body: unknown = await res.json();
    expect(body).toEqual({
      challenge: demoDailyChallenge,
      weeklyUniverseId: 'universe-2026-11-30-demo-01',
      colonySummary: {
        weekId: '2026-11-30',
        weeklyUniverseId: 'universe-2026-11-30-demo-01',
        selectedEdgeIds: [],
        communityBudget: 9,
        version: 1,
        vulnerability: 2,
        seededState: false,
      },
    });
  });
});
