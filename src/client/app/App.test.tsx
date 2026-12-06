// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
import { App } from './App';

vi.mock('@devvit/web/client', () => ({
  requestExpandedMode: vi.fn().mockResolvedValue(undefined),
  showToast: vi.fn(),
}));

const appChallenge: NetworkChallenge = {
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
    { id: 'e-expensive', from: 'A', to: 'B', cost: 3, eligibleForCommunity: false },
  ],
  criticalTargets: ['T1'],
  individualBudget: 3,
  communityBudget: 4,
  parCost: 2,
};

const appUniverse: WeeklyUniverse = {
  id: 'universe-2026-11-30-01',
  weekId: '2026-11-30',
  sourceNode: 'S',
  nodes: appChallenge.nodes,
  seedEdges: [
    ...appChallenge.seedEdges,
    { id: 'e-b-t1', from: 'B', to: 'T1', cost: 1 },
  ],
  candidateEdges: [
    { id: 'e-a-t1', from: 'A', to: 'T1', cost: 1, eligibleForCommunity: true },
  ],
  criticalTargets: ['T1'],
  communityBudget: 4,
};

const jsonRes = (body: unknown, status = 200): Response => {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('MYCELIUM end-to-end client workflows (FE-15.1 to FE-15.6)', () => {
  it('supports compact inline view, drag-to-connect, failure->recovery->valid, and logged-out 401 draft retention', async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === '/api/challenge/today') {
          const body: ChallengeApiResponse = {
            challenge: appChallenge,
            weeklyUniverseId: appUniverse.id,
            colonySummary: {
              weekId: appUniverse.weekId,
              weeklyUniverseId: appUniverse.id,
              selectedEdgeIds: [],
              communityBudget: 4,
              version: 1,
              vulnerability: 1,
              seededState: false,
            },
          };
          return jsonRes(body);
        }
        if (url.startsWith('/api/game/result')) {
          return jsonRes(
            { error: { code: 'AUTH_REQUIRED', message: 'Sign in' } },
            401
          );
        }
        if (url === '/api/game/validate') {
          const parsed = JSON.parse(String(init?.body ?? '{}'));
          const edges: string[] = Array.isArray(parsed.selectedEdgeIds)
            ? parsed.selectedEdgeIds
            : [];
          const hasBoth = edges.includes('e-a-t1') && edges.includes('e-b-t1');
          const res: ValidateNetworkResponse = hasBoth
            ? {
                result: {
                  valid: true,
                  totalCost: 2,
                  selectedEdgeIds: ['e-a-t1', 'e-b-t1'],
                },
              }
            : {
                result: {
                  valid: false,
                  reason: 'single-edge-failure',
                  totalCost: edges.length,
                  failedEdgeId: edges[0] ?? 'base-s-a',
                  disconnectedTarget: 'T1',
                },
              };
          return jsonRes(res);
        }
        if (url === '/api/game/submit') {
          return jsonRes(
            {
              error: {
                code: 'AUTH_REQUIRED',
                message: 'Sign in to Reddit to save scores.',
              },
            },
            401
          );
        }
        return jsonRes({}, 404);
      }
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<App view="inline" />);
    await waitFor(() =>
      expect(screen.getByText('Daily Network Challenge')).toBeTruthy()
    );

    // Inline view omits expanded community/leaderboard panels cleanly and keeps tutorial collapsed until requested
    expect(screen.queryByText('Daily Leaderboard')).toBeNull();
    expect(screen.queryByText('How MYCELIUM Works')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /How it works/i }));
    expect(screen.getByText('How MYCELIUM Works')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close tutorial' }));
    expect(screen.queryByText('How MYCELIUM Works')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Full Guide' }));

    // Theme toggle switches color-scheme meta cleanly between dark and light
    const themeToggle = screen.getByRole('button', {
      name: /Switch to (light|dark) theme/i,
    });
    fireEvent.click(themeToggle);
    expect(
      document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')
    ).toBe('light');
    fireEvent.click(
      screen.getByRole('button', { name: /Switch to dark theme/i })
    );
    expect(
      document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')
    ).toBe('light dark');

    // Drag-to-connect B (700, 248) -> T1 (500, 440) inside SVG with mocked rect
    const svg = screen.getByRole('img');
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 560,
      right: 1000,
      bottom: 560,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const southRelay = screen.getByRole('button', { name: /South Relay/i });
    const clinic = screen.getByRole('button', { name: /Clinic/i });

    fireEvent.pointerDown(southRelay, { clientX: 700, clientY: 248 });
    fireEvent.pointerMove(svg, { clientX: 500, clientY: 440 });
    fireEvent.pointerUp(clinic, { clientX: 500, clientY: 440 });
    expect(screen.getByText('Budget Used: 1 / 3')).toBeTruthy();

    // Test fragile single-path network -> fails on e-b-t1 / T1
    fireEvent.click(screen.getByRole('button', { name: 'Test the Network' }));
    await waitFor(() =>
      expect(screen.getByText(/Cut Vulnerability Found/i)).toBeTruthy()
    );

    // Tap A -> T1 to repair network
    const northRelay = screen.getByRole('button', { name: /North Relay/i });
    fireEvent.click(northRelay);
    fireEvent.click(clinic);
    expect(screen.getByText('Budget Used: 2 / 3')).toBeTruthy();

    // Over-budget candidate e-expensive (cost 3, would make 5 > 3) is blocked locally
    fireEvent.click(northRelay);
    fireEvent.click(southRelay);
    expect(screen.getByRole('alert').textContent).toContain('exceeds your budget');
    expect(screen.getByText('Budget Used: 2 / 3')).toBeTruthy();

    // Re-test repaired network -> passes!
    fireEvent.click(screen.getByRole('button', { name: 'Test the Network' }));
    await waitFor(() => {
      const verifiedText = screen.getByText(/Resilient Network Verified/i);
      expect(verifiedText.closest('.mycelium-win-badge')).toBeTruthy();
      expect(verifiedText.closest('.mycelium-win-banner')).toBeTruthy();
    });
    expect(svg.getAttribute('data-verified')).toBe('true');

    // Logged-out submit shows non-blocking 401 notice while preserving draft
    fireEvent.click(screen.getByRole('button', { name: 'Submit Verified Solution' }));
    await waitFor(() =>
      expect(
        screen.getByText(/Sign in to Reddit to save your verified daily score/i)
      ).toBeTruthy()
    );
    expect(screen.getByText('Budget Used: 2 / 3')).toBeTruthy();
  });

  it('supports expanded load/reload restoration, verified save, leaderboard sync, contribution retry & stress report sync', async () => {
    let contribAttempts = 0;
    let firstSeenRequestId: string | null = null;
    let savedOnServer = false;
    let colonyContributed = false;

    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === '/api/challenge/today') {
          const body: ChallengeApiResponse = {
            challenge: appChallenge,
            weeklyUniverseId: appUniverse.id,
            colonySummary: {
              weekId: appUniverse.weekId,
              weeklyUniverseId: appUniverse.id,
              selectedEdgeIds: [],
              communityBudget: 4,
              version: 1,
              vulnerability: 1,
              seededState: false,
            },
          };
          return jsonRes(body);
        }
        if (url.startsWith('/api/game/result')) {
          const res: SavedResultResponse = savedOnServer
            ? {
                result: {
                  challengeId: appChallenge.id,
                  selectedEdgeIds: ['e-a-t1', 'e-b-t1'],
                  totalCost: 2,
                  valid: true,
                  submittedAt: 1796472000000,
                },
                rank: 1,
              }
            : { result: null, rank: null };
          return jsonRes(res);
        }
        if (url === '/api/game/validate') {
          const res: ValidateNetworkResponse = {
            result: {
              valid: true,
              totalCost: 2,
              selectedEdgeIds: ['e-a-t1', 'e-b-t1'],
            },
          };
          return jsonRes(res);
        }
        if (url === '/api/game/submit') {
          savedOnServer = true;
          const res: SubmitSolutionResponse = {
            result: {
              challengeId: appChallenge.id,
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
          return jsonRes(res);
        }
        if (url.startsWith('/api/leaderboard')) {
          const res: LeaderboardResponse = {
            challengeId: appChallenge.id,
            date: appChallenge.date,
            entries: savedOnServer
              ? [
                  {
                    rank: 1,
                    playerLabel: 'You',
                    totalCost: 2,
                    edgeCount: 4,
                    submittedAt: 1796472000000,
                    isCurrentUser: true,
                  },
                ]
              : [],
            bestCost: savedOnServer ? 2 : null,
            currentUserRank: savedOnServer ? 1 : null,
          };
          return jsonRes(res);
        }
        if (url === '/api/community/colony') {
          const res: ColonyResponse = {
            colony: {
              weekId: appUniverse.weekId,
              weeklyUniverseId: appUniverse.id,
              selectedEdgeIds: colonyContributed ? ['e-a-t1'] : [],
              communityBudget: 4,
              version: colonyContributed ? 2 : 1,
            },
            universe: appUniverse,
            vulnerability: colonyContributed ? 0 : 1,
            supportCounts: colonyContributed ? { 'e-a-t1': 1 } : {},
            seededState: false,
            hasContributedThisWeek: colonyContributed,
          };
          return jsonRes(res);
        }
        if (url === '/api/community/contribute') {
          contribAttempts++;
          const body = JSON.parse(String(init?.body ?? '{}'));
          if (firstSeenRequestId === null) {
            firstSeenRequestId = String(body.requestId);
          } else {
            // Same requestId MUST be reused on retry
            expect(body.requestId).toBe(firstSeenRequestId);
          }
          if (contribAttempts === 1) {
            return jsonRes(
              { error: { code: 'SERVICE_BUSY', message: 'Concurrent update' } },
              503
            );
          }
          colonyContributed = true;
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
          return jsonRes(res);
        }
        if (url === '/api/community/stress-test') {
          const res: StressTestResponse = {
            weekId: appUniverse.weekId,
            colonyVersion: colonyContributed ? 2 : 1,
            vulnerability: colonyContributed ? 0 : 1,
            tests: colonyContributed
              ? []
              : [{ removedEdgeId: 'e-b-t1', disconnectedTargets: ['T1'] }],
          };
          return jsonRes(res);
        }
        return jsonRes({}, 404);
      }
    );
    vi.stubGlobal('fetch', fetchMock);

    const view = render(<App view="expanded" />);
    await waitFor(() =>
      expect(screen.getByText('Weekly Subreddit Colony (2026-11-30)')).toBeTruthy()
    );

    // Connect valid network & submit
    const northRelay = screen.getByRole('button', { name: /North Relay/i });
    const southRelay = screen.getByRole('button', { name: /South Relay/i });
    const clinic = screen.getByRole('button', { name: /Clinic/i });
    fireEvent.click(northRelay);
    fireEvent.click(clinic);
    fireEvent.click(southRelay);
    fireEvent.click(clinic);

    fireEvent.click(screen.getByRole('button', { name: 'Test the Network' }));
    await waitFor(() =>
      expect(screen.getByText(/Resilient Network Verified/i)).toBeTruthy()
    );

    fireEvent.click(screen.getByRole('button', { name: 'Submit Verified Solution' }));
    await waitFor(() => expect(screen.getByText('You')).toBeTruthy());

    // First contribution hits 503 -> Retry reuses exact same UUID and heals colony to V=0
    fireEvent.click(screen.getByRole('radio'));
    fireEvent.click(screen.getByRole('button', { name: 'Contribute Weekly Vote' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Retry Proposal/i })).toBeTruthy()
    );
    fireEvent.click(screen.getByRole('button', { name: /Retry Proposal/i }));
    await waitFor(() =>
      expect(screen.getByText('Zero single-edge cut vulnerabilities')).toBeTruthy()
    );
    expect(screen.getByText('Report v2')).toBeTruthy();

    // Reload mounts saved solution cleanly
    view.unmount();
    render(<App view="expanded" />);
    await waitFor(() => expect(screen.getByText('Saved Best: 2 (#1)')).toBeTruthy());
    expect(screen.getByText('Budget Used: 2 / 3')).toBeTruthy();
  });

  it('supports keyboard shortcuts (u undo, r reset, t test, h guide) without hijacking input elements (DS-12.7)', async () => {
    let validateCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/challenge/today') {
        const body: ChallengeApiResponse = {
          challenge: appChallenge,
          weeklyUniverseId: appUniverse.id,
          colonySummary: {
            weekId: appUniverse.weekId,
            weeklyUniverseId: appUniverse.id,
            selectedEdgeIds: [],
            communityBudget: 4,
            version: 1,
            vulnerability: 1,
            seededState: false,
          },
        };
        return jsonRes(body);
      }
      if (url === '/api/game/validate') {
        validateCalls++;
        const res: ValidateNetworkResponse = {
          result: {
            valid: false,
            reason: 'single-edge-failure',
            totalCost: 1,
            failedEdgeId: 'e-a-t1',
            disconnectedTarget: 'T1',
          },
        };
        return jsonRes(res);
      }
      if (url.startsWith('/api/game/result')) {
        return jsonRes({ result: null, rank: null });
      }
      if (url.startsWith('/api/leaderboard')) {
        return jsonRes({
          challengeId: appChallenge.id,
          date: appChallenge.date,
          entries: [],
          bestCost: null,
          currentUserRank: null,
        });
      }
      if (url === '/api/community/colony') {
        return jsonRes({
          colony: {
            weekId: appUniverse.weekId,
            weeklyUniverseId: appUniverse.id,
            selectedEdgeIds: [],
            communityBudget: 4,
            version: 1,
          },
          universe: appUniverse,
          vulnerability: 1,
          supportCounts: {},
          seededState: false,
          hasContributedThisWeek: false,
        });
      }
      if (url === '/api/community/stress-test') {
        return jsonRes({
          weekId: appUniverse.weekId,
          colonyVersion: 1,
          vulnerability: 1,
          tests: [{ removedEdgeId: 'e-b-t1', disconnectedTargets: ['T1'] }],
        });
      }
      return jsonRes({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App view="expanded" />);
    await waitFor(() =>
      expect(screen.getByText('Daily Network Challenge')).toBeTruthy()
    );
    expect(screen.queryByText('How MYCELIUM Works')).toBeNull();

    // Connect one edge then press 'u' -> undo
    fireEvent.click(screen.getByRole('button', { name: /North Relay/i }));
    fireEvent.click(screen.getByRole('button', { name: /Clinic/i }));
    expect(screen.getByText('Budget Used: 1 / 3')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'u' });
    expect(screen.getByText('Budget Used: 0 / 3')).toBeTruthy();

    // Press 'h' -> opens animated tutorial dialog, press 'h' again -> closes it
    fireEvent.keyDown(window, { key: 'h' });
    expect(screen.getByText('How MYCELIUM Works')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'h' });
    expect(screen.queryByText('How MYCELIUM Works')).toBeNull();

    // Typing 't' inside a radio input MUST NOT trigger validation shortcut
    const radio = screen.getByRole('radio');
    fireEvent.keyDown(radio, { key: 't' });
    expect(validateCalls).toBe(0);

    // Pressing 't' outside inputs triggers server network test
    fireEvent.keyDown(window, { key: 't' });
    await waitFor(() => expect(validateCalls).toBe(1));
  });
});
