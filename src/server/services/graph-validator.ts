import type {
  NetworkChallenge,
  NetworkEdge,
  ValidationResult,
} from '../../shared/types';
import {
  allTargetsReachable,
  bfsReachable,
  buildGraph,
  removeEdge,
} from './resilience-engine';

export type ReconstructResult =
  | { ok: true; edges: NetworkEdge[] }
  | { ok: false; reason: 'unknown-or-duplicate-edge' };

/**
 * Reconstructs active edges strictly from official challenge definitions and
 * client-selected candidate edge IDs. Rejects non-arrays, non-strings,
 * duplicates, seed-edge IDs, and unknown candidate IDs.
 */
export const reconstructAllowedEdges = (
  challenge: NetworkChallenge,
  selectedEdgeIds: string[]
): ReconstructResult => {
  if (!Array.isArray(selectedEdgeIds)) {
    return { ok: false, reason: 'unknown-or-duplicate-edge' };
  }
  const seen = new Set<string>();
  const allowed = new Map<string, NetworkEdge>(
    challenge.candidateEdges.map((edge) => [edge.id, edge])
  );
  const selected: NetworkEdge[] = [];

  for (const id of selectedEdgeIds) {
    if (typeof id !== 'string' || seen.has(id)) {
      return { ok: false, reason: 'unknown-or-duplicate-edge' };
    }
    seen.add(id);
    const edge = allowed.get(id);
    if (!edge) {
      return { ok: false, reason: 'unknown-or-duplicate-edge' };
    }
    selected.push(edge);
  }

  return {
    ok: true,
    edges: [...challenge.seedEdges, ...selected],
  };
};

export type CostCalculationResult =
  | { ok: true; totalCost: number }
  | { ok: false; totalCost: number };

/**
 * Computes authoritative total construction cost across all active edges
 * (mandatory seed edges + selected candidate edges), rejecting negative or
 * non-integer costs.
 */
export const calculateConstructionCost = (
  edges: NetworkEdge[]
): CostCalculationResult => {
  let totalCost = 0;
  for (const edge of edges) {
    if (!Number.isInteger(edge.cost) || edge.cost < 0) {
      return { ok: false, totalCost };
    }
    totalCost += edge.cost;
  }
  return { ok: true, totalCost };
};

/**
 * Authoritatively validates a candidate network selection against a challenge:
 * 1. Allowed-edge reconstruction (rejects unknown/duplicate IDs)
 * 2. Authoritative cost & budget enforcement (including seed edges)
 * 3. Baseline connectivity check before failure simulation
 * 4. Single-edge removal check across every active edge (seed + selected)
 */
export const isValidNetwork = (
  challenge: NetworkChallenge,
  selectedEdgeIds: string[]
): ValidationResult => {
  const reconstructed = reconstructAllowedEdges(challenge, selectedEdgeIds);
  if (!reconstructed.ok) {
    return { valid: false, reason: reconstructed.reason, totalCost: 0 };
  }

  const edges = reconstructed.edges;
  const costResult = calculateConstructionCost(edges);
  const totalCost = costResult.totalCost;
  if (!costResult.ok) {
    return { valid: false, reason: 'invalid-graph', totalCost };
  }

  if (totalCost > challenge.individualBudget) {
    return { valid: false, reason: 'over-budget', totalCost };
  }

  try {
    if (
      !allTargetsReachable(
        challenge.nodes,
        edges,
        challenge.sourceNode,
        challenge.criticalTargets
      )
    ) {
      return { valid: false, reason: 'invalid-graph', totalCost };
    }

    for (const removedEdge of edges) {
      const remaining = removeEdge(edges, removedEdge.id);
      const graph = buildGraph(challenge.nodes, remaining);
      for (const target of challenge.criticalTargets) {
        if (!bfsReachable(graph, challenge.sourceNode, target)) {
          return {
            valid: false,
            reason: 'single-edge-failure',
            totalCost,
            failedEdgeId: removedEdge.id,
            disconnectedTarget: target,
          };
        }
      }
    }
  } catch {
    return { valid: false, reason: 'invalid-graph', totalCost };
  }

  return {
    valid: true,
    totalCost,
    selectedEdgeIds: [...selectedEdgeIds].sort(),
  };
};
