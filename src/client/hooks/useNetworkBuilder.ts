import { useMemo } from 'react';
import type { NetworkEdge } from '../../shared/types';
import { useGameStore } from './useGameStore';

export type NetworkBuilderState = {
  selectedEdges: NetworkEdge[];
  allActiveEdges: NetworkEdge[];
  usedBudget: number;
  remainingBudget: number;
  canUndo: boolean;
  canReset: boolean;
  tryToggleEdge: (edgeId: string) => void;
  undo: () => void;
  reset: () => void;
  announce: (message: string) => void;
};

/**
 * Derives construction budget and guards candidate additions so local edits
 * never exceed the challenge individual budget while keeping server authoritative.
 */
export const useNetworkBuilder = (): NetworkBuilderState => {
  const { store, dispatch } = useGameStore();
  const { challenge, selectedEdgeIds } = store.present;

  const selectedEdges = useMemo(() => {
    if (!challenge) return [];
    const selectedSet = new Set(selectedEdgeIds);
    return challenge.candidateEdges.filter((edge) => selectedSet.has(edge.id));
  }, [challenge, selectedEdgeIds]);

  const allActiveEdges = useMemo(() => {
    if (!challenge) return [];
    return [...challenge.seedEdges, ...selectedEdges];
  }, [challenge, selectedEdges]);

  const usedBudget = useMemo(
    () => allActiveEdges.reduce((sum, edge) => sum + edge.cost, 0),
    [allActiveEdges]
  );

  const remainingBudget = challenge
    ? challenge.individualBudget - usedBudget
    : 0;

  const tryToggleEdge = (edgeId: string) => {
    if (!challenge) return;
    const edge = challenge.candidateEdges.find((item) => item.id === edgeId);
    if (!edge) {
      dispatch({
        type: 'ANNOUNCE',
        message: "That connection is not available in today's challenge.",
      });
      return;
    }

    const currentlySelected = selectedEdgeIds.includes(edgeId);
    if (!currentlySelected && usedBudget + edge.cost > challenge.individualBudget) {
      const msg = `Adding connection ${edge.from}-${edge.to} (cost ${edge.cost}) exceeds your budget of ${challenge.individualBudget}. Remove an existing link first.`;
      dispatch({ type: 'SET_ERROR', message: msg });
      dispatch({ type: 'ANNOUNCE', message: msg });
      return;
    }

    dispatch({
      type: 'TOGGLE_EDGE',
      edgeId,
      announcement: currentlySelected
        ? `Removed connection ${edge.from} to ${edge.to}.`
        : `Added connection ${edge.from} to ${edge.to} (cost ${edge.cost}).`,
    });
  };

  return {
    selectedEdges,
    allActiveEdges,
    usedBudget,
    remainingBudget,
    canUndo: store.past.length > 0,
    canReset: selectedEdgeIds.length > 0,
    tryToggleEdge,
    undo: () => dispatch({ type: 'UNDO' }),
    reset: () => dispatch({ type: 'RESET' }),
    announce: (message: string) => dispatch({ type: 'ANNOUNCE', message }),
  };
};
