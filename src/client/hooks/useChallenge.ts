import { useCallback, useEffect } from 'react';
import {
  ApiError,
  fetchColony,
  fetchLeaderboard,
  fetchSavedResult,
  fetchStressReport,
  fetchTodayChallenge,
} from '../services/api';
import { useGameStore } from './useGameStore';

/**
 * Loads the authoritative daily challenge first and hydrates optional saved
 * best result, weekly colony, leaderboard, and matching stress report cleanly
 * without letting secondary or logged-out failures block daily gameplay.
 */
export const useChallenge = (includeExpandedData: boolean) => {
  const { dispatch } = useGameStore();

  const loadChallenge = useCallback(async () => {
    dispatch({ type: 'SET_LOAD_STATUS', status: 'loading' });

    let today;
    try {
      today = await fetchTodayChallenge();
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Could not reach the MYCELIUM challenge server. Check your connection and retry.';
      dispatch({ type: 'SET_LOAD_STATUS', status: 'error' });
      dispatch({ type: 'SET_ERROR', message });
      return;
    }

    dispatch({
      type: 'SET_CHALLENGE',
      challenge: today.challenge,
      weeklyUniverseId: today.weeklyUniverseId,
    });
    dispatch({
      type: 'SET_COLONY',
      colony: {
        weekId: today.colonySummary.weekId,
        weeklyUniverseId: today.colonySummary.weeklyUniverseId,
        selectedEdgeIds: today.colonySummary.selectedEdgeIds,
        communityBudget: today.colonySummary.communityBudget,
        version: today.colonySummary.version,
      },
      vulnerability: today.colonySummary.vulnerability,
      seededState: today.colonySummary.seededState,
    });

    // Hydrate saved result & (when expanded) colony/leaderboard/stress report independently.
    const savedPromise = fetchSavedResult(today.challenge.id);
    if (!includeExpandedData) {
      const savedSettled = await Promise.allSettled([savedPromise]);
      const saved = savedSettled[0];
      if (saved && saved.status === 'fulfilled') {
        dispatch({
          type: 'SET_SAVED_RESULT',
          result: saved.value.result,
          rank: saved.value.rank,
          restoreDraft: true,
        });
      }
      return;
    }

    const [savedRes, boardRes, colonyRes, reportRes] = await Promise.allSettled([
      savedPromise,
      fetchLeaderboard(25, today.challenge.date),
      fetchColony(),
      fetchStressReport(),
    ]);

    if (savedRes.status === 'fulfilled') {
      dispatch({
        type: 'SET_SAVED_RESULT',
        result: savedRes.value.result,
        rank: savedRes.value.rank,
        restoreDraft: true,
      });
    }

    if (boardRes.status === 'fulfilled') {
      dispatch({
        type: 'SET_LEADERBOARD',
        entries: boardRes.value.entries,
        bestCost: boardRes.value.bestCost,
        currentUserRank: boardRes.value.currentUserRank,
      });
    }

    if (colonyRes.status === 'fulfilled') {
      dispatch({
        type: 'SET_COLONY',
        colony: colonyRes.value.colony,
        universe: colonyRes.value.universe,
        vulnerability: colonyRes.value.vulnerability,
        supportCounts: colonyRes.value.supportCounts,
        seededState: colonyRes.value.seededState,
        hasContributedThisWeek: colonyRes.value.hasContributedThisWeek,
      });

      if (reportRes.status === 'fulfilled') {
        if (reportRes.value.colonyVersion === colonyRes.value.colony.version) {
          dispatch({ type: 'SET_STRESS_REPORT', report: reportRes.value });
        } else {
          const fresh = await fetchStressReport().catch(() => reportRes.value);
          dispatch({ type: 'SET_STRESS_REPORT', report: fresh });
        }
      }
    } else if (reportRes.status === 'fulfilled') {
      dispatch({ type: 'SET_STRESS_REPORT', report: reportRes.value });
    }
  }, [dispatch, includeExpandedData]);

  useEffect(() => {
    void loadChallenge();
  }, [loadChallenge]);

  return { reloadChallenge: loadChallenge };
};
