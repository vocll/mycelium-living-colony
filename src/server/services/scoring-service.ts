import type { LeaderboardEntry } from '../../shared/api';
import { MAX_LEADERBOARD_ENTRIES } from '../../shared/constants';
import type {
  NetworkChallenge,
  ValidatedResult,
  ValidationResult,
} from '../../shared/types';
import { type Clock, systemClock } from './time-service';

export type ComparableSubmission = {
  userId: string;
  totalCost: number;
  edgeCount: number;
  submittedAt: number;
};

/**
 * Canonical edge-count semantics: total active edges = mandatory seed edges
 * plus selected candidate edges (matching construction cost semantics).
 */
export const countActiveEdges = (
  challenge: NetworkChallenge,
  selectedEdgeIds: string[]
): number => {
  return challenge.seedEdges.length + selectedEdgeIds.length;
};

export const toComparableSubmission = (
  challenge: NetworkChallenge,
  result: ValidatedResult
): ComparableSubmission => {
  return {
    userId: result.userId,
    totalCost: result.totalCost,
    edgeCount: countActiveEdges(challenge, result.selectedEdgeIds),
    submittedAt: result.submittedAt,
  };
};

/**
 * Authoritative leaderboard comparator:
 * 1. Lower total construction cost
 * 2. Lower active edge count
 * 3. Earlier server-recorded submission timestamp
 * 4. Deterministic canonical userId tie-break for identical timestamps
 */
export const compareValidatedResults = (
  a: ComparableSubmission,
  b: ComparableSubmission
): number => {
  if (a.totalCost !== b.totalCost) {
    return a.totalCost - b.totalCost;
  }
  if (a.edgeCount !== b.edgeCount) {
    return a.edgeCount - b.edgeCount;
  }
  if (a.submittedAt !== b.submittedAt) {
    return a.submittedAt - b.submittedAt;
  }
  return a.userId.localeCompare(b.userId);
};

/**
 * Determines whether a new valid submission improves upon an existing best result.
 * Equal cost and edge count keeps the earlier persisted submission so players
 * do not lose their earlier timestamp tie-break.
 */
export const isBetterThanExisting = (
  candidate: Pick<ComparableSubmission, 'totalCost' | 'edgeCount'>,
  existing: Pick<ComparableSubmission, 'totalCost' | 'edgeCount'> | null
): boolean => {
  if (!existing) {
    return true;
  }
  if (candidate.totalCost !== existing.totalCost) {
    return candidate.totalCost < existing.totalCost;
  }
  return candidate.edgeCount < existing.edgeCount;
};

const COST_MULTIPLIER = 1_000_000_000_000; // 10^12
const EDGE_MULTIPLIER = 1_000_000_000; // 10^9
const MAX_RELATIVE_MS = 999_999_999;

/**
 * Encodes (totalCost, edgeCount, submittedAt) into a single IEEE-754 safe
 * integer Redis sorted-set score anchored to the challenge UTC midnight so
 * ZSET ascending order matches compareValidatedResults without precision loss.
 */
export const encodeLeaderboardScore = (params: {
  totalCost: number;
  edgeCount: number;
  submittedAt: number;
  challengeDate: string;
}): number => {
  const safeCost = Math.max(0, Math.min(9000, Math.trunc(params.totalCost)));
  const safeEdges = Math.max(0, Math.min(999, Math.trunc(params.edgeCount)));
  const dayStartMs = Date.parse(`${params.challengeDate}T00:00:00.000Z`);
  const baseMs = Number.isNaN(dayStartMs) ? 0 : dayStartMs;
  const relativeMs = Math.max(
    0,
    Math.min(MAX_RELATIVE_MS, Math.trunc(params.submittedAt - baseMs))
  );
  const score =
    safeCost * COST_MULTIPLIER + safeEdges * EDGE_MULTIPLIER + relativeMs;
  if (!Number.isSafeInteger(score)) {
    throw new Error(`Leaderboard score exceeded safe integer range: ${score}`);
  }
  return score;
};

/**
 * Converts sorted validated submissions into privacy-safe public DTOs
 * without exposing Reddit userIds.
 */
export const toLeaderboardEntries = (
  submissions: ComparableSubmission[],
  currentUserId?: string,
  limit: number = MAX_LEADERBOARD_ENTRIES
): LeaderboardEntry[] => {
  const capped = [...submissions]
    .sort(compareValidatedResults)
    .slice(0, Math.max(0, Math.min(limit, MAX_LEADERBOARD_ENTRIES)));

  return capped.map((entry, index) => {
    const rank = index + 1;
    const isCurrentUser =
      currentUserId !== undefined && entry.userId === currentUserId;
    return {
      rank,
      playerLabel: isCurrentUser ? 'You' : `Builder #${rank}`,
      totalCost: entry.totalCost,
      edgeCount: entry.edgeCount,
      submittedAt: entry.submittedAt,
      isCurrentUser,
    };
  });
};

