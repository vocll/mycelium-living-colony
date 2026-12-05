// @vitest-environment jsdom
import { afterEach, describe, expect, vi } from 'vitest';
import { it } from 'vitest';
import type {
  ChallengeApiResponse,
  ColonyResponse,
  LeaderboardResponse,
  SavedResultResponse,
  SubmitSolutionResponse,
  ValidateNetworkResponse,
} from '../../shared/api';
import type {
  ContributionResponse,
  NetworkChallenge,
  StressTestResponse,
  WeeklyUniverse,
} from '../../shared/types';
import {
  ApiError,
  apiRequest,
  contributeReinforcement,
  fetchColony,
  fetchHealth,
  fetchLeaderboard,
  fetchSavedResult,
  fetchStressReport,
  fetchTodayChallenge,
  submitSolution,
  validateNetwork,
} from './api';

const sampleChallenge: NetworkChallenge = {
  id: 'daily-2026-12-05',
  date: '2026-12-05',
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-01',
  sourceNode: 'S',
  nodes: [
    { id: 'S', label: 'Colony Hub', kind: 'source' },
    { id: 'A', label: 'North Relay', kind: 'relay' },
    { id: 'B', label: 'South Relay', kind: 'relay' },
    { id: 'T1', label: 'Clinic', kind: 'target' },
  ],
  seedEdges: [
    { id: 'base-s-a', from: 'S', to: 'A', cost: 0 },
    { id: 'base-s-b', from: 'S', to: 'B', cost: 0 },
  ],
  candidateEdges: [
    { id: 'e-a-t1', from: 'A', to: 'T1', cost: 1, eligibleForCommunity: true },
    { id: 'e-b-t1', from: 'B', to: 'T1', cost: 1, eligibleForCommunity: true },
  ],
  criticalTargets: ['T1'],
  individualBudget: 3,
  communityBudget: 4,
  parCost: 2,
};

const sampleUniverse: WeeklyUniverse = {
  id: 'universe-2026-11-30-01',
  weekId: '2026-11-30',
  sourceNode: 'S',
  nodes: sampleChallenge.nodes,
  seedEdges: [
    ...sampleChallenge.seedEdges,
    { id: 'e-b-t1', from: 'B', to: 'T1', cost: 1 },
  ],
  candidateEdges: [
    { id: 'e-a-t1', from: 'A', to: 'T1', cost: 1, eligibleForCommunity: true },
  ],
  criticalTargets: ['T1'],
  communityBudget: 4,
};

const mockJsonResponse = (body: unknown, status = 200): Response => {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
};

