import {
  MAX_COMMUNITY_CANDIDATES,
  REDIS_TX_MAX_RETRIES,
  WEEKLY_STATE_TTL_SECONDS,
  redisKeys,
} from '../../shared/constants';
import type {
  NetworkEdge,
  OptimizerResult,
  WeeklyUniverse,
} from '../../shared/types';
import {
  type RedisClientLike,
  RedisConflictError,
  type StoredWeeklyColony,
  parseColonyHash,
  runWatchedTransaction,
} from '../repositories/redis-repository';
import {
  allTargetsReachable,
  calculateVulnerability,
} from './resilience-engine';

/**
 * Builds the deterministic initial state for a weekly colony before any
 * optional community reinforcements have been selected.
 */
export const createInitialColonyState = (
  universe: WeeklyUniverse,
  seededState = false
): StoredWeeklyColony => {
  return {
    weekId: universe.weekId,
    weeklyUniverseId: universe.id,
    selectedEdgeIds: [],
    communityBudget: universe.communityBudget,
    version: 1,
    seededState,
  };
};

/**
 * Ensures the weekly colony exists in Redis, initializing it atomically at
 * version 1 if absent without overwriting an existing colony state.
 */
export const ensureWeeklyColonyInitialized = async (
  client: RedisClientLike,
  universe: WeeklyUniverse,
  seededState = false
): Promise<StoredWeeklyColony> => {
  const key = redisKeys.weeklyColony(universe.weekId);
  const existingHash = await client.hGetAll(key);
  const existing = parseColonyHash(universe.weekId, existingHash);
  if (existing) {
    return existing;
  }

  const initial = createInitialColonyState(universe, seededState);
  return await runWatchedTransaction(client, [key], async (tx) => {
    const currentHash = await client.hGetAll(key);
    const current = parseColonyHash(universe.weekId, currentHash);
    if (current) {
      return { commit: false, value: current };
    }
    await tx.multi();
    await tx.hSet(key, {
      weeklyUniverseId: initial.weeklyUniverseId,
      selectedEdgeIds: JSON.stringify(initial.selectedEdgeIds),
      communityBudget: String(initial.communityBudget),
      version: String(initial.version),
      seededState: initial.seededState ? 'true' : 'false',
    });
    await tx.expire(key, WEEKLY_STATE_TTL_SECONDS);
    return {
      commit: true,
      buildResult: () => ({ ok: true, value: initial }),
    };
  });
};

/**
 * Enumerates all affordable, baseline-connected subsets among at most 12
 * eligible weekly reinforcement candidates (at most 4,096 subsets).
 */
export const enumerateFeasibleColonySubsets = (
  universe: WeeklyUniverse,
  support: Record<string, number>
): OptimizerResult[] => {
  const candidates = universe.candidateEdges.filter(
    (edge) => edge.eligibleForCommunity === true
  );
  if (candidates.length > MAX_COMMUNITY_CANDIDATES) {
    throw new Error(
      `Maximum ${MAX_COMMUNITY_CANDIDATES} community candidates allowed`
    );
  }

  const seedCost = universe.seedEdges.reduce((sum, edge) => sum + edge.cost, 0);
  if (seedCost > universe.communityBudget) {
    throw new Error('Seed graph exceeds community budget');
  }

  const feasible: OptimizerResult[] = [];
  const subsetCount = 1 << candidates.length;

  for (let mask = 0; mask < subsetCount; mask++) {
    const selected: NetworkEdge[] = [];
    let cost = seedCost;
    let totalSupport = 0;

    for (let i = 0; i < candidates.length; i++) {
      if ((mask & (1 << i)) === 0) continue;
      const edge = candidates[i];
      if (!edge) continue;
      cost += edge.cost;
      if (cost > universe.communityBudget) break;
      selected.push(edge);
      totalSupport += support[edge.id] ?? 0;
    }

    if (cost > universe.communityBudget) continue;

    const active = [...universe.seedEdges, ...selected];
    if (
      !allTargetsReachable(
        universe.nodes,
        active,
        universe.sourceNode,
        universe.criticalTargets
      )
    ) {
      continue;
    }

    feasible.push({
      selectedEdgeIds: selected.map((edge) => edge.id).sort(),
      vulnerability: calculateVulnerability(
        universe.nodes,
        active,
        universe.sourceNode,
        universe.criticalTargets
      ),
      totalCost: cost,
      totalSupport,
    });
  }

  return feasible;
};

