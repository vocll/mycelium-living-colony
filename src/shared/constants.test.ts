import { describe, expect, it } from 'vitest';
import {
  MAX_COMMUNITY_CANDIDATES,
  MAX_LEADERBOARD_ENTRIES,
  MAX_OPTIMIZER_SUBSETS,
  PLAYER_RESULT_TTL_SECONDS,
  REDIS_PREFIX,
  WEEKLY_STATE_TTL_SECONDS,
  redisKeys,
} from './constants';

describe('constants and redisKeys', () => {
  it('uses the versioned mycelium:v2 prefix consistently across all key builders', () => {
    expect(REDIS_PREFIX).toBe('mycelium:v2');
    expect(redisKeys.dailyChallenge('2026-12-05')).toBe(
      'mycelium:v2:daily:2026-12-05:challenge'
    );
    expect(redisKeys.dailyLeaderboard('2026-12-05')).toBe(
      'mycelium:v2:daily:2026-12-05:leaderboard'
    );
    expect(redisKeys.dailyPlayer('2026-12-05', 't2_alice')).toBe(
      'mycelium:v2:daily:2026-12-05:player:t2_alice'
    );
    expect(redisKeys.weeklyColony('2026-11-30')).toBe(
      'mycelium:v2:weekly:2026-11-30:colony'
    );
    expect(redisKeys.edgeSupport('2026-11-30')).toBe(
      'mycelium:v2:weekly:2026-11-30:edge-support'
    );
    expect(redisKeys.weeklyContributions('2026-11-30')).toBe(
      'mycelium:v2:weekly:2026-11-30:user-contributions'
    );
    expect(redisKeys.stressReport('2026-11-30')).toBe(
      'mycelium:v2:weekly:2026-11-30:stress-report'
    );
    expect(redisKeys.contributionRequest('2026-11-30', 'req-123')).toBe(
      'mycelium:v2:weekly:2026-11-30:request:req-123'
    );
  });

  it('rejects empty or colon-injected key segments', () => {
    expect(() => redisKeys.dailyPlayer('2026-12-05', '')).toThrow();
    expect(() => redisKeys.dailyPlayer('2026-12-05', 'a:b')).toThrow();
    expect(() => redisKeys.weeklyColony('   ')).toThrow();
  });

  it('keeps bounded optimiser, leaderboard, and retention limits aligned with spec', () => {
    expect(MAX_COMMUNITY_CANDIDATES).toBe(12);
    expect(MAX_OPTIMIZER_SUBSETS).toBe(4096);
    expect(MAX_LEADERBOARD_ENTRIES).toBe(25);
    expect(PLAYER_RESULT_TTL_SECONDS).toBe(30 * 24 * 60 * 60);
    expect(WEEKLY_STATE_TTL_SECONDS).toBe(14 * 24 * 60 * 60);
  });
});
