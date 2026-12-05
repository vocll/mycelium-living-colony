// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { NetworkChallenge } from '../../shared/types';
import { GameProvider } from './GameProvider';
import {
  gameReducer,
  initialGameStore,
  useGameStore,
} from './useGameStore';

const testChallenge: NetworkChallenge = {
  id: 'daily-2026-12-05',
  date: '2026-12-05',
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-01',
  sourceNode: 'S',
  nodes: [
    { id: 'S', label: 'Hub', kind: 'source' },
    { id: 'A', label: 'Relay A', kind: 'relay' },
    { id: 'T1', label: 'Target 1', kind: 'target' },
  ],
  seedEdges: [{ id: 'seed-1', from: 'S', to: 'A', cost: 0 }],
  candidateEdges: [{ id: 'cand-1', from: 'A', to: 'T1', cost: 1 }],
  criticalTargets: ['T1'],
  individualBudget: 3,
  communityBudget: 4,
  parCost: 1,
};

afterEach(() => {
  cleanup();
});

describe('gameReducer and GameProvider (FE-03)', () => {
  it('bounds undo snapshots to 20 and preserves saved server result across RESET', () => {
    let store = gameReducer(initialGameStore, {
      type: 'SET_CHALLENGE',
      challenge: testChallenge,
    });
    store = gameReducer(store, {
      type: 'SET_SAVED_RESULT',
      result: {
        challengeId: testChallenge.id,
        selectedEdgeIds: ['cand-1'],
        totalCost: 1,
        valid: true,
        submittedAt: 1796472000000,
      },
      rank: 1,
      restoreDraft: true,
    });
    expect(store.present.selectedEdgeIds).toEqual(['cand-1']);

    for (let i = 0; i < 25; i++) {
      store = gameReducer(store, { type: 'TOGGLE_EDGE', edgeId: 'cand-1' });
    }
    expect(store.past).toHaveLength(20);

    const beforeUndoLen = store.present.selectedEdgeIds.length;
    store = gameReducer(store, { type: 'UNDO' });
    expect(store.past).toHaveLength(19);
    expect(store.present.selectedEdgeIds.length).not.toBe(beforeUndoLen);

    // RESET clears local candidate draft without deleting persisted savedResult
    store = gameReducer(store, { type: 'RESET' });
    expect(store.present.selectedEdgeIds).toEqual([]);
    expect(store.present.savedResult?.totalCost).toBe(1);
    expect(store.present.savedRank).toBe(1);
  });

  it('throws outside GameProvider and updates cleanly inside GameProvider', () => {
    expect(() => renderHook(() => useGameStore())).toThrow(
      'useGameStore must be used within a GameProvider'
    );

    const wrapper = ({ children }: { children: ReactNode }) => (
      <GameProvider>{children}</GameProvider>
    );
    const { result } = renderHook(() => useGameStore(), { wrapper });

    act(() => {
      result.current.dispatch({
        type: 'SET_CHALLENGE',
        challenge: testChallenge,
      });
      result.current.dispatch({
        type: 'TOGGLE_EDGE',
        edgeId: 'cand-1',
      });
    });

    expect(result.current.store.present.selectedEdgeIds).toEqual(['cand-1']);
  });
});
