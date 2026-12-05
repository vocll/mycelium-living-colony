import type { LeaderboardEntry } from '../../shared/api';
import { MAX_UNDO_SNAPSHOTS } from '../../shared/constants';
import type {
  ContributionResponse,
  NetworkChallenge,
  PublicValidatedResult,
  StressTestResponse,
  ValidationResult,
  WeeklyColony,
  WeeklyUniverse,
} from '../../shared/types';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export type GameState = {
  loadStatus: LoadStatus;
  challenge: NetworkChallenge | null;
  weeklyUniverseId: string | null;
  selectedEdgeIds: string[];
  validationResult: ValidationResult | null;
  savedResult: PublicValidatedResult | null;
  savedRank: number | null;
  leaderboard: LeaderboardEntry[];
  leaderboardBestCost: number | null;
  currentUserRank: number | null;
  colony: WeeklyColony | null;
  weeklyUniverse: WeeklyUniverse | null;
  colonyVulnerability: number | null;
  supportCounts: Record<string, number>;
  colonySeededState: boolean;
  hasContributedThisWeek: boolean;
  stressReport: StressTestResponse | null;
  errorMessage: string | null;
  statusAnnouncement: string;
};

export const initialGameState: GameState = {
  loadStatus: 'idle',
  challenge: null,
  weeklyUniverseId: null,
  selectedEdgeIds: [],
  validationResult: null,
  savedResult: null,
  savedRank: null,
  leaderboard: [],
  leaderboardBestCost: null,
  currentUserRank: null,
  colony: null,
  weeklyUniverse: null,
  colonyVulnerability: null,
  supportCounts: {},
  colonySeededState: false,
  hasContributedThisWeek: false,
  stressReport: null,
  errorMessage: null,
  statusAnnouncement: '',
};

export type GameStore = {
  past: string[][];
  present: GameState;
};

export const initialGameStore: GameStore = {
  past: [],
  present: initialGameState,
};

export type GameAction =
  | { type: 'SET_LOAD_STATUS'; status: LoadStatus }
  | {
      type: 'SET_CHALLENGE';
      challenge: NetworkChallenge;
      weeklyUniverseId?: string;
    }
  | { type: 'TOGGLE_EDGE'; edgeId: string; announcement?: string }
  | { type: 'UNDO' }
  | { type: 'RESET' }
  | { type: 'SET_VALIDATION'; result: ValidationResult | null }
  | {
      type: 'SET_SAVED_RESULT';
      result: PublicValidatedResult | null;
      rank: number | null;
      restoreDraft?: boolean;
    }
  | {
      type: 'SET_LEADERBOARD';
      entries: LeaderboardEntry[];
      bestCost: number | null;
      currentUserRank: number | null;
    }
  | {
      type: 'SET_COLONY';
      colony: WeeklyColony;
      universe?: WeeklyUniverse;
      vulnerability: number;
      supportCounts?: Record<string, number>;
      seededState?: boolean;
      hasContributedThisWeek?: boolean;
    }
  | { type: 'APPLY_CONTRIBUTION'; outcome: ContributionResponse }
  | { type: 'SET_STRESS_REPORT'; report: StressTestResponse | null }
  | { type: 'SET_ERROR'; message: string }
  | { type: 'CLEAR_ERROR' }
  | { type: 'ANNOUNCE'; message: string };