/**
 * Lexicographic optimiser comparison:
 * 1. Lowest vulnerability V(G)
 * 2. Highest total community support among selected eligible candidates
 * 3. Lowest total cost
 * 4. Lexically sorted selected edge IDs
 */
export const compareOptimizerResults = (
  a: OptimizerResult,
  b: OptimizerResult
): number => {
  if (a.vulnerability !== b.vulnerability) {
    return a.vulnerability - b.vulnerability;
  }
  if (a.totalSupport !== b.totalSupport) {
    return b.totalSupport - a.totalSupport;
  }
  if (a.totalCost !== b.totalCost) {
    return a.totalCost - b.totalCost;
  }
  return [...a.selectedEdgeIds]
    .sort()
    .join(',')
    .localeCompare([...b.selectedEdgeIds].sort().join(','));
};

/**
 * Deterministic bounded community optimiser (<= 12 eligible candidates,
 * at most 4,096 subsets). Must execute outside Redis transactions.
 */
export const optimizeColony = (
  universe: WeeklyUniverse,
  support: Record<string, number>
): OptimizerResult => {
  const feasible = enumerateFeasibleColonySubsets(universe, support);
  let best: OptimizerResult | null = null;
  for (const candidate of feasible) {
    if (!best || compareOptimizerResults(candidate, best) < 0) {
      best = candidate;
    }
  }
  if (!best) {
    throw new Error('No feasible colony configuration');
  }
  return best;
};

/**
 * Deterministic fallback optimiser (Section 3.9): orders eligible community
 * candidates by highest support, then lowest cost, then lexical edge ID,
 * selects greedily under the community budget, and computes actual V(G).
 */
export const optimizeColonyFallback = (
  universe: WeeklyUniverse,
  support: Record<string, number>
): OptimizerResult => {
  const candidates = universe.candidateEdges
    .filter((edge) => edge.eligibleForCommunity === true)
    .slice()
    .sort((a, b) => {
      const supA = support[a.id] ?? 0;
      const supB = support[b.id] ?? 0;
      if (supA !== supB) return supB - supA;
      if (a.cost !== b.cost) return a.cost - b.cost;
      return a.id.localeCompare(b.id);
    });

  let cost = universe.seedEdges.reduce((sum, edge) => sum + edge.cost, 0);
  if (cost > universe.communityBudget) {
    throw new Error('Seed graph exceeds community budget');
  }

  const selected: NetworkEdge[] = [];
  let totalSupport = 0;

  for (const edge of candidates) {
    if (cost + edge.cost <= universe.communityBudget) {
      selected.push(edge);
      cost += edge.cost;
      totalSupport += support[edge.id] ?? 0;
    }
  }

  const active = [...universe.seedEdges, ...selected];
  if (
    !allTargetsReachable(
      universe.nodes,
      active,
      universe.sourceNode,
      universe.criticalTargets
    )
  ) {
    throw new Error('No feasible colony configuration');
  }

  return {
    selectedEdgeIds: selected.map((edge) => edge.id).sort(),
    vulnerability: calculateVulnerability(
      universe.nodes,
      active,
      universe.sourceNode,
      universe.criticalTargets
    ),
    totalCost: cost,
    totalSupport,
  };
};

export type ColonySnapshot = {
  colony: StoredWeeklyColony;
  supportCounts: Record<string, number>;
  vulnerability: number;
  version: number;
};

export const parseSupportHash = (
  hash: Record<string, string>
): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const [edgeId, rawCount] of Object.entries(hash)) {
    const parsed = Number(rawCount);
    if (Number.isInteger(parsed) && parsed >= 0) {
      counts[edgeId] = parsed;
    }
  }
  return counts;
};

export const computeColonyVulnerability = (
  universe: WeeklyUniverse,
  selectedEdgeIds: string[]
): number => {
  const selectedSet = new Set(selectedEdgeIds);
  const selectedEdges = universe.candidateEdges.filter((edge) =>
    selectedSet.has(edge.id)
  );
  return calculateVulnerability(
    universe.nodes,
    [...universe.seedEdges, ...selectedEdges],
    universe.sourceNode,
    universe.criticalTargets
  );
};

/**
 * Loads an authoritative versioned snapshot of the weekly colony and its
 * edge support counters alongside freshly computed V(G) vulnerability.
 */
export const loadColonySnapshot = async (
  client: RedisClientLike,
  universe: WeeklyUniverse,
  seededStateDefault = false
): Promise<ColonySnapshot> => {
  const colony = await ensureWeeklyColonyInitialized(
    client,
    universe,
    seededStateDefault
  );
  const supportHash = await client.hGetAll(redisKeys.edgeSupport(universe.weekId));
  const supportCounts = parseSupportHash(supportHash);
  const vulnerability = computeColonyVulnerability(
    universe,
    colony.selectedEdgeIds
  );
  return {
    colony,
    supportCounts,
    vulnerability,
    version: colony.version,
  };
};

