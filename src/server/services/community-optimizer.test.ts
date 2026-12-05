import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect } from 'vitest';
import { demoWeeklyUniverse } from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import { RedisConflictError } from '../repositories/redis-repository';
import {
  commitOptimizedColonySnapshot,
  compareOptimizerResults,
  createInitialColonyState,
  ensureWeeklyColonyInitialized,
  enumerateFeasibleColonySubsets,
  loadColonySnapshot,
  optimizeColony,
  optimizeColonyFallback,
  recomputeAndCommitColony,
} from './community-optimizer';

const test = createDevvitTest();

describe('community-optimizer (BE-08 & BE-15)', () => {
  test('initializes weekly colony deterministically without clobbering existing state (BE-08.1)', async () => {
    const initial = createInitialColonyState(demoWeeklyUniverse, true);
    expect(initial).toEqual({
      weekId: '2026-11-30',
      weeklyUniverseId: 'universe-2026-11-30-demo-01',
      selectedEdgeIds: [],
      communityBudget: 9,
      version: 1,
      seededState: true,
    });

    const first = await ensureWeeklyColonyInitialized(
      redis,
      demoWeeklyUniverse,
      true
    );
    expect(first).toEqual(initial);

    // Subsequent call returns existing colony state without overwriting
    const second = await ensureWeeklyColonyInitialized(
      redis,
      demoWeeklyUniverse,
      false
    );
    expect(second.seededState).toBe(true);
    expect(second.version).toBe(1);
  });

  test('enumerates affordable connected subsets and enforces 12-candidate bound (BE-08.3)', () => {
    const subsets = enumerateFeasibleColonySubsets(demoWeeklyUniverse, {
      'e-a-t4': 0,
      'e-a-t5': 1,
    });
    expect(subsets).toHaveLength(3);
    expect(subsets.map((s) => s.selectedEdgeIds)).toEqual([
      [],
      ['e-a-t4'],
      ['e-a-t5'],
    ]);

    const thirteen = Array.from({ length: 13 }, (_, idx) => ({
      id: `c-${idx}`,
      from: 'A',
      to: 'T4',
      cost: 1,
      eligibleForCommunity: true,
    }));
    expect(() =>
      enumerateFeasibleColonySubsets(
        { ...demoWeeklyUniverse, candidateEdges: thirteen },
        {}
      )
    ).toThrow(/Maximum 12/);
  });

  test('orders optimiser candidates deterministically across all 4 tie-break criteria (BE-08.4)', () => {
    const candidates = [
      { selectedEdgeIds: ['e-b'], vulnerability: 1, totalCost: 9, totalSupport: 2 },
      { selectedEdgeIds: ['e-a'], vulnerability: 1, totalCost: 9, totalSupport: 2 },
      { selectedEdgeIds: ['e-cheap'], vulnerability: 1, totalCost: 8, totalSupport: 2 },
      { selectedEdgeIds: ['e-supported'], vulnerability: 1, totalCost: 10, totalSupport: 5 },
      { selectedEdgeIds: ['e-resilient'], vulnerability: 0, totalCost: 12, totalSupport: 0 },
    ];
    const sorted = [...candidates].sort(compareOptimizerResults);
    expect(sorted.map((c) => c.selectedEdgeIds[0])).toEqual([
      'e-resilient',
      'e-supported',
      'e-cheap',
      'e-a',
      'e-b',
    ]);
  });

  test('computes deterministic optimal colony and shifts graph on support tie-break (BE-15)', () => {
    const neutral = optimizeColony(demoWeeklyUniverse, {});
    expect(neutral).toEqual({
      selectedEdgeIds: ['e-a-t4'],
      vulnerability: 1,
      totalCost: 9,
      totalSupport: 0,
    });

    const supportedAT5 = optimizeColony(demoWeeklyUniverse, { 'e-a-t5': 1 });
    expect(supportedAT5).toEqual({
      selectedEdgeIds: ['e-a-t5'],
      vulnerability: 1,
      totalCost: 9,
      totalSupport: 1,
    });
    // Repeat invocation is strictly deterministic
    expect(optimizeColony(demoWeeklyUniverse, { 'e-a-t5': 1 })).toEqual(
      supportedAT5
    );
  });

  test('executes support-based deterministic fallback and recalculates true vulnerability (BE-08.7 / BE-15.1)', () => {
    const fallbackResult = optimizeColonyFallback(demoWeeklyUniverse, {
      'e-a-t4': 1,
      'e-a-t5': 3,
    });
    expect(fallbackResult).toEqual({
      selectedEdgeIds: ['e-a-t5'],
      vulnerability: 1,
      totalCost: 9,
      totalSupport: 3,
    });

    // When support is tied, picks lower cost then lexical ID
    const tieFallback = optimizeColonyFallback(demoWeeklyUniverse, {});
    expect(tieFallback.selectedEdgeIds).toEqual(['e-a-t4']);
    expect(tieFallback.vulnerability).toBe(1);
  });

  test('loads versioned colony snapshot with live support and computed vulnerability (BE-08.5)', async () => {
    await redis.hIncrBy(redisKeys.edgeSupport(demoWeeklyUniverse.weekId), 'e-a-t5', 2);
    const snapshot = await loadColonySnapshot(redis, demoWeeklyUniverse, true);
    expect(snapshot.version).toBe(1);
    expect(snapshot.colony.selectedEdgeIds).toEqual([]);
    expect(snapshot.supportCounts).toEqual({ 'e-a-t5': 2 });
    expect(snapshot.vulnerability).toBe(2);
  });

  test('commits optimiser result with version checking and rejects stale snapshots (BE-08.6)', async () => {
    await ensureWeeklyColonyInitialized(redis, demoWeeklyUniverse, true);
    await redis.hIncrBy(redisKeys.edgeSupport(demoWeeklyUniverse.weekId), 'e-a-t5', 1);

    const committed = await recomputeAndCommitColony(redis, demoWeeklyUniverse, {
      seededStateDefault: true,
    });
    expect(committed.colony.version).toBe(2);
    expect(committed.colony.selectedEdgeIds).toEqual(['e-a-t5']);
    expect(committed.selectedGraphChanged).toBe(true);
    expect(committed.vulnerabilityBefore).toBe(2);
    expect(committed.vulnerabilityAfter).toBe(1);

    // Stale snapshot (version 1) cannot overwrite live version 2
    const staleSnapshot = {
      colony: createInitialColonyState(demoWeeklyUniverse, true),
      supportCounts: { 'e-a-t4': 1 },
      vulnerability: 2,
      version: 1,
    };
    const staleOptimized = optimizeColony(demoWeeklyUniverse, { 'e-a-t4': 1 });

    await expect(
      commitOptimizedColonySnapshot(
        redis,
        demoWeeklyUniverse,
        staleSnapshot,
        staleOptimized
      )
    ).rejects.toBeInstanceOf(RedisConflictError);

    // Live colony remains intact at version 2 with e-a-t5
    const after = await loadColonySnapshot(redis, demoWeeklyUniverse);
    expect(after.version).toBe(2);
    expect(after.colony.selectedEdgeIds).toEqual(['e-a-t5']);
  });
});
