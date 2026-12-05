import { useCallback, useRef, useState } from 'react';
import {
  type ContributionOutcomeSummary,
  describeContributionOutcome,
} from '../../shared/graph-utils';
import type { ContributionResponse } from '../../shared/types';
import {
  ApiError,
  contributeReinforcement,
  fetchColony,
  fetchStressReport,
} from '../services/api';
import { useGameStore } from './useGameStore';
import { useToast } from './useToast';

export const createRequestUuid = (): string => {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
};

export type ColonyHookState = {
  contributing: boolean;
  refreshing: boolean;
  lastContribution: ContributionResponse | null;
  outcomeSummary: ContributionOutcomeSummary | null;
  contributionError: string | null;
  pendingRetryEdgeId: string | null;
  refreshColonyAndReport: () => Promise<void>;
  submitContribution: (edgeId: string) => Promise<boolean>;
};

export const useColony = (): ColonyHookState => {
  const { store, dispatch } = useGameStore();
  const { pushToast } = useToast();
  const { weeklyUniverse } = store.present;
  const [contributing, setContributing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastContribution, setLastContribution] =
    useState<ContributionResponse | null>(null);
  const [outcomeSummary, setOutcomeSummary] =
    useState<ContributionOutcomeSummary | null>(null);
  const [contributionError, setContributionError] = useState<string | null>(null);
  const [pendingProposal, setPendingProposal] = useState<{
    edgeId: string;
    requestId: string;
  } | null>(null);
  const inFlightRef = useRef(false);

  const refreshColonyAndReport = useCallback(async (): Promise<void> => {
    setRefreshing(true);
    try {
      const [colonyRes, initialReport] = await Promise.all([
        fetchColony(),
        fetchStressReport(),
      ]);
      dispatch({
        type: 'SET_COLONY',
        colony: colonyRes.colony,
        universe: colonyRes.universe,
        vulnerability: colonyRes.vulnerability,
        supportCounts: colonyRes.supportCounts,
        seededState: colonyRes.seededState,
        hasContributedThisWeek: colonyRes.hasContributedThisWeek,
      });

      const resolvedReport =
        initialReport.colonyVersion !== colonyRes.colony.version
          ? await fetchStressReport()
          : initialReport;
      dispatch({ type: 'SET_STRESS_REPORT', report: resolvedReport });
    } catch {
      // Colony reads fail softly without blocking daily gameplay.
    } finally {
      setRefreshing(false);
    }
  }, [dispatch]);

  const submitContribution = async (edgeId: string): Promise<boolean> => {
    if (inFlightRef.current || !weeklyUniverse) {
      return false;
    }

    const eligible = weeklyUniverse.candidateEdges.find(
      (edge) => edge.id === edgeId && edge.eligibleForCommunity === true
    );
    if (!eligible) {
      setContributionError(
        'Selected edge is not eligible for this week’s colony reinforcements.'
      );
      return false;
    }

    const requestId =
      pendingProposal && pendingProposal.edgeId === edgeId
        ? pendingProposal.requestId
        : createRequestUuid();
    setPendingProposal({ edgeId, requestId });

    inFlightRef.current = true;
    setContributing(true);
    setContributionError(null);

    try {
      const outcome = await contributeReinforcement({ edgeId, requestId });
      setLastContribution(outcome);
      const summary = describeContributionOutcome(outcome);
      setOutcomeSummary(summary);
      dispatch({ type: 'APPLY_CONTRIBUTION', outcome });
      dispatch({ type: 'ANNOUNCE', message: summary.headline });
      pushToast(outcome.status === 'completed' ? 'success' : 'info', summary.headline);

      if (outcome.status === 'completed') {
        setPendingProposal(null);
      }

      await refreshColonyAndReport();
      return true;
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          setContributionError(
            'Sign in to Reddit to contribute your verified reinforcement vote to the weekly colony.'
          );
          return false;
        }
        if (error.status === 403) {
          setContributionError(
            'Complete and submit today’s daily puzzle before proposing a weekly colony link.'
          );
          setPendingProposal(null);
          return false;
        }
        if (error.status === 409) {
          setContributionError(error.message);
          setPendingProposal(null);
          await refreshColonyAndReport();
          return false;
        }
        setContributionError(
          `${error.message} You can safely retry using the same request.`
        );
        return false;
      }

      setContributionError(
        'Network interrupted during submission. Retry to reuse your pending proposal safely.'
      );
      return false;
    } finally {
      inFlightRef.current = false;
      setContributing(false);
    }
  };

  return {
    contributing,
    refreshing,
    lastContribution,
    outcomeSummary,
    contributionError,
    pendingRetryEdgeId: pendingProposal?.edgeId ?? null,
    refreshColonyAndReport,
    submitContribution,
  };
};
