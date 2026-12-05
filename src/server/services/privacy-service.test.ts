import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect } from 'vitest';
import {
  DEMO_VALID_SELECTION,
  demoDailyChallenge,
  demoWeeklyUniverse,
} from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import { createApp } from '../app';
import {
  IDENTITY_STORAGE_INVENTORY,
  RETENTION_POLICY,
  purgeUserData,
  purgeUserWeeklyIdentity,
  verifyUserKeyRetentionTTLs,
} from './privacy-service';

const test = createDevvitTest();

describe('Privacy, retention & account deletion service (BE-13)', () => {
  test('BE-13.1 & BE-13.2 stores minimal userId only with bounded 30d/14d TTLs and zero leaks in public APIs', async () => {
    const userId = 't2_privacy_alice';
    const otherUserId = 't2_privacy_bob';
    const logs: string[] = [];
    let currentUser: string | undefined = userId;
    const now = new Date('2026-12-05T12:00:00.000Z');

    const app = createApp({
      client: redis,
      clock: () => now,
      readIdentity: () => currentUser,
      logSink: (entry) => logs.push(JSON.stringify(entry)),
    });

    const submitRes = await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });
    expect(submitRes.status).toBe(200);
    expect(await submitRes.text()).not.toContain(userId);

    const contribRes = await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({
        edgeId: 'e-a-t5',
        requestId: '44444444-4444-4444-8444-444444444444',
      }),
    });
    expect(contribRes.status).toBe(200);

    // Public endpoints & logs never expose raw Reddit userId
    currentUser = otherUserId;
    const colonyRes = await app.request('/api/community/colony');
    expect(await colonyRes.text()).not.toContain(userId);
    const boardRes = await app.request('/api/leaderboard');
    const boardText = await boardRes.text();
    expect(boardText).not.toContain(userId);
    expect(boardText).not.toContain(otherUserId);
    expect(logs.join('\n')).not.toContain(userId);
    expect(logs.join('\n')).not.toContain(otherUserId);

    // Retention bounds verified on all user-identifying Redis keys
    const checks = await verifyUserKeyRetentionTTLs(redis, {
      userId,
      date: demoDailyChallenge.date,
      weekId: demoWeeklyUniverse.weekId,
    });
    expect(checks.every((c) => c.exists && c.withinPolicyBounds)).toBe(true);
    expect(RETENTION_POLICY.dailyMaxRetentionDays).toBe(30);
    expect(RETENTION_POLICY.weeklyMaxRetentionDays).toBe(14);
    expect(IDENTITY_STORAGE_INVENTORY.accountDeletionMechanism.devvitConfigTriggerSupportedInSdk).toBe(
      false
    );
  });

  test('BE-13.3 & BE-13.4 purgeUserData erases user identity across daily/weekly keys while preserving anonymous colony aggregates', async () => {
    const targetUser = 't2_delete_me';
    const retainedUser = 't2_keep_me';
    const now = new Date('2026-12-05T12:00:00.000Z');
    let activeUser: string | undefined = targetUser;

    const app = createApp({
      client: redis,
      clock: () => now,
      readIdentity: () => activeUser,
      logSink: () => undefined,
    });

    // Target user submits daily score and contributes to weekly colony
    expect(
      (
        await app.request('/api/game/submit', {
          method: 'POST',
          body: JSON.stringify({
            challengeId: demoDailyChallenge.id,
            selectedEdgeIds: DEMO_VALID_SELECTION,
          }),
        })
      ).status
    ).toBe(200);
    expect(
      (
        await app.request('/api/community/contribute', {
          method: 'POST',
          body: JSON.stringify({
            edgeId: 'e-a-t5',
            requestId: '55555555-5555-4555-8555-555555555555',
          }),
        })
      ).status
    ).toBe(200);

    // Second user also submits and contributes
    activeUser = retainedUser;
    await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({
        challengeId: demoDailyChallenge.id,
        selectedEdgeIds: DEMO_VALID_SELECTION,
      }),
    });
    await app.request('/api/community/contribute', {
      method: 'POST',
      body: JSON.stringify({
        edgeId: 'e-a-t4',
        requestId: '66666666-6666-4666-8666-666666666666',
      }),
    });

    const colonyBeforePurge = await (await app.request('/api/community/colony')).json();

    // Purge targetUser completely
    const purged = await purgeUserData(redis, {
      userId: targetUser,
      clock: () => now,
    });
    expect(purged.userIdRemoved).toBe(true);
    expect(purged.clearedDailyResultDates).toContain(demoDailyChallenge.date);
    expect(purged.clearedLeaderboardDates).toContain(demoDailyChallenge.date);
    expect(purged.clearedWeeklyContributionWeeks).toContain(demoWeeklyUniverse.weekId);
    expect(purged.preservedAnonymousAggregates).toBe(true);

    // Target user's personal records & weekly identity mapping are gone
    expect(
      await redis.get(redisKeys.dailyPlayer(demoDailyChallenge.date, targetUser))
    ).toBeUndefined();
    expect(
      await redis.zRank(redisKeys.dailyLeaderboard(demoDailyChallenge.date), targetUser)
    ).toBeUndefined();
    expect(
      await redis.hGet(redisKeys.weeklyContributions(demoWeeklyUniverse.weekId), targetUser)
    ).toBeUndefined();

    // Retained user & anonymous community aggregates remain intact
    expect(
      await redis.get(redisKeys.dailyPlayer(demoDailyChallenge.date, retainedUser))
    ).toBeDefined();
    const retainedContributionRaw = await redis.hGet(
      redisKeys.weeklyContributions(demoWeeklyUniverse.weekId),
      retainedUser
    );
    expect(retainedContributionRaw).toBeDefined();
    expect(JSON.parse(retainedContributionRaw ?? '{}')).toEqual({
      edgeId: 'e-a-t4',
      requestId: '66666666-6666-4666-8666-666666666666',
    });

    const colonyAfterPurge = await (await app.request('/api/community/colony')).json();
    expect(colonyAfterPurge.supportCounts).toEqual(colonyBeforePurge.supportCounts);
    expect(colonyAfterPurge.colony).toEqual(colonyBeforePurge.colony);
    expect(colonyAfterPurge.vulnerability).toEqual(colonyBeforePurge.vulnerability);

    // purgeUserWeeklyIdentity is idempotent if re-run
    const secondWeeklyPurge = await purgeUserWeeklyIdentity(
      redis,
      targetUser,
      [demoWeeklyUniverse.weekId]
    );
    expect(secondWeeklyPurge).toEqual([]);
  });
});
