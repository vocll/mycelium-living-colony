import type {
  ContributionResponse,
  NetworkChallenge,
  PublicValidatedResult,
  StressTestResponse,
  ValidatedResult,
  ValidationResult,
  WeeklyColony,
  WeeklyUniverse,
} from './types';

export type ApiErrorPayload = {
  error: {
    code: string;
    message: string;
  };
};

export type HealthApiResponse = {
  ok: boolean;
  service: string;
};

export type PublicColonySummary = {
  weekId: string;
  weeklyUniverseId: string;
  selectedEdgeIds: string[];
  communityBudget: number;
  version: number;
  vulnerability: number;
  seededState: boolean;
};

export type ChallengeApiResponse = {
  challenge: NetworkChallenge;
  weeklyUniverseId: string;
  colonySummary: PublicColonySummary;
};

export type ValidateNetworkRequest = {
  challengeId: string;
  selectedEdgeIds: string[];
};

export type ValidateNetworkResponse = {
  result: ValidationResult;
};

export type SubmitSolutionRequest = {
  challengeId: string;
  selectedEdgeIds: string[];
};

export type SubmitSolutionResponse = {
  result: PublicValidatedResult;
  rank: number;
  edgeCount: number;
  parCost: number;
  bestCost: number;
};

export type SavedResultResponse = {
  result: PublicValidatedResult | null;
  rank: number | null;
};

export type LeaderboardEntry = {
  rank: number;
  playerLabel: string;
  totalCost: number;
  edgeCount: number;
  submittedAt: number;
  isCurrentUser: boolean;
};

export type LeaderboardResponse = {
  challengeId: string;
  date: string;
  entries: LeaderboardEntry[];
  bestCost: number | null;
  currentUserRank: number | null;
};

export type ColonyResponse = {
  colony: WeeklyColony;
  universe: WeeklyUniverse;
  vulnerability: number;
  supportCounts: Record<string, number>;
  seededState: boolean;
  hasContributedThisWeek: boolean;
};

export type ContributeRequest = {
  edgeId: string;
  requestId: string;
};

export type ContributeApiResponse = ContributionResponse;

export type StressReportApiResponse = StressTestResponse;

/**
 * Strips server-only userId before returning a validated result in public DTOs.
 */
export const toPublicValidatedResult = (
  saved: ValidatedResult
): PublicValidatedResult => {
  return {
    challengeId: saved.challengeId,
    selectedEdgeIds: [...saved.selectedEdgeIds],
    totalCost: saved.totalCost,
    valid: saved.valid,
    submittedAt: saved.submittedAt,
  };
};
