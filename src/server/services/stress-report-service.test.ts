import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect, it } from 'vitest';
import { demoWeeklyUniverse } from '../../challenges/fixtures/demo-fixture';
import { redisKeys } from '../../shared/constants';
import { createBaseRedisWrapper } from '../repositories/redis-repository';
import { recomputeAndCommitColony } from './community-optimizer';
import {
  buildStressTestReport,
  getOrGenerateStressReport,
  summarizeStressReport,
} from './stress-report-service';

const devvitTest = createDevvitTest();

describe('stress-report-service (BE-11)', () => {
  it('generates exact failure-by-failure report matching colony state (BE-11.1)', () => {
    const initialReport = buildStressTestReport(demoWeeklyUniverse, {
      weekId: demoWeeklyUniverse.weekId,
      weeklyUniverseId: demoWeeklyUniverse.id,
      selectedEdgeIds: [],
      communityBudget: demoWeeklyUniverse.communityBudget,
      version: 1,
    });
    expect(initialReport).toEqual({
      weekId: '2026-11-30',
      colonyVersion: 1,
      vulnerability: 2,
      tests: [
        { removedEdgeId: 'e-b-t4', disconnectedTargets: ['T4'] },
        { removedEdgeId: 'e-b-t5', disconnectedTargets: ['T5'] },
      ],
    });

    const reinforcedReport = buildStressTestReport(demoWeeklyUniverse, {
      weekId: demoWeeklyUniverse.weekId,
      weeklyUniverseId: demoWeeklyUniverse.id,
      selectedEdgeIds: ['e-a-t5'],
      communityBudget: demoWeeklyUniverse.communityBudget,
      version: 2,
    });
    expect(reinforcedReport).toEqual({
      weekId: '2026-11-30',
      colonyVersion: 2,
      vulnerability: 1,
      tests: [{ removedEdgeId: 'e-b-t4', disconnectedTargets: ['T4'] }],
    });
  });

  devvitTest(
    'persists derived stress report and refreshes automatically when colony version advances (BE-11.2)',
    async () => {
      const initial = await getOrGenerateStressReport(redis, demoWeeklyUniverse, {
        seededStateDefault: true,
      });
      expect(initial.colonyVersion).toBe(1);
      expect(initial.vulnerability).toBe(2);

      const repo = createBaseRedisWrapper(redis);
      expect(await repo.getStressReport(demoWeeklyUniverse.weekId)).toEqual(
        initial
      );

      // Advance colony to version 2 via edge support
      await redis.hIncrBy(
        redisKeys.edgeSupport(demoWeeklyUniverse.weekId),
        'e-a-t5',
        1
      );
      await recomputeAndCommitColony(redis, demoWeeklyUniverse, {
        seededStateDefault: true,
      });

      const refreshed = await getOrGenerateStressReport(
        redis,
        demoWeeklyUniverse,
        { seededStateDefault: true }
      );
      expect(refreshed.colonyVersion).toBe(2);
      expect(refreshed.vulnerability).toBe(1);
      expect(refreshed.tests).toEqual([
        { removedEdgeId: 'e-b-t4', disconnectedTargets: ['T4'] },
      ]);
    }
  );

  it('summarizes vulnerable vs zero-vulnerability weekly colonies clearly (BE-11.3)', () => {
    const partialReport = buildStressTestReport(demoWeeklyUniverse, {
      weekId: demoWeeklyUniverse.weekId,
      weeklyUniverseId: demoWeeklyUniverse.id,
      selectedEdgeIds: ['e-a-t5'],
      communityBudget: 9,
      version: 2,
    });
    const partialSummary = summarizeStressReport(
      demoWeeklyUniverse,
      partialReport
    );
    expect(partialSummary.status).toBe('vulnerable');
    expect(partialSummary.failingEdgeCount).toBe(1);
    expect(partialSummary.vulnerableTargets).toEqual(['T4']);
    expect(partialSummary.survivingTargets).toEqual(['T1', 'T2', 'T3', 'T5']);

    const fullReport = buildStressTestReport(demoWeeklyUniverse, {
      weekId: demoWeeklyUniverse.weekId,
      weeklyUniverseId: demoWeeklyUniverse.id,
      selectedEdgeIds: ['e-a-t4', 'e-a-t5'],
      communityBudget: 10,
      version: 3,
    });
    const fullSummary = summarizeStressReport(demoWeeklyUniverse, fullReport);
    expect(fullSummary.status).toBe('resilient');
    expect(fullSummary.vulnerability).toBe(0);
    expect(fullSummary.vulnerableTargets).toEqual([]);
    expect(fullSummary.survivingTargets).toHaveLength(5);
  });
});
