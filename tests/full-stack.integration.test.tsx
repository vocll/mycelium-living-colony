// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { afterEach, describe, expect, vi } from 'vitest';
import {
  DEMO_FRAGILE_SELECTION,
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
  demoWeeklyUniverse,
} from '../src/challenges/fixtures/demo-fixture';
import { App } from '../src/client/app/App';
import { createApp } from '../src/server/app';
import { enumerateFeasibleColonySubsets } from '../src/server/services/community-optimizer';
import { seedDemoColonyBaseline } from '../src/server/services/demo-seed-service';
import { isValidNetwork } from '../src/server/services/graph-validator';
import { redisKeys } from '../src/shared/constants';

vi.mock('@devvit/web/client', () => ({
  requestExpandedMode: vi.fn().mockResolvedValue(undefined),
  showToast: vi.fn(),
}));

const test = createDevvitTest();

describe('Stage 7 full-stack React + Hono + Devvit Redis integration (INT-01..INT-10 & TEST-01..TEST-11)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('executes TEST-01..TEST-11 and COR-01..COR-03 against real Hono backend and Devvit RedisMock', async () => {
    // Seed test baseline cleanly (no fake players or votes)
    const seeded = await seedDemoColonyBaseline(redis, {
      confirmedTestEnvironment: true,
    });
    expect(seeded.colonyVersion).toBe(1);
    expect(seeded.vulnerability).toBe(2);

    let activeUser: string | undefined = 't2_stage7_alice';
    let failNextValidate = false;

    const backendApp = createApp({
      client: redis,
      clock: () => new Date('2026-12-05T12:00:00.000Z'),
      readIdentity: () => activeUser,
      seededStateDefault: true,
      logSink: () => undefined,
    });

    vi.stubGlobal(
      'fetch',
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === '/api/game/validate' && failNextValidate) {
          failNextValidate = false;
          return new Response(
            JSON.stringify({
              error: {
                code: 'TRANSIENT_OUTAGE',
                message: 'Temporary network interruption.',
              },
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return backendApp.request(url, init);
      }
    );

    // TEST-01: Open expanded view on real seeded colony
    const view = render(<App view="expanded" />);
    await waitFor(() =>
      expect(screen.getByText('Daily Network Challenge')).toBeTruthy()
    );
    await waitFor(() =>
      expect(
        screen.getByText(`Weekly Subreddit Colony (${demoWeeklyUniverse.weekId})`)
      ).toBeTruthy()
    );
    expect(screen.getByText('Budget Used: 0 / 10')).toBeTruthy();
    expect(
      screen.getAllByText('Seeded test starting state').length
    ).toBeGreaterThanOrEqual(1);

    // Build fragile solution (9 edges: A/B for T1..T4 + B-T5 = cost 9)
    for (const edgeId of DEMO_FRAGILE_SELECTION) {
      const edge = demoDailyChallenge.candidateEdges.find((e) => e.id === edgeId);
      if (!edge) continue;
      const fromBtn = screen.getByRole('button', {
        name: new RegExp(`\\(${edge.from}\\),`),
      });
      const toBtn = screen.getByRole('button', {
        name: new RegExp(`\\(${edge.to}\\),`),
      });
      fireEvent.click(fromBtn);
      fireEvent.click(toBtn);
    }
    expect(screen.getByText('Budget Used: 9 / 10')).toBeTruthy();

    // TEST-10: Network failure preserves selections cleanly and recovers on retry
    failNextValidate = true;
    fireEvent.click(screen.getByRole('button', { name: 'Test the Network' }));
    await waitFor(() =>
      expect(screen.getByText(/Temporary network interruption/i)).toBeTruthy()
    );
    expect(screen.getByText('Budget Used: 9 / 10')).toBeTruthy();

    // TEST-02: Retry validation -> server reports e-b-t5 / T5 (Shelter) cut failure
    fireEvent.click(screen.getByRole('button', { name: 'Test the Network' }));
    await waitFor(() =>
      expect(screen.getByText(/Cut Vulnerability Found/i)).toBeTruthy()
    );
    expect(
      screen.getAllByText(
        /Connection e-b-t5 was removed\. Shelter can no longer be reached\./i
      ).length
    ).toBeGreaterThanOrEqual(1);

    // TEST-03: Repair by adding e-a-t5 (North Relay A -> Shelter T5) -> verified pass (cost 10)
    fireEvent.click(screen.getByRole('button', { name: /\(A\),/ }));
    fireEvent.click(screen.getByRole('button', { name: /\(T5\),/ }));
    expect(screen.getByText('Budget Used: 10 / 10')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Test the Network' }));
    await waitFor(() =>
      expect(screen.getByText(/Resilient Network Verified/i)).toBeTruthy()
    );

    // TEST-09: Logged-out submit shows non-blocking auth message without wiping draft
    activeUser = undefined;
    fireEvent.click(screen.getByRole('button', { name: 'Submit Verified Solution' }));
    await waitFor(() =>
      expect(
        screen.getByText(/Sign in to Reddit to save your verified daily score/i)
      ).toBeTruthy()
    );
    expect(screen.getByText('Budget Used: 10 / 10')).toBeTruthy();

    // TEST-04: Signed-in submit persists verified result & updates real Redis leaderboard
    activeUser = 't2_stage7_alice';
    fireEvent.click(screen.getByRole('button', { name: 'Submit Verified Solution' }));
    await waitFor(() => expect(screen.getByText('Saved Best: 10 (#1)')).toBeTruthy());
    await waitFor(() => expect(screen.getByText('You')).toBeTruthy());
    expect(screen.getByText('Matches daily par (10)')).toBeTruthy();

    // TEST-05: Unmount & reload restores saved solution cleanly via GET /api/game/result
    view.unmount();
    const reloadedView = render(<App view="expanded" />);
    await waitFor(() =>
      expect(screen.getByText('Saved Best: 10 (#1)')).toBeTruthy()
    );
    await waitFor(() =>
      expect(
        screen.getByRole('radio', { name: /North Relay ↔ Shelter/i })
      ).toBeTruthy()
    );
    expect(screen.getByText('Budget Used: 10 / 10')).toBeTruthy();

    // TEST-06, TEST-07 & TEST-08: Vote e-a-t5 -> optimiser changes v1->v2, picks ['e-a-t5'], drops V 2->1, syncs stress report
    const radioEA_T5 = screen.getByRole('radio', { name: /North Relay ↔ Shelter/i });
    fireEvent.click(radioEA_T5);
    fireEvent.click(screen.getByRole('button', { name: 'Contribute Weekly Vote' }));

    await waitFor(() =>
      expect(screen.getByText('Colony v2')).toBeTruthy()
    );
    await waitFor(() =>
      expect(screen.getByText('Report Synced')).toBeTruthy()
    );
    expect(screen.getByText('Vulnerability V = 1')).toBeTruthy();
    expect(screen.getByText('Report v2')).toBeTruthy();

    // Verify zero raw userId leaked into public endpoints/UI
    expect(document.body.textContent).not.toContain('t2_stage7_alice');

    // Confirm Redis keys reflect real optimistic transaction & support increment (COR-02)
    expect(
      await redis.hGet(redisKeys.edgeSupport(demoWeeklyUniverse.weekId), 'e-a-t5')
    ).toBe('1');
    const colonyHash = await redis.hGetAll(
      redisKeys.weeklyColony(demoWeeklyUniverse.weekId)
    );
    expect(colonyHash['version']).toBe('2');
    expect(colonyHash['selectedEdgeIds']).toBe('["e-a-t5"]');

    // TEST-11 & COR-02: Same-UUID replay returns exact cached outcome; second vote gets 409; concurrent users advance support without loss
    const replayId = '11111111-1111-4111-8111-111111111111';

    activeUser = 't2_stage7_bob';
    const bobSubmit = await backendApp.request('/api/game/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: [...DEMO_VALID_SELECTION],
      }),
    });
    expect(bobSubmit.status).toBe(200);

    const bobIneligible = await backendApp.request('/api/community/contribute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ edgeId: 'e-b-t5', requestId: replayId }),
    });
    expect(bobIneligible.status).toBe(422);

    const bobContrib1 = await backendApp.request('/api/community/contribute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ edgeId: 'e-a-t4', requestId: replayId }),
    });
    expect(bobContrib1.status).toBe(200);
    const bobContribPayload1: unknown = await bobContrib1.json();

    const bobReplay = await backendApp.request('/api/community/contribute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ edgeId: 'e-a-t4', requestId: replayId }),
    });
    expect(bobReplay.status).toBe(200);
    expect(await bobReplay.json()).toEqual(bobContribPayload1);
    expect(
      await redis.hGet(redisKeys.edgeSupport(demoWeeklyUniverse.weekId), 'e-a-t4')
    ).toBe('1');

    const bobSecondVote = await backendApp.request('/api/community/contribute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        edgeId: 'e-a-t5',
        requestId: '22222222-2222-4222-8222-222222222222',
      }),
    });
    expect(bobSecondVote.status).toBe(409);

    const storedReqRaw = await redis.get(
      redisKeys.contributionRequest(demoWeeklyUniverse.weekId, replayId)
    );
    expect(storedReqRaw).toContain('"status":"completed"');

    // Concurrent multi-user contributions hitting shared Redis via two worker Hono instances
    const carolApp = createApp({
      client: redis,
      clock: () => new Date('2026-12-05T12:00:00.000Z'),
      readIdentity: () => 't2_stage7_carol',
      seededStateDefault: true,
      logSink: () => undefined,
    });
    const daveApp = createApp({
      client: redis,
      clock: () => new Date('2026-12-05T12:00:00.000Z'),
      readIdentity: () => 't2_stage7_dave',
      seededStateDefault: true,
      logSink: () => undefined,
    });
    const [carolSubmit, daveSubmit] = await Promise.all([
      carolApp.request('/api/game/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: demoDailyChallenge.id,
          selectedEdgeIds: [...DEMO_VALID_SELECTION],
        }),
      }),
      daveApp.request('/api/game/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: demoDailyChallenge.id,
          selectedEdgeIds: [...DEMO_VALID_SELECTION],
        }),
      }),
    ]);
    expect(carolSubmit.status).toBe(200);
    expect(daveSubmit.status).toBe(200);

    const [carolContrib, daveContrib] = await Promise.all([
      carolApp.request('/api/community/contribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          edgeId: 'e-a-t5',
          requestId: '33333333-3333-4333-8333-333333333333',
        }),
      }),
      daveApp.request('/api/community/contribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          edgeId: 'e-a-t5',
          requestId: '44444444-4444-4444-8444-444444444444',
        }),
      }),
    ]);
    expect(carolContrib.status).toBe(200);
    expect(daveContrib.status).toBe(200);
    expect(
      await redis.hGet(redisKeys.edgeSupport(demoWeeklyUniverse.weekId), 'e-a-t5')
    ).toBe('3');
    expect(
      await redis.hGet(redisKeys.edgeSupport(demoWeeklyUniverse.weekId), 'e-a-t4')
    ).toBe('1');

    // COR-01 & COR-03 invariants: disconnected baseline graph rejected in validator & colony subsets
    const disconnectedDaily = isValidNetwork(demoDailyChallenge, ['e-a-t1']);
    expect(disconnectedDaily.valid).toBe(false);
    expect(disconnectedDaily.reason).toBe('invalid-graph');

    const disconnectedColony = enumerateFeasibleColonySubsets(
      {
        ...demoWeeklyUniverse,
        seedEdges: demoWeeklyUniverse.seedEdges.filter((e) => e.to !== 'T5'),
      },
      {}
    );
    // Only subsets connecting T5 (such as ['e-a-t5'] or ['e-b-t5']) are feasible; empty [] is excluded
    expect(disconnectedColony.some((subset) => subset.selectedEdgeIds.length === 0)).toBe(
      false
    );

    reloadedView.unmount();
  });
});
