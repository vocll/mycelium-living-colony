// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ContributionResponse, WeeklyColony, WeeklyUniverse } from '../../shared/types';
import { GameProvider } from '../hooks/GameProvider';
import { initialGameStore } from '../hooks/useGameStore';
import { CommunityColony } from './CommunityColony';
import { ContributionForm } from './ContributionForm';
import { FailureSimulation } from './FailureSimulation';
import { Leaderboard } from './Leaderboard';
import { ModeratorStatus } from './ModeratorStatus';
import { ResilienceReport } from './ResilienceReport';
import { ResultPanel } from './ResultPanel';

const universe: WeeklyUniverse = {
  id: 'universe-2026-11-30-01',
  weekId: '2026-11-30',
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
    { id: 'e-b-t1', from: 'B', to: 'T1', cost: 1 },
  ],
  candidateEdges: [
    { id: 'e-a-t1', from: 'A', to: 'T1', cost: 1, eligibleForCommunity: true },
    { id: 'e-non-elig', from: 'A', to: 'B', cost: 1, eligibleForCommunity: false },
  ],
  criticalTargets: ['T1'],
  communityBudget: 4,
};

const colony: WeeklyColony = {
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-01',
  selectedEdgeIds: [],
  communityBudget: 4,
  version: 1,
};

afterEach(() => {
  cleanup();
});

describe('Colony, ContributionForm, Leaderboard & StressReport (FE-07 to FE-14)', () => {
  it('validates ContributionForm only on submit and lists only eligible edges', () => {
    const onSubmit = vi.fn();
    render(
      <ContributionForm
        eligibleEdges={universe.candidateEdges.filter((e) => e.eligibleForCommunity)}
        nodes={universe.nodes}
        supportCounts={{ 'e-a-t1': 3 }}
        hasVerifiedSolve={true}
        hasContributedThisWeek={false}
        contributing={false}
        contributionError={null}
        pendingRetryEdgeId={null}
        onSubmitContribution={onSubmit}
      />
    );

    // No premature validation error before user submits
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/e-non-elig/)).toBeNull();

    // Submit empty -> validation alert shown
    fireEvent.click(screen.getByRole('button', { name: 'Contribute Weekly Vote' }));
    expect(screen.getByRole('alert').textContent).toContain(
      'Select one eligible reinforcement link'
    );
    expect(onSubmit).not.toHaveBeenCalled();

    // Select eligible radio -> clears alert and submits cleanly
    fireEvent.click(screen.getByRole('radio'));
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Contribute Weekly Vote' }));
    expect(onSubmit).toHaveBeenCalledWith('e-a-t1');
  });

  it('displays failure vs success states, leaderboard, colony outcome, and versioned stress report', () => {
    const onRefresh = vi.fn();
    const outcome: ContributionResponse = {
      accepted: true,
      edgeId: 'e-a-t1',
      contributionCount: 4,
      selectedGraphChanged: true,
      vulnerabilityBefore: 1,
      vulnerabilityAfter: 0,
      colonyVersion: 2,
      status: 'completed',
    };

    render(
      <GameProvider initialStore={initialGameStore}>
        <FailureSimulation
          challenge={{
            id: 'daily-2026-12-05',
            date: '2026-12-05',
            weekId: '2026-11-30',
            weeklyUniverseId: universe.id,
            sourceNode: 'S',
            nodes: universe.nodes,
            seedEdges: universe.seedEdges,
            candidateEdges: universe.candidateEdges,
            criticalTargets: ['T1'],
            individualBudget: 3,
            communityBudget: 4,
            parCost: 2,
          }}
          validationResult={{
            valid: false,
            reason: 'single-edge-failure',
            totalCost: 2,
            failedEdgeId: 'e-b-t1',
            disconnectedTarget: 'T1',
          }}
          testing={false}
          delayedLoading={false}
          onTestNetwork={vi.fn()}
        />
        <ResultPanel
          challenge={{
            id: 'daily-2026-12-05',
            date: '2026-12-05',
            weekId: '2026-11-30',
            weeklyUniverseId: universe.id,
            sourceNode: 'S',
            nodes: universe.nodes,
            seedEdges: universe.seedEdges,
            candidateEdges: universe.candidateEdges,
            criticalTargets: ['T1'],
            individualBudget: 3,
            communityBudget: 4,
            parCost: 2,
          }}
          validationResult={{ valid: true, totalCost: 2, selectedEdgeIds: ['e-a-t1'] }}
          savedResult={{
            challengeId: 'daily-2026-12-05',
            selectedEdgeIds: ['e-a-t1'],
            totalCost: 2,
            valid: true,
            submittedAt: 1796472000000,
          }}
          savedRank={1}
          bestCost={2}
          submitting={false}
          authNotice={null}
          lastSavedMessage={null}
          onSubmitSolution={vi.fn()}
        />
        <Leaderboard
          entries={[
            {
              rank: 1,
              playerLabel: 'You',
              totalCost: 2,
              edgeCount: 4,
              submittedAt: 1796472000000,
              isCurrentUser: true,
            },
          ]}
          bestCost={2}
          currentUserRank={1}
        />
        <CommunityColony
          colony={{ ...colony, version: 2, selectedEdgeIds: ['e-a-t1'] }}
          universe={universe}
          vulnerability={0}
          supportCounts={{ 'e-a-t1': 4 }}
          seededState={true}
          hasVerifiedSolve={true}
          hasContributedThisWeek={true}
          contributing={false}
          refreshing={false}
          outcomeSummary={{
            kind: 'vulnerability-improved',
            headline: `Colony vulnerability reduced (V: ${outcome.vulnerabilityBefore} -> ${outcome.vulnerabilityAfter})`,
            detail: 'Proposal strengthened resilience.',
          }}
          contributionError={null}
          pendingRetryEdgeId={null}
          onRefresh={onRefresh}
          onContribute={vi.fn()}
        />
        <ResilienceReport
          report={{
            weekId: '2026-11-30',
            colonyVersion: 1,
            vulnerability: 1,
            tests: [{ removedEdgeId: 'e-b-t1', disconnectedTargets: ['T1'] }],
          }}
          colony={{ ...colony, version: 2 }}
          universe={universe}
          onRefresh={onRefresh}
        />
        <ModeratorStatus
          weekId="2026-11-30"
          colony={{ ...colony, version: 2 }}
          seededState={true}
          supportCounts={{ 'e-a-t1': 4 }}
          stressReport={{
            weekId: '2026-11-30',
            colonyVersion: 2,
            vulnerability: 0,
            tests: [],
          }}
        />
      </GameProvider>
    );

    expect(screen.getByText(/Cut Vulnerability Found/i)).toBeTruthy();
    expect(screen.getByText(/Step 1 \(Cut simulated\):/i)).toBeTruthy();
    expect(screen.getByText('Saved Cost')).toBeTruthy();
    expect(screen.getByText('Matches daily par (2)')).toBeTruthy();
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.getAllByText('Seeded test starting state').length).toBeGreaterThanOrEqual(
      1
    );
    expect(screen.getByText(/Colony vulnerability reduced/i)).toBeTruthy();
    expect(screen.getByText(/Protected targets: 0/i)).toBeTruthy();
    expect(screen.getByText(/Stale v1 \(Live v2\)/i)).toBeTruthy();
    expect(screen.getByText('Colony Diagnostics (Read-Only)')).toBeTruthy();
    expect(screen.getByText('Report Synced')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sync Latest Version' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    return waitFor(() => expect(true).toBe(true));
  });
});