const sameSupportMap = (
  a: Record<string, number>,
  b: Record<string, number>
): boolean => {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key, idx) => key === keysB[idx] && a[key] === b[key]);
};

export type ColonyCommitResult = {
  colony: StoredWeeklyColony;
  vulnerabilityBefore: number;
  vulnerabilityAfter: number;
  selectedGraphChanged: boolean;
  optimizerResult: OptimizerResult;
};

/**
 * Commits an optimiser result computed outside the Redis transaction only if
 * the watched colony version and support counts still match the snapshot.
 */
export const commitOptimizedColonySnapshot = async (
  client: RedisClientLike,
  universe: WeeklyUniverse,
  snapshot: ColonySnapshot,
  optimized: OptimizerResult
): Promise<ColonyCommitResult> => {
  const colonyKey = redisKeys.weeklyColony(universe.weekId);
  const supportKey = redisKeys.edgeSupport(universe.weekId);

  const nextSelected = [...optimized.selectedEdgeIds].sort();
  const prevSelected = [...snapshot.colony.selectedEdgeIds].sort();
  const selectedGraphChanged =
    prevSelected.join(',') !== nextSelected.join(',');
  const nextColony: StoredWeeklyColony = {
    weekId: universe.weekId,
    weeklyUniverseId: universe.id,
    selectedEdgeIds: nextSelected,
    communityBudget: universe.communityBudget,
    version: snapshot.version + 1,
    seededState: snapshot.colony.seededState,
  };

  return await runWatchedTransaction(
    client,
    [colonyKey, supportKey],
    async (tx) => {
      const [liveHash, liveSupportHash] = await Promise.all([
        client.hGetAll(colonyKey),
        client.hGetAll(supportKey),
      ]);
      const liveColony = parseColonyHash(universe.weekId, liveHash);
      const liveSupport = parseSupportHash(liveSupportHash);

      if (
        !liveColony ||
        liveColony.version !== snapshot.version ||
        !sameSupportMap(liveSupport, snapshot.supportCounts)
      ) {
        throw new RedisConflictError(
          `Stale colony snapshot (expected v${snapshot.version}, live v${liveColony?.version ?? 'missing'})`
        );
      }

      await tx.multi();
      await tx.hSet(colonyKey, {
        weeklyUniverseId: nextColony.weeklyUniverseId,
        selectedEdgeIds: JSON.stringify(nextColony.selectedEdgeIds),
        communityBudget: String(nextColony.communityBudget),
        version: String(nextColony.version),
        seededState: nextColony.seededState ? 'true' : 'false',
      });
      await tx.expire(colonyKey, WEEKLY_STATE_TTL_SECONDS);

      return {
        commit: true,
        buildResult: () => ({
          ok: true,
          value: {
            colony: nextColony,
            vulnerabilityBefore: snapshot.vulnerability,
            vulnerabilityAfter: optimized.vulnerability,
            selectedGraphChanged,
            optimizerResult: optimized,
          },
        }),
      };
    },
    1
  );
};

/**
 * Loads authoritative snapshot, computes bounded optimiser outside Redis
 * transactions (COR-03), and commits with version checking, reloading and
 * recomputing cleanly on concurrent conflicts.
 */
export const recomputeAndCommitColony = async (
  client: RedisClientLike,
  universe: WeeklyUniverse,
  options: {
    seededStateDefault?: boolean;
    maxRetries?: number;
    useFallback?: boolean;
  } = {}
): Promise<ColonyCommitResult> => {
  const maxRetries = options.maxRetries ?? REDIS_TX_MAX_RETRIES;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const snapshot = await loadColonySnapshot(
      client,
      universe,
      options.seededStateDefault ?? false
    );
    const optimized = options.useFallback
      ? optimizeColonyFallback(universe, snapshot.supportCounts)
      : optimizeColony(universe, snapshot.supportCounts);
    try {
      return await commitOptimizedColonySnapshot(
        client,
        universe,
        snapshot,
        optimized
      );
    } catch (error) {
      if (!(error instanceof RedisConflictError) || attempt === maxRetries - 1) {
        throw error;
      }
    }
  }
  throw new RedisConflictError(
    `Colony commit exceeded ${maxRetries} retries`
  );
};
