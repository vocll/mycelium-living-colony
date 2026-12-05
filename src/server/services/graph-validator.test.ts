import { describe, expect, it } from 'vitest';
import { demoDailyChallenge } from '../../challenges/fixtures/demo-fixture';
import {
  calculateConstructionCost,
  isValidNetwork,
  reconstructAllowedEdges,
} from './graph-validator';

describe('graph-validator (BE-04)', () => {
  it('reconstructs mandatory seed edges plus allowed candidates and rejects unknown or duplicate IDs (BE-04.1)', () => {
    const ok = reconstructAllowedEdges(demoDailyChallenge, ['e-a-t1', 'e-b-t1']);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.edges).toHaveLength(demoDailyChallenge.seedEdges.length + 2);
      expect(ok.edges.map((e) => e.id)).toContain('base-s-a');
      expect(ok.edges.map((e) => e.id)).toContain('e-a-t1');
    }

    const dup = reconstructAllowedEdges(demoDailyChallenge, ['e-a-t1', 'e-a-t1']);
    expect(dup).toEqual({ ok: false, reason: 'unknown-or-duplicate-edge' });

    const unknown = reconstructAllowedEdges(demoDailyChallenge, ['e-bogus']);
    expect(unknown).toEqual({ ok: false, reason: 'unknown-or-duplicate-edge' });

    const seedAsCandidate = reconstructAllowedEdges(demoDailyChallenge, ['base-s-a']);
    expect(seedAsCandidate).toEqual({
      ok: false,
      reason: 'unknown-or-duplicate-edge',
    });
  });

  it('computes authoritative cost including seed edges and rejects negative or non-integer costs (BE-04.2)', () => {
    const reconstructed = reconstructAllowedEdges(demoDailyChallenge, [
      'e-a-t1',
      'e-b-t1',
      'e-a-t2',
    ]);
    expect(reconstructed.ok).toBe(true);
    if (reconstructed.ok) {
      expect(calculateConstructionCost(reconstructed.edges)).toEqual({
        ok: true,
        totalCost: 3,
      });
    }

    expect(
      calculateConstructionCost([
        { id: 'seed', from: 'S', to: 'A', cost: 2 },
        { id: 'cand', from: 'A', to: 'T1', cost: 3 },
      ])
    ).toEqual({ ok: true, totalCost: 5 });

    expect(
      calculateConstructionCost([{ id: 'neg', from: 'S', to: 'A', cost: -1 }])
    ).toEqual({ ok: false, totalCost: 0 });

    expect(
      calculateConstructionCost([{ id: 'float', from: 'S', to: 'A', cost: 1.5 }])
    ).toEqual({ ok: false, totalCost: 0 });
  });

  it('validates fragile vs repaired demo configurations and catches seed-bridge failures (BE-04.3)', () => {
    const fragileSelection = [
      'e-a-t1',
      'e-b-t1',
      'e-a-t2',
      'e-b-t2',
      'e-a-t3',
      'e-b-t3',
      'e-a-t4',
      'e-b-t4',
      'e-b-t5',
    ];
    expect(isValidNetwork(demoDailyChallenge, fragileSelection)).toEqual({
      valid: false,
      reason: 'single-edge-failure',
      totalCost: 9,
      failedEdgeId: 'e-b-t5',
      disconnectedTarget: 'T5',
    });

    const validSelection = [...fragileSelection, 'e-a-t5'];
    const validResult = isValidNetwork(demoDailyChallenge, validSelection);
    expect(validResult.valid).toBe(true);
    expect(validResult.totalCost).toBe(10);
    expect(validResult.selectedEdgeIds).toEqual([...validSelection].sort());

    // Disconnected baseline fails with invalid-graph
    expect(isValidNetwork(demoDailyChallenge, ['e-a-t1'])).toEqual({
      valid: false,
      reason: 'invalid-graph',
      totalCost: 1,
    });

    // Over-budget fails with over-budget
    const tightChallenge = { ...demoDailyChallenge, individualBudget: 9 };
    expect(isValidNetwork(tightChallenge, validSelection)).toEqual({
      valid: false,
      reason: 'over-budget',
      totalCost: 10,
    });

    // Mandatory seed edge that acts as a bridge fails single-edge-failure
    const bridgeSeedChallenge = {
      ...demoDailyChallenge,
      nodes: [
        { id: 'S', label: 'Source', kind: 'source' as const },
        { id: 'A', label: 'Relay', kind: 'relay' as const },
        { id: 'T1', label: 'Target', kind: 'target' as const },
      ],
      seedEdges: [{ id: 'bridge-s-a', from: 'S', to: 'A', cost: 0 }],
      candidateEdges: [{ id: 'c-a-t1', from: 'A', to: 'T1', cost: 1 }],
      criticalTargets: ['T1'],
      individualBudget: 5,
    };
    expect(isValidNetwork(bridgeSeedChallenge, ['c-a-t1'])).toEqual({
      valid: false,
      reason: 'single-edge-failure',
      totalCost: 1,
      failedEdgeId: 'bridge-s-a',
      disconnectedTarget: 'T1',
    });
  });
});
