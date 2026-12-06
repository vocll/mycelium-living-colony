import { describe, expect, it } from 'vitest';
import {
  CURATED_DAILY_CHALLENGES,
  getCuratedChallengeByDate,
} from '../../challenges/daily-challenges';
import {
  DEMO_FRAGILE_SELECTION,
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
} from '../../challenges/fixtures/demo-fixture';
import type { NetworkChallenge } from '../../shared/types';
import { isValidNetwork } from './graph-validator';
import { solveChallenge, verifyCuratedChallenge } from './reference-solver';

const multiSolutionBoard: NetworkChallenge = {
  id: 'solver-test-multi',
  date: '2026-12-05',
  weekId: '2026-11-30',
  weeklyUniverseId: 'u-test',
  sourceNode: 'S',
  nodes: [
    { id: 'S', label: 'Source', kind: 'source' },
    { id: 'A', label: 'Relay A', kind: 'relay' },
    { id: 'B', label: 'Relay B', kind: 'relay' },
    { id: 'T1', label: 'Target 1', kind: 'target' },
    { id: 'T2', label: 'Target 2', kind: 'target' },
  ],
  seedEdges: [
    { id: 's-a', from: 'S', to: 'A', cost: 0 },
    { id: 's-b', from: 'S', to: 'B', cost: 0 },
  ],
  candidateEdges: [
    { id: 'a-t1', from: 'A', to: 'T1', cost: 1 },
    { id: 'b-t1', from: 'B', to: 'T1', cost: 2 },
    { id: 'a-t2', from: 'A', to: 'T2', cost: 2 },
    { id: 'b-t2', from: 'B', to: 'T2', cost: 1 },
    { id: 't1-t2', from: 'T1', to: 'T2', cost: 1 },
  ],
  criticalTargets: ['T1', 'T2'],
  individualBudget: 5,
  communityBudget: 5,
  parCost: 3,
};

describe('reference-solver (BE-05.1)', () => {
  it('finds optimal and multiple distinct minimal solutions and agrees with isValidNetwork', () => {
    const summary = solveChallenge(multiSolutionBoard);
    expect(summary.solvable).toBe(true);
    expect(summary.trivial).toBe(false);
    expect(summary.bestCost).toBe(3);
    expect(summary.minimalSolutionsCount).toBeGreaterThanOrEqual(2);
    expect(summary.bestSolution?.selectedEdgeIds).toEqual([
      'a-t1',
      'b-t2',
      't1-t2',
    ]);
    for (const sol of summary.minimalSolutions) {
      expect(isValidNetwork(multiSolutionBoard, sol.selectedEdgeIds).valid).toBe(
        true
      );
    }
    expect(
      verifyCuratedChallenge(multiSolutionBoard, {
        requireMultipleMinimalSolutions: true,
      }).valid
    ).toBe(true);
  });

  it('rejects unsolvable and trivial boards', () => {
    const unsolvable: NetworkChallenge = {
      ...multiSolutionBoard,
      id: 'unsolvable',
      individualBudget: 2,
      parCost: 2,
    };
    const unsolvableCheck = verifyCuratedChallenge(unsolvable);
    expect(unsolvableCheck.valid).toBe(false);
    expect(unsolvableCheck.solverSummary?.solvable).toBe(false);

    const trivial: NetworkChallenge = {
      ...multiSolutionBoard,
      id: 'trivial',
      seedEdges: [
        ...multiSolutionBoard.seedEdges,
        { id: 'seed-a-t1', from: 'A', to: 'T1', cost: 0 },
        { id: 'seed-b-t2', from: 'B', to: 'T2', cost: 0 },
        { id: 'seed-t1-t2', from: 'T1', to: 'T2', cost: 0 },
      ],
      candidateEdges: [{ id: 'extra', from: 'A', to: 'T2', cost: 1 }],
      parCost: 0,
    };
    const trivialCheck = verifyCuratedChallenge(trivial);
    expect(trivialCheck.valid).toBe(false);
    expect(trivialCheck.solverSummary?.trivial).toBe(true);
  });

  it('verifies every curated daily board before release (BE-05.2)', () => {
    for (const challenge of CURATED_DAILY_CHALLENGES) {
      const requireMulti = challenge.id !== 'daily-2026-12-05';
      const check = verifyCuratedChallenge(challenge, {
        requireMultipleMinimalSolutions: requireMulti,
      });
      expect(
        check.valid,
        `${challenge.id}: ${check.errors.join('; ')}`
      ).toBe(true);
      expect(check.solverSummary?.solvable).toBe(true);
      expect(check.solverSummary?.bestCost).toBe(challenge.parCost);
    }
  });

  it('verifies a full 14-day rotated post-Dec-20 cycle stays solver-verified (BE-05.4)', () => {
    const startMs = Date.parse('2026-12-21T00:00:00.000Z');
    for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
      const date = new Date(startMs + dayOffset * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const challenge = getCuratedChallengeByDate(date);
      expect(challenge, date).toBeDefined();
      if (!challenge) continue;
      const check = verifyCuratedChallenge(challenge, {
        requireMultipleMinimalSolutions: true,
      });
      expect(check.valid, `${challenge.id}: ${check.errors.join('; ')}`).toBe(
        true
      );
      expect(check.solverSummary?.bestCost).toBe(challenge.parCost);
    }
  });

  it('verifies the canonical demonstration board fragile and repaired paths (BE-05.3)', () => {
    const check = verifyCuratedChallenge(demoDailyChallenge);
    expect(check.valid).toBe(true);
    expect(check.solverSummary?.bestCost).toBe(10);
    expect(check.solverSummary?.bestSolution?.selectedEdgeIds).toEqual(
      [...DEMO_VALID_SELECTION].sort()
    );

    expect(isValidNetwork(demoDailyChallenge, DEMO_FRAGILE_SELECTION)).toEqual({
      valid: false,
      reason: 'single-edge-failure',
      totalCost: 9,
      failedEdgeId: 'e-b-t5',
      disconnectedTarget: 'T5',
    });

    expect(isValidNetwork(demoDailyChallenge, DEMO_VALID_SELECTION)).toEqual({
      valid: true,
      totalCost: 10,
      selectedEdgeIds: [...DEMO_VALID_SELECTION].sort(),
    });
  });
});
