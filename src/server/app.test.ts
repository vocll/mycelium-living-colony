import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect } from 'vitest';
import {
  DEMO_FRAGILE_SELECTION,
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
  demoWeeklyUniverse,
} from '../challenges/fixtures/demo-fixture';
import { MAX_REQUEST_BODY_BYTES, redisKeys } from '../shared/constants';
import { createApp } from './app';

const test = createDevvitTest();

describe('MYCELIUM backend end-to-end integration (BE-14)', () => {
  test('full daily solve, best-score persistence, leaderboard, colony contribution, and stress-report lifecycle', async () => {
    const userStorage = new AsyncLocalStorage<string | undefined>();
    const logs: Array<{ method: string; path: string; status: number }> = [];
    let nowMs = Date.parse('2026-12-05T12:00:00.000Z');

    const app = createApp({
      client: redis,
      clock: () => new Date(nowMs),
      readIdentity: () => userStorage.getStore(),
      logSink: (entry) =>
        logs.push({
          method: entry.method,
          path: entry.path,
          status: entry.status,
        }),
    });

    const healthRes = await app.request('/api/health');
    expect(healthRes.status).toBe(200);
    expect(await healthRes.json()).toEqual({ ok: true, service: 'mycelium' });

    // Unknown API routes return uniform JSON 404
    const notFoundRes = await app.request('/api/does-not-exist');
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route not found.' },
    });

    // Oversized body triggers 413 PAYLOAD_TOO_LARGE
    const largeRes = await app.request('/api/game/validate', {
      method: 'POST',
      body: 'x'.repeat(MAX_REQUEST_BODY_BYTES + 128),
    });
    expect(largeRes.status).toBe(413);

    // Client-forged score/userId is rejected with 400
    const forgedRes = await userStorage.run('t2_alice', () =>
      app.request('/api/game/submit', {
        method: 'POST',
        body: JSON.stringify({
          challengeId: demoDailyChallenge.id,
          selectedEdgeIds: DEMO_VALID_SELECTION,
          totalCost: 1,
        }),
      })
    );
    expect(forgedRes.status).toBe(400);

    // Daily challenge fetch + logged-out validate
    const todayRes = await app.request('/api/challenge/today');
    expect(todayRes.status).toBe(200);
    const todayJson = await todayRes.json();
    expect(todayJson.challenge.id).toBe(demoDailyChallenge.id);
    expect(todayJson.colonySummary.version).toBe(1);
    expect(todayJson.colonySummary.vulnerability).toBe(2);

    const fragileValidate = await app.request('/api/game/validate', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_FRAGILE_SELECTION,
      }),
    });
    expect((await fragileValidate.json()).result.valid).toBe(false);

    // Alice solves & submits
    const aliceSubmit = await userStorage.run('t2_alice', () =>
      app.request('/api/game/submit', {
        method: 'POST',
        body: JSON.stringify({
          challengeId: demoDailyChallenge.id,
          selectedEdgeIds: DEMO_VALID_SELECTION,
        }),
      })
    );
    expect(aliceSubmit.status).toBe(200);
    expect((await aliceSubmit.json()).rank).toBe(1);

    // Bob submits later with same cost -> ranks #2
    nowMs += 2000;
    const bobSubmit = await userStorage.run('t2_bob', () =>
      app.request('/api/game/submit', {
        method: 'POST',
        body: JSON.stringify({
          challengeId: demoDailyChallenge.id,
          selectedEdgeIds: DEMO_VALID_SELECTION,
        }),
      })
    );
    expect(bobSubmit.status).toBe(200);
    expect((await bobSubmit.json()).rank).toBe(2);

    // Both contribute: Alice backs e-a-t5 (1), Bob backs e-a-t4 (1);
    // within demo communityBudget (9 = 8 seed + 1 candidate), lexical tie-break picks e-a-t4
    // reducing vulnerability from 2 down to 1.
    const aliceContrib = await userStorage.run('t2_alice', () =>
      app.request('/api/community/contribute', {
        method: 'POST',
        body: JSON.stringify({
          edgeId: 'e-a-t5',
          requestId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        }),
      })
    );
    expect(aliceContrib.status).toBe(200);

    const bobContrib = await userStorage.run('t2_bob', () =>
      app.request('/api/community/contribute', {
        method: 'POST',
        body: JSON.stringify({
          edgeId: 'e-a-t4',
          requestId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        }),
      })
    );
    expect(bobContrib.status).toBe(200);

    const colonyRes = await app.request('/api/community/colony');
    const colonyJson = await colonyRes.json();
    expect(colonyJson.vulnerability).toBe(1);
    expect(colonyJson.colony.selectedEdgeIds).toEqual(['e-a-t4']);

    const stressRes = await app.request('/api/community/stress-test');
    const stressJson = await stressRes.json();
    expect(stressJson.colonyVersion).toBe(colonyJson.colony.version);
    expect(stressJson.vulnerability).toBe(1);
    expect(stressJson.tests).toHaveLength(1);

    // Request logger captured requests without leaking userIds
    expect(logs.length).toBeGreaterThan(5);
    expect(JSON.stringify(logs)).not.toContain('t2_alice');
    expect(JSON.stringify(logs)).not.toContain('t2_bob');
  });

  test('BE-14.11 handles 12 distinct concurrent users contributing in Promise.all cleanly', async () => {
    const userStorage = new AsyncLocalStorage<string | undefined>();
    const clock = () => new Date('2026-12-05T12:00:00.000Z');
    const app = createApp({
      client: redis,
      clock,
      readIdentity: () => userStorage.getStore(),
      logSink: () => undefined,
    });

    const userIds = Array.from({ length: 12 }, (_, idx) => `t2_concurrent_${idx}`);

    // Pre-verify daily solution for all 12 users
    await Promise.all(
      userIds.map((userId) =>
        userStorage.run(userId, async () => {
          const res = await app.request('/api/game/submit', {
            method: 'POST',
            body: JSON.stringify({
              challengeId: demoDailyChallenge.id,
              selectedEdgeIds: DEMO_VALID_SELECTION,
            }),
          });
          expect(res.status).toBe(200);
        })
      )
    );

    // Fire 12 concurrent contributions: 7 support e-a-t5, 5 support e-a-t4
    const responses = await Promise.all(
      userIds.map((userId, idx) =>
        userStorage.run(userId, async () => {
          const hexIdx = idx.toString(16).padStart(2, '0');
          const res = await app.request('/api/community/contribute', {
            method: 'POST',
            body: JSON.stringify({
              edgeId: idx < 7 ? 'e-a-t5' : 'e-a-t4',
              requestId: `000000${hexIdx}-0000-4000-8000-0000000000${hexIdx}`,
            }),
          });
          return res.status;
        })
      )
    );

    expect(responses.every((status) => status === 200)).toBe(true);

    // Every edge support increment and user lock persisted accurately
    const t5Support = await redis.hGet(
      redisKeys.edgeSupport(demoWeeklyUniverse.weekId),
      'e-a-t5'
    );
    const t4Support = await redis.hGet(
      redisKeys.edgeSupport(demoWeeklyUniverse.weekId),
      'e-a-t4'
    );
    expect(Number(t5Support)).toBe(7);
    expect(Number(t4Support)).toBe(5);

    const colonyRes = await app.request('/api/community/colony');
    const colonyJson = await colonyRes.json();
    expect(colonyJson.vulnerability).toBe(1);
    expect(colonyJson.colony.selectedEdgeIds).toEqual(['e-a-t5']);

    const stressRes = await app.request('/api/community/stress-test');
    const stressJson = await stressRes.json();
    expect(stressJson.colonyVersion).toBe(colonyJson.colony.version);
    expect(stressJson.vulnerability).toBe(1);
    expect(stressJson.tests).toHaveLength(1);
  });

  test('verifies Stage 8 release manifest, Redis permission, and single-installation isolation (DEP-01..DEP-04)', async () => {
    const manifestRaw = readFileSync(
      resolve(process.cwd(), 'devvit.json'),
      'utf8'
    );
    const manifest: unknown = JSON.parse(manifestRaw);
    expect(manifest).toMatchObject({
      name: 'mycelium-living-clny',
      permissions: { redis: true },
      post: {
        dir: 'dist/client',
        entrypoints: {
          default: { inline: true, entry: 'splash.html' },
          game: { entry: 'game.html' },
        },
      },
      server: {
        dir: 'dist/server',
        entry: 'index.cjs',
      },
      triggers: {
        onAppInstall: '/internal/triggers/on-app-install',
      },
    });
    expect(manifestRaw).not.toContain('exampleForm');
    expect(manifestRaw).not.toContain('example-form');
    expect(manifestRaw).not.toContain('snoo');

    // Confirm Redis keyspace stays strictly scoped under mycelium:v2 without subreddit parameter leaks
    expect(redisKeys.dailyChallenge('2026-12-05')).toBe(
      'mycelium:v2:daily:2026-12-05:challenge'
    );
    expect(redisKeys.weeklyColony('2026-11-30')).toBe(
      'mycelium:v2:weekly:2026-11-30:colony'
    );

    const app = createApp({ client: redis, logSink: () => undefined });
    const removedStarterRoute = await app.request('/internal/form/example-submit', {
      method: 'POST',
    });
    expect(removedStarterRoute.status).toBe(404);
  });
});
