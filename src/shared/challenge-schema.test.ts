import { describe, expect, it } from 'vitest';
import {
  validateChallengeSchema,
  validateWeeklyUniverseSchema,
} from './challenge-schema';
import type { NetworkChallenge, WeeklyUniverse } from './types';

const sampleChallenge: NetworkChallenge = {
  id: 'daily-2026-12-05',
  date: '2026-12-05',
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-demo-01',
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
  individualBudget: 4,
  communityBudget: 4,
  parCost: 2,
};

const sampleUniverse: WeeklyUniverse = {
  id: 'universe-2026-11-30-demo-01',
  weekId: '2026-11-30',
  sourceNode: 'S',
  nodes: sampleChallenge.nodes,
  seedEdges: sampleChallenge.seedEdges,
  candidateEdges: sampleChallenge.candidateEdges,
  criticalTargets: ['T1'],
  communityBudget: 4,
};

describe('challenge and weekly universe schema validation', () => {
  it('accepts valid challenge and weekly universe payloads', () => {
    expect(validateChallengeSchema(sampleChallenge).ok).toBe(true);
    expect(validateWeeklyUniverseSchema(sampleUniverse).ok).toBe(true);
  });

  it('rejects malformed challenge graphs, invalid dates, negative costs, and over-budget seeds', () => {
    expect(
      validateChallengeSchema({ ...sampleChallenge, date: '2026-02-30' }).ok
    ).toBe(false);

    expect(
      validateChallengeSchema({
        ...sampleChallenge,
        candidateEdges: [
          ...sampleChallenge.candidateEdges,
          { id: 'loop', from: 'A', to: 'A', cost: 1 },
        ],
      }).ok
    ).toBe(false);

    expect(
      validateChallengeSchema({
        ...sampleChallenge,
        candidateEdges: [
          ...sampleChallenge.candidateEdges,
          { id: 'base-s-a', from: 'A', to: 'T1', cost: 1 },
        ],
      }).ok
    ).toBe(false);

    expect(
      validateChallengeSchema({
        ...sampleChallenge,
        candidateEdges: [{ id: 'neg', from: 'A', to: 'T1', cost: -1 }],
      }).ok
    ).toBe(false);

    expect(
      validateChallengeSchema({
        ...sampleChallenge,
        seedEdges: [{ id: 'expensive-seed', from: 'S', to: 'A', cost: 99 }],
      }).ok
    ).toBe(false);
  });

  it('rejects weekly universes with more than 12 community-eligible candidates', () => {
    const thirteenCandidates = Array.from({ length: 13 }, (_, idx) => ({
      id: `cand-${idx}`,
      from: 'A',
      to: 'T1',
      cost: 1,
      eligibleForCommunity: true,
    }));
    const outcome = validateWeeklyUniverseSchema({
      ...sampleUniverse,
      candidateEdges: thirteenCandidates,
    });
    expect(outcome.ok).toBe(false);
  });
});
