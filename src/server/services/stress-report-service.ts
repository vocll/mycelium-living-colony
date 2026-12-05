import { summarizeStressReport } from '../../shared/graph-utils';
import type {
  StressTestResponse,
  WeeklyColony,
  WeeklyUniverse,
} from '../../shared/types';
import {
  type RedisClientLike,
  createBaseRedisWrapper,
} from '../repositories/redis-repository';
import { loadColonySnapshot } from './community-optimizer';
import {
  analyzeEdgeFailures,
  calculateVulnerability,
} from './resilience-engine';

export { summarizeStressReport };

/**
 * Generates an authoritative failure-by-failure stress report matching the
 * exact versioned colony edge selection.
 */
export const buildStressTestReport = (
  universe: WeeklyUniverse,
  colony: WeeklyColony
): StressTestResponse => {
  const selectedSet = new Set(colony.selectedEdgeIds);
  const selectedEdges = universe.candidateEdges.filter((edge) =>
    selectedSet.has(edge.id)
  );
  const activeEdges = [...universe.seedEdges, ...selectedEdges];
  const tests = analyzeEdgeFailures(
    universe.nodes,
    activeEdges,
    universe.sourceNode,
    universe.criticalTargets
  );
  const vulnerability = calculateVulnerability(
    universe.nodes,
    activeEdges,
    universe.sourceNode,
    universe.criticalTargets
  );

  return {
    weekId: colony.weekId,
    colonyVersion: colony.version,
    vulnerability,
    tests,
  };
};

/**
 * Loads the persisted stress report if its colonyVersion matches the live
 * weekly colony; otherwise regenerates and persists an up-to-date report.
 */
export const getOrGenerateStressReport = async (
  client: RedisClientLike,
  universe: WeeklyUniverse,
  options: { seededStateDefault?: boolean } = {}
): Promise<StressTestResponse> => {
  const snapshot = await loadColonySnapshot(
    client,
    universe,
    options.seededStateDefault ?? false
  );
  const repo = createBaseRedisWrapper(client);
  const cached = await repo.getStressReport(universe.weekId);

  if (
    cached &&
    cached.weekId === snapshot.colony.weekId &&
    cached.colonyVersion === snapshot.colony.version
  ) {
    return cached;
  }

  const fresh = buildStressTestReport(universe, snapshot.colony);
  await repo.saveStressReport(fresh);
  return fresh;
};