describe('client API module (FE-02)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects non-/api/ URLs and maps server error envelopes into ApiError', async () => {
    await expect(
      apiRequest('https://evil.example.com/steal', (x) => x)
    ).rejects.toThrow('Only relative Devvit API routes are allowed');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockJsonResponse(
          { error: { code: 'AUTH_REQUIRED', message: 'Sign in to save.' } },
          401
        )
      )
    );

    await expect(
      submitSolution(sampleChallenge.id, ['e-a-t1', 'e-b-t1'])
    ).rejects.toEqual(
      expect.objectContaining({
        name: 'ApiError',
        status: 401,
        code: 'AUTH_REQUIRED',
        message: 'Sign in to save.',
      })
    );
  });

  it('calls and strictly validates all Stage 3 endpoints without type casts', async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === '/api/health') {
          return mockJsonResponse({ ok: true, service: 'mycelium' });
        }
        if (url === '/api/challenge/today') {
          const res: ChallengeApiResponse = {
            challenge: sampleChallenge,
            weeklyUniverseId: sampleUniverse.id,
            colonySummary: {
              weekId: sampleUniverse.weekId,
              weeklyUniverseId: sampleUniverse.id,
              selectedEdgeIds: [],
              communityBudget: 4,
              version: 1,
              vulnerability: 1,
              seededState: false,
            },
          };
          return mockJsonResponse(res);
        }
        if (url === '/api/game/validate') {
          const res: ValidateNetworkResponse = {
            result: { valid: true, totalCost: 2, selectedEdgeIds: ['e-a-t1', 'e-b-t1'] },
          };
          return mockJsonResponse(res);
        }
        if (url === '/api/game/submit') {
          const parsedBody =
            typeof init?.body === 'string' ? JSON.parse(init.body) : null;
          expect(parsedBody).toEqual({
            challengeId: sampleChallenge.id,
            selectedEdgeIds: ['e-a-t1', 'e-b-t1'],
          });
          const res: SubmitSolutionResponse = {
            result: {
              challengeId: sampleChallenge.id,
              selectedEdgeIds: ['e-a-t1', 'e-b-t1'],
              totalCost: 2,
              valid: true,
              submittedAt: 1796472000000,
            },
            rank: 1,
            edgeCount: 4,
            parCost: 2,
            bestCost: 2,
          };
          return mockJsonResponse(res);
        }
        if (url.startsWith('/api/game/result')) {
          const res: SavedResultResponse = {
            result: null,
            rank: null,
          };
          return mockJsonResponse(res);
        }
        if (url.startsWith('/api/leaderboard')) {
          const res: LeaderboardResponse = {
            challengeId: sampleChallenge.id,
            date: sampleChallenge.date,
            entries: [
              {
                rank: 1,
                playerLabel: 'You',
                totalCost: 2,
                edgeCount: 4,
                submittedAt: 1796472000000,
                isCurrentUser: true,
              },
            ],
            bestCost: 2,
            currentUserRank: 1,
          };
          return mockJsonResponse(res);
        }
        if (url === '/api/community/colony') {
          const res: ColonyResponse = {
            colony: {
              weekId: sampleUniverse.weekId,
              weeklyUniverseId: sampleUniverse.id,
              selectedEdgeIds: [],
              communityBudget: 4,
              version: 1,
            },
            universe: sampleUniverse,
            vulnerability: 1,
            supportCounts: {},
            seededState: false,
            hasContributedThisWeek: false,
          };
          return mockJsonResponse(res);
        }
        if (url === '/api/community/contribute') {
          const res: ContributionResponse = {
            accepted: true,
            edgeId: 'e-a-t1',
            contributionCount: 1,
            selectedGraphChanged: true,
            vulnerabilityBefore: 1,
            vulnerabilityAfter: 0,
            colonyVersion: 2,
            status: 'completed',
          };
          return mockJsonResponse(res);
        }
        if (url === '/api/community/stress-test') {
          const res: StressTestResponse = {
            weekId: sampleUniverse.weekId,
            colonyVersion: 2,
            vulnerability: 0,
            tests: [],
          };
          return mockJsonResponse(res);
        }
        return mockJsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
      }
    );

    vi.stubGlobal('fetch', fetchMock);

    expect((await fetchHealth()).ok).toBe(true);
    expect((await fetchTodayChallenge()).challenge.id).toBe(sampleChallenge.id);
    expect((await validateNetwork(sampleChallenge.id, ['e-a-t1'])).result.valid).toBe(true);
    expect((await submitSolution(sampleChallenge.id, ['e-a-t1', 'e-b-t1'])).rank).toBe(1);
    expect(await fetchSavedResult(sampleChallenge.id)).toEqual({
      result: null,
      rank: null,
    });
    expect((await fetchLeaderboard(10)).entries[0]?.playerLabel).toBe('You');
    expect((await fetchColony()).universe.id).toBe(sampleUniverse.id);
    expect(
      (
        await contributeReinforcement({
          edgeId: 'e-a-t1',
          requestId: '11111111-1111-4111-8111-111111111111',
        })
      ).colonyVersion
    ).toBe(2);
    expect((await fetchStressReport()).vulnerability).toBe(0);

    // Runtime schema rejection guard
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockJsonResponse({ invalid: true })));
    await expect(fetchHealth()).rejects.toThrow('Expected boolean field: ok');
    expect(new ApiError('err', 500, 'X').code).toBe('X');
  });
});