export function gameReducer(store: GameStore, action: GameAction): GameStore {
  const s = store.present;
  switch (action.type) {
    case 'SET_LOAD_STATUS':
      return {
        ...store,
        present: {
          ...s,
          loadStatus: action.status,
          ...(action.status === 'loading' ? { errorMessage: null } : {}),
        },
      };

    case 'SET_CHALLENGE':
      return {
        past: [],
        present: {
          ...s,
          loadStatus: 'ready',
          challenge: action.challenge,
          weeklyUniverseId:
            action.weeklyUniverseId ?? action.challenge.weeklyUniverseId,
          selectedEdgeIds: [],
          validationResult: null,
          errorMessage: null,
        },
      };

    case 'TOGGLE_EDGE': {
      const exists = s.selectedEdgeIds.includes(action.edgeId);
      const next = exists
        ? s.selectedEdgeIds.filter((id) => id !== action.edgeId)
        : [...s.selectedEdgeIds, action.edgeId];
      const nextPast = [...store.past, [...s.selectedEdgeIds]].slice(
        -MAX_UNDO_SNAPSHOTS
      );
      return {
        past: nextPast,
        present: {
          ...s,
          selectedEdgeIds: next,
          validationResult: null,
          errorMessage: null,
          statusAnnouncement:
            action.announcement ??
            (exists
              ? `Removed connection ${action.edgeId}.`
              : `Added connection ${action.edgeId}.`),
        },
      };
    }

    case 'UNDO': {
      const previous = store.past[store.past.length - 1];
      if (!previous) {
        return store;
      }
      return {
        past: store.past.slice(0, -1),
        present: {
          ...s,
          selectedEdgeIds: [...previous],
          validationResult: null,
          errorMessage: null,
          statusAnnouncement: 'Undid last connection change.',
        },
      };
    }

    case 'RESET':
      return {
        past: [],
        present: {
          ...s,
          selectedEdgeIds: [],
          validationResult: null,
          errorMessage: null,
          statusAnnouncement: 'Cleared candidate connections. Saved rank unchanged.',
        },
      };

    case 'SET_VALIDATION':
      return {
        ...store,
        present: {
          ...s,
          validationResult: action.result,
        },
      };

    case 'SET_SAVED_RESULT': {
      const shouldRestore =
        action.restoreDraft === true &&
        action.result !== null &&
        s.selectedEdgeIds.length === 0;
      return {
        ...store,
        present: {
          ...s,
          savedResult: action.result,
          savedRank: action.rank,
          ...(shouldRestore && action.result
            ? {
                selectedEdgeIds: [...action.result.selectedEdgeIds],
                validationResult: {
                  valid: true,
                  totalCost: action.result.totalCost,
                  selectedEdgeIds: [...action.result.selectedEdgeIds],
                },
              }
            : {}),
        },
      };
    }

    case 'SET_LEADERBOARD':
      return {
        ...store,
        present: {
          ...s,
          leaderboard: action.entries,
          leaderboardBestCost: action.bestCost,
          currentUserRank: action.currentUserRank,
        },
      };

    case 'SET_COLONY':
      return {
        ...store,
        present: {
          ...s,
          colony: action.colony,
          ...(action.universe !== undefined
            ? { weeklyUniverse: action.universe }
            : {}),
          colonyVulnerability: action.vulnerability,
          ...(action.supportCounts !== undefined
            ? { supportCounts: action.supportCounts }
            : {}),
          ...(action.seededState !== undefined
            ? { colonySeededState: action.seededState }
            : {}),
          ...(action.hasContributedThisWeek !== undefined
            ? { hasContributedThisWeek: action.hasContributedThisWeek }
            : {}),
        },
      };

    case 'APPLY_CONTRIBUTION': {
      const outcome = action.outcome;
      const nextCounts = {
        ...s.supportCounts,
        [outcome.edgeId]: outcome.contributionCount,
      };
      const nextColony: WeeklyColony | null = s.colony
        ? {
            ...s.colony,
            version: outcome.colonyVersion,
          }
        : null;
      return {
        ...store,
        present: {
          ...s,
          colony: nextColony,
          colonyVulnerability: outcome.vulnerabilityAfter,
          supportCounts: nextCounts,
          hasContributedThisWeek: true,
        },
      };
    }

    case 'SET_STRESS_REPORT':
      return {
        ...store,
        present: {
          ...s,
          stressReport: action.report,
        },
      };

    case 'SET_ERROR':
      return {
        ...store,
        present: {
          ...s,
          errorMessage: action.message,
        },
      };

    case 'CLEAR_ERROR':
      return {
        ...store,
        present: {
          ...s,
          errorMessage: null,
        },
      };

    case 'ANNOUNCE':
      return {
        ...store,
        present: {
          ...s,
          statusAnnouncement: action.message,
        },
      };
  }
}
