import type {
  NetworkEdge,
  NetworkNode,
  StressTestFailure,
} from '../../shared/types';

export type Graph = {
  adjacency: Map<string, Set<string>>;
};

/**
 * Builds a deterministic undirected graph representation from node and edge arrays.
 * Rejects duplicate node IDs, duplicate edge IDs, unknown endpoints, and self-loops.
 */
export const buildGraph = (
  nodes: NetworkNode[],
  edges: NetworkEdge[]
): Graph => {
  const adjacency = new Map<string, Set<string>>();
  for (const node of nodes) {
    if (adjacency.has(node.id)) {
      throw new Error(`Duplicate node: ${node.id}`);
    }
    adjacency.set(node.id, new Set());
  }

  const seenEdges = new Set<string>();
  for (const edge of edges) {
    if (seenEdges.has(edge.id)) {
      throw new Error(`Duplicate edge: ${edge.id}`);
    }
    seenEdges.add(edge.id);

    const fromNeighbors = adjacency.get(edge.from);
    const toNeighbors = adjacency.get(edge.to);
    if (!fromNeighbors || !toNeighbors) {
      throw new Error(`Unknown endpoint on edge ${edge.id}`);
    }
    if (edge.from === edge.to) {
      throw new Error(`Self-loop: ${edge.id}`);
    }
    fromNeighbors.add(edge.to);
    toNeighbors.add(edge.from);
  }

  return { adjacency };
};

/**
 * Returns a shallow copy of edges excluding the specified edgeId without mutating the source list.
 */
export const removeEdge = (
  edges: NetworkEdge[],
  edgeId: string
): NetworkEdge[] => {
  return edges.filter((edge) => edge.id !== edgeId);
};

/**
 * Breadth-first reachability from start to target on an undirected Graph.
 */
export const bfsReachable = (
  graph: Graph,
  start: string,
  target: string
): boolean => {
  if (!graph.adjacency.has(start) || !graph.adjacency.has(target)) {
    return false;
  }
  const queue: string[] = [start];
  const visited = new Set<string>([start]);

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current === undefined) continue;
    if (current === target) {
      return true;
    }
    const neighbors = graph.adjacency.get(current);
    if (!neighbors) continue;
    for (const next of neighbors) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  return false;
};

/**
 * Checks whether every critical target is reachable from source in the given graph.
 */
export const allTargetsReachable = (
  nodes: NetworkNode[],
  edges: NetworkEdge[],
  source: string,
  targets: string[]
): boolean => {
  if (targets.length === 0) {
    return false;
  }
  const graph = buildGraph(nodes, edges);
  return targets.every((target) => bfsReachable(graph, source, target));
};

/**
 * Computes every single-edge removal scenario that disconnects one or more
 * critical targets from source.
 */
export const analyzeEdgeFailures = (
  nodes: NetworkNode[],
  edges: NetworkEdge[],
  source: string,
  targets: string[]
): StressTestFailure[] => {
  const failures: StressTestFailure[] = [];
  for (const removed of edges) {
    const graph = buildGraph(nodes, removeEdge(edges, removed.id));
    const disconnectedTargets: string[] = [];
    for (const target of targets) {
      if (!bfsReachable(graph, source, target)) {
        disconnectedTargets.push(target);
      }
    }
    if (disconnectedTargets.length > 0) {
      failures.push({
        removedEdgeId: removed.id,
        disconnectedTargets,
      });
    }
  }
  return failures;
};

/**
 * Vulnerability V(G): total count of (active edge e, critical target t) pairs
 * for which removing edge e disconnects t from source. V(G) = 0 means all
 * critical targets survive every single-edge failure.
 */
export const calculateVulnerability = (
  nodes: NetworkNode[],
  edges: NetworkEdge[],
  source: string,
  targets: string[]
): number => {
  let vulnerability = 0;
  for (const removed of edges) {
    const graph = buildGraph(nodes, removeEdge(edges, removed.id));
    for (const target of targets) {
      if (!bfsReachable(graph, source, target)) {
        vulnerability++;
      }
    }
  }
  return vulnerability;
};
