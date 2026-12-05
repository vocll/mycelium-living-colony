import { showToast } from '@devvit/web/client';
import { useRef, useState } from 'react';
import { ApiError, fetchLeaderboard, submitSolution } from '../services/api';
import { useGameStore } from './useGameStore';
import { useToast } from './useToast';

export type SubmissionHookState = {
  submitting: boolean;
  authNotice: string | null;
  lastSavedMessage: string | null;
  submitCurrentSolution: () => Promise<boolean>;
  refreshLeaderboard: () => Promise<void>;
};

const safeShowToast = (text: string) => {
  try {
    showToast(text);
  } catch {
    // Running outside Devvit host (e.g. Vitest jsdom) gracefully skips toast bridge.
  }
};

/**
 * Coordinates authenticated score submission and immediate leaderboard sync.
 * Surfaces non-blocking 401 guidance while preserving local puzzle draft state.
 */
export const useSubmission = (): SubmissionHookState => {
  const { store, dispatch } = useGameStore();
  const { pushToast } = useToast();
  const { challenge, selectedEdgeIds, validationResult } = store.present;
  const [submitting, setSubmitting] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [lastSavedMessage, setLastSavedMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const refreshLeaderboard = async (): Promise<void> => {
    if (!challenge) return;
    try {
      const board = await fetchLeaderboard(25, challenge.date);
      dispatch({
        type: 'SET_LEADERBOARD',
        entries: board.entries,
        bestCost: board.bestCost,
        currentUserRank: board.currentUserRank,
      });
    } catch {
      // Optional leaderboard refresh failure must never break daily play.
    }
  };

  const submitCurrentSolution = async (): Promise<boolean> => {
    if (!challenge || validationResult?.valid !== true || inFlightRef.current) {
      return false;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setAuthNotice(null);
    dispatch({ type: 'CLEAR_ERROR' });

    try {
      const saved = await submitSolution(challenge.id, selectedEdgeIds);
      dispatch({
        type: 'SET_SAVED_RESULT',
        result: saved.result,
        rank: saved.rank,
        restoreDraft: false,
      });
      const summary = `Saved verified solution (Cost ${saved.result.totalCost}, Rank #${saved.rank}).`;
      setLastSavedMessage(summary);
      dispatch({ type: 'ANNOUNCE', message: summary });
      pushToast('success', summary);
      safeShowToast(summary);
      await refreshLeaderboard();
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAuthNotice(
          'Sign in to Reddit to save your verified daily score and vote in the weekly colony. Your puzzle remains playable while signed out.'
        );
        return false;
      }
      const message =
        error instanceof ApiError
          ? error.message
          : 'Could not save solution. Your verified draft was preserved — please retry.';
      dispatch({ type: 'SET_ERROR', message });
      return false;
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return {
    submitting,
    authNotice,
    lastSavedMessage,
    submitCurrentSolution,
    refreshLeaderboard,
  };
};
