import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect } from 'vitest';
import {
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
  demoWeeklyUniverse,
} from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import { describeContributionOutcome } from '../../shared/graph-utils';
import type { ContributionResponse } from '../../shared/types';
import { createBaseRedisWrapper } from '../repositories/redis-repository';
import {
  ContributionServiceError,
  checkContributionRequestState,
  claimWeeklyContributionSlot,
  contributeToWeeklyColony,
  recordPendingContributionAtomically,
  validateContributionPrerequisites,
} from './contribution-service';

const test = createDevvitTest();
const VALID_UUID = '11111111-1111-4111-8111-111111111111';
const OTHER_UUID = '22222222-2222-4222-8222-222222222222';

describe('contribution-service (BE-09)', () => {
  test('requires valid UUID, eligible weekly edge, and saved verified daily result (BE-09.1)', async () => {
    const repo = createBaseRedisWrapper(redis);

    // Invalid UUID rejected
    await expect(
      validateContributionPrerequisites({
        client: redis,
        userId: 't2_alice',
        challenge: demoDailyChallenge,
        universe: demoWeeklyUniverse,
        edgeId: 'e-a-t5',
        requestId: 'not-a-uuid',
      })
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_REQUEST' });

    // Ineligible edge rejected
    await expect(
      validateContributionPrerequisites({
        client: redis,
        userId: 't2_alice',
        challenge: demoDailyChallenge,
        universe: demoWeeklyUniverse,
        edgeId: 'e-a-t1', // in daily challenge, NOT in weekly universe candidateEdges
        requestId: VALID_UUID,
      })
    ).rejects.toMatchObject({ status: 422, code: 'INELIGIBLE_EDGE' });

    // Missing saved daily result rejected
    await expect(
      validateContributionPrerequisites({
        client: redis,
        userId: 't2_alice',
        challenge: demoDailyChallenge,
        universe: demoWeeklyUniverse,
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      })
    ).rejects.toBeInstanceOf(ContributionServiceError);

    // After saving verified result, prerequisite check passes
    await repo.savePlayerResult(demoDailyChallenge.date, {
      userId: 't2_alice',
      challengeId: demoDailyChallenge.id,
      selectedEdgeIds: DEMO_VALID_SELECTION,
      totalCost: 10,
      valid: true,
      submittedAt: 1796432400000,
    });

    await expect(
      validateContributionPrerequisites({
        client: redis,
        userId: 't2_alice',
        challenge: demoDailyChallenge,
        universe: demoWeeklyUniverse,
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      })
    ).resolves.toBeUndefined();
  });

  test('enforces at most one weekly contribution slot per user atomically (BE-09.2)', async () => {
    const claim1 = await claimWeeklyContributionSlot({
      client: redis,
      weekId: demoWeeklyUniverse.weekId,
      userId: 't2_alice',
      edgeId: 'e-a-t5',
      requestId: VALID_UUID,
    });
    expect(claim1).toBe('claimed');

    // Retrying same requestId succeeds as same-request
    const replay = await claimWeeklyContributionSlot({
      client: redis,
      weekId: demoWeeklyUniverse.weekId,
      userId: 't2_alice',
      edgeId: 'e-a-t5',
      requestId: VALID_UUID,
    });
    expect(replay).toBe('same-request');

    // Different requestId for same user in same week is rejected 409
    await expect(
      claimWeeklyContributionSlot({
        client: redis,
        weekId: demoWeeklyUniverse.weekId,
        userId: 't2_alice',
        edgeId: 'e-a-t4',
        requestId: OTHER_UUID,
      })
    ).rejects.toMatchObject({ status: 409, code: 'ALREADY_CONTRIBUTED' });

    // Distinct user in same week succeeds
    const bobClaim = await claimWeeklyContributionSlot({
      client: redis,
      weekId: demoWeeklyUniverse.weekId,
      userId: 't2_bob',
      edgeId: 'e-a-t4',
      requestId: OTHER_UUID,
    });
    expect(bobClaim).toBe('claimed');
  });

  test('detects completed replays and pending recovery state without double support (BE-09.3)', async () => {
    const weekId = demoWeeklyUniverse.weekId;
    expect(
      await checkContributionRequestState({
        client: redis,
        weekId,
        userId: 't2_alice',
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      })
    ).toEqual({ state: 'new' });

    await claimWeeklyContributionSlot({
      client: redis,
      weekId,
      userId: 't2_alice',
      edgeId: 'e-a-t5',
      requestId: VALID_UUID,
    });

    await redis.set(
      redisKeys.contributionRequest(weekId, VALID_UUID),
      JSON.stringify({
        status: 'pending',
        requestId: VALID_UUID,
        edgeId: 'e-a-t5',
        supportApplied: true,
      })
    );

    expect(
      await checkContributionRequestState({
        client: redis,
        weekId,
        userId: 't2_alice',
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      })
    ).toEqual({ state: 'pending', supportApplied: true });

    const savedResponse: ContributionResponse = {
      accepted: true,
      edgeId: 'e-a-t5',
      contributionCount: 1,
      selectedGraphChanged: true,
      vulnerabilityBefore: 2,
      vulnerabilityAfter: 1,
      colonyVersion: 2,
      status: 'completed',
    };
    await redis.set(
      redisKeys.contributionRequest(weekId, VALID_UUID),
      JSON.stringify({
        status: 'completed',
        requestId: VALID_UUID,
        edgeId: 'e-a-t5',
        finalResponse: savedResponse,
      })
    );

    expect(
      await checkContributionRequestState({
        client: redis,
        weekId,
        userId: 't2_alice',
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      })
    ).toEqual({ state: 'completed', response: savedResponse });

    // Cross-user replay of the same requestId is rejected
    await expect(
      checkContributionRequestState({
        client: redis,
        weekId,
        userId: 't2_bob',
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      })
    ).rejects.toMatchObject({ status: 409, code: 'ALREADY_CONTRIBUTED' });
  });

  test('executes atomic contribution transaction once and recovers pending requests without double increment (BE-09.4)', async () => {
    const repo = createBaseRedisWrapper(redis);
    await repo.savePlayerResult(demoDailyChallenge.date, {
      userId: 't2_alice',
      challengeId: demoDailyChallenge.id,
      selectedEdgeIds: DEMO_VALID_SELECTION,
      totalCost: 10,
      valid: true,
      submittedAt: 1796432400000,
    });

    // Two concurrent different-UUID calls from the same user: exactly one succeeds
    const [r1, r2] = await Promise.allSettled([
      recordPendingContributionAtomically({
        client: redis,
        challenge: demoDailyChallenge,
        universe: demoWeeklyUniverse,
        userId: 't2_alice',
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      }),
      recordPendingContributionAtomically({
        client: redis,
        challenge: demoDailyChallenge,
        universe: demoWeeklyUniverse,
        userId: 't2_alice',
        edgeId: 'e-a-t4',
        requestId: OTHER_UUID,
      }),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const winnerEdge =
      r1.status === 'fulfilled' ? 'e-a-t5' : 'e-a-t4';
    const winnerUuid =
      r1.status === 'fulfilled' ? VALID_UUID : OTHER_UUID;
    expect(
      await redis.hGet(
        redisKeys.edgeSupport(demoWeeklyUniverse.weekId),
        winnerEdge
      )
    ).toBe('1');

    // Replaying the pending winner requestId recovers cleanly with zero double increment
    const recovery = await recordPendingContributionAtomically({
      client: redis,
      challenge: demoDailyChallenge,
      universe: demoWeeklyUniverse,
      userId: 't2_alice',
      edgeId: winnerEdge,
      requestId: winnerUuid,
    });
    expect(recovery).toEqual({
      kind: 'ready-for-recompute',
      contributionCount: 1,
    });
    expect(
      await redis.hGet(
        redisKeys.edgeSupport(demoWeeklyUniverse.weekId),
        winnerEdge
      )
    ).toBe('1');
  });

  test('never double-increments when identical requestId fires concurrently (BE-09.4)', async () => {
    const repo = createBaseRedisWrapper(redis);
    await repo.savePlayerResult(demoDailyChallenge.date, {
      userId: 't2_carol',
      challengeId: demoDailyChallenge.id,
      selectedEdgeIds: DEMO_VALID_SELECTION,
      totalCost: 10,
      valid: true,
      submittedAt: 1796432400000,
    });

    const [a, b] = await Promise.all([
      recordPendingContributionAtomically({
        client: redis,
        challenge: demoDailyChallenge,
        universe: demoWeeklyUniverse,
        userId: 't2_carol',
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      }),
      recordPendingContributionAtomically({
        client: redis,
        challenge: demoDailyChallenge,
        universe: demoWeeklyUniverse,
        userId: 't2_carol',
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
      }),
    ]);

    expect(a.kind).toBe('ready-for-recompute');
    expect(b.kind).toBe('ready-for-recompute');
    expect(
      await redis.hGet(redisKeys.edgeSupport(demoWeeklyUniverse.weekId), 'e-a-t5')
    ).toBe('1');
  });

  test('recomputes colony outside transaction, persists final idempotent outcome, and replays unchanged (BE-09.5)', async () => {
    const repo = createBaseRedisWrapper(redis);
    await repo.savePlayerResult(demoDailyChallenge.date, {
      userId: 't2_alice',
      challengeId: demoDailyChallenge.id,
      selectedEdgeIds: DEMO_VALID_SELECTION,
      totalCost: 10,
      valid: true,
      submittedAt: 1796432400000,
    });

    const first = await contributeToWeeklyColony({
      client: redis,
      challenge: demoDailyChallenge,
      universe: demoWeeklyUniverse,
      userId: 't2_alice',
      edgeId: 'e-a-t5',
      requestId: VALID_UUID,
      seededStateDefault: true,
    });

    expect(first).toEqual({
      accepted: true,
      edgeId: 'e-a-t5',
      contributionCount: 1,
      selectedGraphChanged: true,
      vulnerabilityBefore: 2,
      vulnerabilityAfter: 1,
      colonyVersion: 2,
      status: 'completed',
    });

    // Replay returns exact saved response with zero mutation
    const replay = await contributeToWeeklyColony({
      client: redis,
      challenge: demoDailyChallenge,
      universe: demoWeeklyUniverse,
      userId: 't2_alice',
      edgeId: 'e-a-t5',
      requestId: VALID_UUID,
      seededStateDefault: true,
    });
    expect(replay).toEqual(first);
    expect(describeContributionOutcome(first).kind).toBe('vulnerability-improved');

    // Second distinct user reinforcing the already-selected edge yields support-only
    await repo.savePlayerResult(demoDailyChallenge.date, {
      userId: 't2_bob',
      challengeId: demoDailyChallenge.id,
      selectedEdgeIds: DEMO_VALID_SELECTION,
      totalCost: 10,
      valid: true,
      submittedAt: 1796432400100,
    });
    const secondUser = await contributeToWeeklyColony({
      client: redis,
      challenge: demoDailyChallenge,
      universe: demoWeeklyUniverse,
      userId: 't2_bob',
      edgeId: 'e-a-t5',
      requestId: OTHER_UUID,
      seededStateDefault: true,
    });
    expect(secondUser).toEqual({
      accepted: true,
      edgeId: 'e-a-t5',
      contributionCount: 2,
      selectedGraphChanged: false,
      vulnerabilityBefore: 1,
      vulnerabilityAfter: 1,
      colonyVersion: 3,
      status: 'completed',
    });
    expect(describeContributionOutcome(secondUser).kind).toBe('support-only');
  });
});
