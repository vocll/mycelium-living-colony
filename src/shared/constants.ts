export const REDIS_PREFIX = 'mycelium:v2';

export const MAX_COMMUNITY_CANDIDATES = 12;
export const MAX_OPTIMIZER_SUBSETS = 1 << MAX_COMMUNITY_CANDIDATES; // 4096
export const MAX_LEADERBOARD_ENTRIES = 25;
export const MAX_UNDO_SNAPSHOTS = 20;
export const MAX_REQUEST_BODY_BYTES = 16_384;
export const MAX_SELECTED_EDGE_IDS = 64;
export const REDIS_TX_MAX_RETRIES = 5;

export const PLAYER_RESULT_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const WEEKLY_STATE_TTL_SECONDS = 14 * 24 * 60 * 60; // 7-day cycle + 7-day cleanup window
export const DAILY_LEADERBOARD_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

const requireSegment = (label: string, value: string): string => {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes(':')) {
    throw new Error(`Invalid Redis key segment for ${label}`);
  }
  return trimmed;
};

/**
 * Versioned Redis key builders scoped to the active Devvit subreddit installation.
 */
export const redisKeys = {
  dailyChallenge: (date: string): string =>
    `${REDIS_PREFIX}:daily:${requireSegment('date', date)}:challenge`,
  dailyLeaderboard: (date: string): string =>
    `${REDIS_PREFIX}:daily:${requireSegment('date', date)}:leaderboard`,
  dailyPlayer: (date: string, userId: string): string =>
    `${REDIS_PREFIX}:daily:${requireSegment('date', date)}:player:${requireSegment('userId', userId)}`,
  weeklyColony: (weekId: string): string =>
    `${REDIS_PREFIX}:weekly:${requireSegment('weekId', weekId)}:colony`,
  edgeSupport: (weekId: string): string =>
    `${REDIS_PREFIX}:weekly:${requireSegment('weekId', weekId)}:edge-support`,
  weeklyContributions: (weekId: string): string =>
    `${REDIS_PREFIX}:weekly:${requireSegment('weekId', weekId)}:user-contributions`,
  stressReport: (weekId: string): string =>
    `${REDIS_PREFIX}:weekly:${requireSegment('weekId', weekId)}:stress-report`,
  contributionRequest: (weekId: string, requestId: string): string =>
    `${REDIS_PREFIX}:weekly:${requireSegment('weekId', weekId)}:request:${requireSegment('requestId', requestId)}`,
} as const;
