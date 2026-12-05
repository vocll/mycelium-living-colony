import { describe, expect, it } from 'vitest';
import {
  describeContributionOutcome,
  describeValidationOutcome,
  findCandidateEdgeBetween,
} from './graph-utils';
import type { NetworkChallenge } from './types';
import { compareResultAgainstTargets } from './graph-utils';

const miniChallenge: NetworkChallenge = {
  id: 'daily-test',
  date: '2026-12-05',
  weekId: '2026-11-30',
  weeklyUniverseId: 'u-test',
  sourceNode: 'S',
  nodes: [
    { id: 'S', label: 'Colony Hub', kind: 'source' },
    { id: 'A', label: 'North Relay', kind: 'relay' },
    { id: 'T5', label: 'Shelter', kind: 'target' },
  ],
  seedEdges: [{ id: 'base-s-a', from: 'S', to: 'A', cost: 0 }],
  candidateEdges: [{ id: 'E2', from: 'A', to: 'T5', cost: 1 }],
  criticalTargets: ['T5'],
  individualBudget: 3,
  communityBudget: 3,
  parCost: 2,
};

describe('shared graph-utils (BE-04.4)', () => {
  it('finds undirected candidate edges between two nodes', () => {
    expect(findCandidateEdgeBetween(miniChallenge.candidateEdges, 'A', 'T5')?.id).toBe('E2');
    expect(findCandidateEdgeBetween(miniChallenge.candidateEdges, 'T5', 'A')?.id).toBe('E2');
    expect(findCandidateEdgeBetween(miniChallenge.candidateEdges, 'S', 'T5')).toBeUndefined();
  });

  it('produces plain-language descriptions for all machine-readable ValidationResult codes', () => {
    expect(
      describeValidationOutcome(miniChallenge, {
        valid: true,
        totalCost: 2,
        selectedEdgeIds: ['E2'],
      })
    ).toEqual({
      code: 'valid',
      message:
        'Network verified. Every critical destination remained reachable during every tested single-connection failure.',
    });

    expect(
      describeValidationOutcome(miniChallenge, {
        valid: false,
        reason: 'single-edge-failure',
        totalCost: 1,
        failedEdgeId: 'E2',
        disconnectedTarget: 'T5',
      })
    ).toEqual({
      code: 'single-edge-failure',
      message: 'Connection E2 was removed. Shelter can no longer be reached.',
      failedEdgeLabel: 'E2',
      disconnectedTargetLabel: 'Shelter',
    });

    expect(
      describeValidationOutcome(miniChallenge, {
        valid: false,
        reason: 'over-budget',
        totalCost: 5,
      }).code
    ).toBe('over-budget');

    expect(
      describeValidationOutcome(miniChallenge, {
        valid: false,
        reason: 'unknown-or-duplicate-edge',
        totalCost: 0,
      }).code
    ).toBe('unknown-or-duplicate-edge');

    expect(
      describeValidationOutcome(miniChallenge, {
        valid: false,
        reason: 'invalid-graph',
        totalCost: 0,
      }).code
    ).toBe('invalid-graph');
  });

  it('distinguishes support-only, graph-changed, vulnerability-improved, and pending contribution outcomes (BE-09.6)', () => {
    expect(
      describeContributionOutcome({
        accepted: true,
        edgeId: 'e-a-t5',
        contributionCount: 1,
        selectedGraphChanged: true,
        vulnerabilityBefore: 2,
        vulnerabilityAfter: 1,
        colonyVersion: 2,
        status: 'completed',
      }).kind
    ).toBe('vulnerability-improved');

    expect(
      describeContributionOutcome({
        accepted: true,
        edgeId: 'e-a-t4',
        contributionCount: 2,
        selectedGraphChanged: true,
        vulnerabilityBefore: 1,
        vulnerabilityAfter: 1,
        colonyVersion: 3,
        status: 'completed',
      }).kind
    ).toBe('graph-changed');

    const supportOnly = describeContributionOutcome({
      accepted: true,
      edgeId: 'e-a-t5',
      contributionCount: 2,
      selectedGraphChanged: false,
      vulnerabilityBefore: 1,
      vulnerabilityAfter: 1,
      colonyVersion: 3,
      status: 'completed',
    });
    expect(supportOnly.kind).toBe('support-only');
    expect(supportOnly.detail).toContain('did not change');

    expect(
      describeContributionOutcome({
        accepted: true,
        edgeId: 'e-a-t5',
        contributionCount: 1,
        selectedGraphChanged: false,
        vulnerabilityBefore: 2,
        vulnerabilityAfter: 2,
        colonyVersion: 1,
        status: 'pending',
      }).kind
    ).toBe('pending');
  });

  it('compares verified drafts and saved scores against par and daily best (EN-02)', () => {
    const improved = compareResultAgainstTargets({
      savedResult: {
        challengeId: 'daily-test',
        selectedEdgeIds: ['a', 'b', 'c'],
        totalCost: 12,
        valid: true,
        submittedAt: 1000,
      },
      currentValidation: {
        valid: true,
        totalCost: 10,
        selectedEdgeIds: ['a', 'b'],
      },
      parCost: 10,
      bestCost: 10,
    });

    expect(improved).toMatchObject({
      activeCost: 10,
      deltaVsPar: 0,
      deltaVsDailyBest: 0,
      improvesSavedBest: true,
      costSavedFromPrior: 2,
    });
    expect(improved?.headline).toContain('Personal best improved');

    const parMatch = compareResultAgainstTargets({
      savedResult: null,
      currentValidation: { valid: true, totalCost: 10, selectedEdgeIds: ['a'] },
      parCost: 10,
      bestCost: 9,
    });
    expect(parMatch?.headline).toBe('Matches daily par (10)');
    expect(parMatch?.deltaVsDailyBest).toBe(1);
  });
});