export type ScoringRepository = {
  getPlayerResult: (date: string, userId: string) => Promise<ValidatedResult | null>;
  savePlayerResult: (date: string, result: ValidatedResult) => Promise<void>;
  upsertLeaderboardEntry: (
    date: string,
    userId: string,
    score: number,
    maxEntries?: number
  ) => Promise<void>;
  getLeaderboardResults: (date: string, limit?: number) => Promise<ValidatedResult[]>;
  getPlayerRank: (date: string, userId: string) => Promise<number | null>;
};

export const createScoringService = (
  repo: ScoringRepository,
  clock: Clock = systemClock
) => {
  return {
    saveBest: async (params: {
      userId: string;
      challenge: NetworkChallenge;
      checked: ValidationResult;
    }): Promise<{
      saved: ValidatedResult;
      rank: number;
      edgeCount: number;
      bestCost: number;
      improved: boolean;
    }> => {
      const { userId, challenge, checked } = params;
      if (!checked.valid) {
        throw new Error('Cannot persist or rank an invalid network');
      }
      const selectedEdgeIds = checked.selectedEdgeIds
        ? [...checked.selectedEdgeIds].sort()
        : [];
      const newEdgeCount = countActiveEdges(challenge, selectedEdgeIds);
      const existing = await repo.getPlayerResult(challenge.date, userId);
      const existingEdgeCount = existing
        ? countActiveEdges(challenge, existing.selectedEdgeIds)
        : null;

      const improved = isBetterThanExisting(
        { totalCost: checked.totalCost, edgeCount: newEdgeCount },
        existing && existingEdgeCount !== null
          ? { totalCost: existing.totalCost, edgeCount: existingEdgeCount }
          : null
      );

      const finalResult: ValidatedResult =
        improved || !existing
          ? {
              userId,
              challengeId: challenge.id,
              selectedEdgeIds,
              totalCost: checked.totalCost,
              valid: true,
              submittedAt: clock().getTime(),
            }
          : existing;

      const finalEdgeCount = countActiveEdges(
        challenge,
        finalResult.selectedEdgeIds
      );

      if (improved || !existing) {
        await repo.savePlayerResult(challenge.date, finalResult);
        const score = encodeLeaderboardScore({
          totalCost: finalResult.totalCost,
          edgeCount: finalEdgeCount,
          submittedAt: finalResult.submittedAt,
          challengeDate: challenge.date,
        });
        await repo.upsertLeaderboardEntry(
          challenge.date,
          userId,
          score,
          MAX_LEADERBOARD_ENTRIES
        );
      }

      const rank =
        (await repo.getPlayerRank(challenge.date, userId)) ??
        MAX_LEADERBOARD_ENTRIES + 1;
      const topResults = await repo.getLeaderboardResults(
        challenge.date,
        MAX_LEADERBOARD_ENTRIES
      );
      const bestCost = topResults[0]?.totalCost ?? finalResult.totalCost;

      return {
        saved: finalResult,
        rank,
        edgeCount: finalEdgeCount,
        bestCost,
        improved,
      };
    },
    getLeaderboard: async (params: {
      challenge: NetworkChallenge;
      currentUserId?: string;
      limit?: number;
    }): Promise<{
      entries: LeaderboardEntry[];
      bestCost: number | null;
      currentUserRank: number | null;
    }> => {
      const limit = Math.max(
        1,
        Math.min(params.limit ?? MAX_LEADERBOARD_ENTRIES, MAX_LEADERBOARD_ENTRIES)
      );
      const results = await repo.getLeaderboardResults(
        params.challenge.date,
        limit
      );
      const comparable = results.map((res) =>
        toComparableSubmission(params.challenge, res)
      );
      const entries = toLeaderboardEntries(
        comparable,
        params.currentUserId,
        limit
      );
      const bestCost = entries[0]?.totalCost ?? null;
      const currentUserRank =
        params.currentUserId !== undefined
          ? await repo.getPlayerRank(params.challenge.date, params.currentUserId)
          : null;

      return { entries, bestCost, currentUserRank };
    },
    getSavedResult: async (params: {
      challenge: NetworkChallenge;
      userId: string;
    }): Promise<{ result: ValidatedResult | null; rank: number | null }> => {
      const result = await repo.getPlayerResult(
        params.challenge.date,
        params.userId
      );
      if (!result) {
        return { result: null, rank: null };
      }
      const rank = await repo.getPlayerRank(
        params.challenge.date,
        params.userId
      );
      return { result, rank };
    },
  };
};
