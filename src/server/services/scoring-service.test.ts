import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect, it } from 'vitest';
import {
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
} from '../../challenges/fixtures/demo-fixture';
import { createBaseRedisWrapper } from '../repositories/redis-repository';
import {
  type ComparableSubmission,
  compareValidatedResults,
  countActiveEdges,
  createScoringService,
  encodeLeaderboardScore,
  isBetterThanExisting,
  toLeaderboardEntries,
} from './scoring-service';

const devvitTest = createDevvitTest();

describe('scoring-service comparator (BE-06.1)', () => {
  it('orders by lowest cost, then lower edge count, then earlier timestamp, then userId', () => {
    const entries: ComparableSubmission[] = [
      { userId: 'u-b', totalCost: 10, edgeCount: 13, submittedAt: 1000 },
      { userId: 'u-a', totalCost: 10, edgeCount: 13, submittedAt: 1000 },
      { userId: 'u-early', totalCost: 10, edgeCount: 13, submittedAt: 500 },
      { userId: 'u-fewer', totalCost: 10, edgeCount: 12, submittedAt: 9000 },
      { userId: 'u-cheaper', totalCost: 9, edgeCount: 15, submittedAt: 9999 },
    ];

    const sorted = [...entries].sort(compareValidatedResults);
    expect(sorted.map((e) => e.userId)).toEqual([
      'u-cheaper',
      'u-fewer',
      'u-early',
      'u-a',
      'u-b',
    ]);
  });

  it('counts active edges consistently including mandatory seed edges and preserves earlier ties', () => {
    expect(countActiveEdges(demoDailyChallenge, ['e-a-t1', 'e-b-t1'])).toBe(
      demoDailyChallenge.seedEdges.length + 2
    );

    expect(
      isBetterThanExisting(
        { totalCost: 9, edgeCount: 12 },
        { totalCost: 10, edgeCount: 12 }
      )
    ).toBe(true);
    expect(
      isBetterThanExisting(
        { totalCost: 10, edgeCount: 11 },
        { totalCost: 10, edgeCount: 12 }
      )
    ).toBe(true);
    expect(
      isBetterThanExisting(
        { totalCost: 10, edgeCount: 12 },
        { totalCost: 10, edgeCount: 12 }
      )
    ).toBe(false);
    expect(isBetterThanExisting({ totalCost: 10, edgeCount: 12 }, null)).toBe(
      true
    );
  });

  it('encodes exact safe integer ZSET scores matching comparator order and strips userIds (BE-06.2)', () => {
    const challengeDate = '2026-12-05';
    const baseMs = Date.parse('2026-12-05T12:00:00.000Z');
    const items: ComparableSubmission[] = [
      { userId: 't2_late', totalCost: 10, edgeCount: 13, submittedAt: baseMs + 5000 },
      { userId: 't2_early', totalCost: 10, edgeCount: 13, submittedAt: baseMs + 1000 },
      { userId: 't2_fewer', totalCost: 10, edgeCount: 12, submittedAt: baseMs + 9000 },
      { userId: 't2_best', totalCost: 9, edgeCount: 14, submittedAt: baseMs + 99000 },
    ];

    const scores = items.map((item) => ({
      userId: item.userId,
      score: encodeLeaderboardScore({
        totalCost: item.totalCost,
        edgeCount: item.edgeCount,
        submittedAt: item.submittedAt,
        challengeDate,
      }),
    }));

    for (const s of scores) {
      expect(Number.isSafeInteger(s.score)).toBe(true);
    }

    const byScore = [...scores].sort((a, b) => a.score - b.score).map((s) => s.userId);
    const byComparator = [...items].sort(compareValidatedResults).map((s) => s.userId);
    expect(byScore).toEqual(byComparator);

    const publicEntries = toLeaderboardEntries(items, 't2_early', 25);
    expect(publicEntries).toHaveLength(4);
    expect(publicEntries[2]).toEqual({
      rank: 3,
      playerLabel: 'You',
      totalCost: 10,
      edgeCount: 13,
      submittedAt: baseMs + 1000,
      isCurrentUser: true,
    });
    expect(JSON.stringify(publicEntries)).not.toContain('t2_');
  });

  devvitTest(
    'retains best valid result per user per day and never ranks worse or equal later submissions (BE-06.3)',
    async () => {
      let nowMs = Date.parse('2026-12-05T10:00:00.000Z');
      const repo = createBaseRedisWrapper(redis);
      const service = createScoringService(repo, () => new Date(nowMs));

      const higherCostBoard = {
        ...demoDailyChallenge,
        individualBudget: 12,
      };
      const first = await service.saveBest({
        userId: 't2_alice',
        challenge: higherCostBoard,
        checked: {
          valid: true,
          totalCost: 10,
          selectedEdgeIds: DEMO_VALID_SELECTION,
        },
      });
      expect(first.improved).toBe(true);
      expect(first.rank).toBe(1);
      expect(first.saved.totalCost).toBe(10);

      // Same cost submitted later must retain earlier timestamp and NOT overwrite
      nowMs += 60_000;
      const sameLater = await service.saveBest({
        userId: 't2_alice',
        challenge: higherCostBoard,
        checked: {
          valid: true,
          totalCost: 10,
          selectedEdgeIds: DEMO_VALID_SELECTION,
        },
      });
      expect(sameLater.improved).toBe(false);
      expect(sameLater.saved.submittedAt).toBe(first.saved.submittedAt);

      // Strictly better cost improves saved result and rank
      nowMs += 60_000;
      const improved = await service.saveBest({
        userId: 't2_alice',
        challenge: higherCostBoard,
        checked: {
          valid: true,
          totalCost: 9,
          selectedEdgeIds: DEMO_VALID_SELECTION.slice(0, 9),
        },
      });
      expect(improved.improved).toBe(true);
      expect(improved.saved.totalCost).toBe(9);
      expect(improved.bestCost).toBe(9);

      // Worse cost later must NOT overwrite cost 9
      nowMs += 60_000;
      const worse = await service.saveBest({
        userId: 't2_alice',
        challenge: higherCostBoard,
        checked: {
          valid: true,
          totalCost: 11,
          selectedEdgeIds: DEMO_VALID_SELECTION,
        },
      });
      expect(worse.improved).toBe(false);
      expect(worse.saved.totalCost).toBe(9);

      // Invalid submission throws and never ranks
      await expect(
        service.saveBest({
          userId: 't2_bob',
          challenge: higherCostBoard,
          checked: { valid: false, reason: 'over-budget', totalCost: 99 },
        })
      ).rejects.toThrow();

      const board = await service.getLeaderboard({
        challenge: higherCostBoard,
        currentUserId: 't2_alice',
      });
      expect(board.entries).toHaveLength(1);
      expect(board.entries[0]?.totalCost).toBe(9);
      expect(board.currentUserRank).toBe(1);
    }
  );
});
