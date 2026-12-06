import { MAX_COMMUNITY_CANDIDATES } from './constants';
import type {
  NetworkChallenge,
  NetworkEdge,
  NetworkNode,
  NodeKind,
  WeeklyUniverse,
} from './types';

export type SchemaValidationOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

const isNonNegativeInt = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
};

export const isValidUtcDateString = (value: unknown): value is string => {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

/**
 * Resolves the Monday-anchored UTC week ID (YYYY-MM-DD) for a validated UTC date string.
 */
export const getMondayWeekIdForUtcDate = (date: string): string => {
  if (!isValidUtcDateString(date)) {
    throw new Error(`Invalid UTC date string: ${date}`);
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  const day = parsed.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;
  const mondayMs = Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate() - daysSinceMonday
  );
  return new Date(mondayMs).toISOString().slice(0, 10);
};

const isNodeKind = (value: unknown): value is NodeKind => {
  return value === 'source' || value === 'target' || value === 'relay';
};

const parseNodes = (
  raw: unknown,
  errors: string[]
): { nodes: NetworkNode[]; nodeMap: Map<string, NetworkNode> } => {
  const nodes: NetworkNode[] = [];
  const nodeMap = new Map<string, NetworkNode>();
  if (!Array.isArray(raw) || raw.length < 2) {
    errors.push('nodes must be an array with at least 2 nodes');
    return { nodes, nodeMap };
  }
  raw.forEach((item, index) => {
    if (!isRecord(item)) {
      errors.push(`nodes[${index}] must be an object`);
      return;
    }
    const id = item['id'];
    const label = item['label'];
    const kind = item['kind'];
    if (!isNonEmptyString(id)) {
      errors.push(`nodes[${index}].id must be a non-empty string`);
      return;
    }
    if (!isNonEmptyString(label)) {
      errors.push(`nodes[${index}].label must be a non-empty string`);
      return;
    }
    if (!isNodeKind(kind)) {
      errors.push(`nodes[${index}].kind must be source, target, or relay`);
      return;
    }
    if (nodeMap.has(id)) {
      errors.push(`Duplicate node id: ${id}`);
      return;
    }
    const node: NetworkNode = { id, label, kind };
    nodes.push(node);
    nodeMap.set(id, node);
  });
  return { nodes, nodeMap };
};

const parseEdges = (
  raw: unknown,
  groupName: string,
  nodeMap: Map<string, NetworkNode>,
  seenEdgeIds: Set<string>,
  errors: string[]
): NetworkEdge[] => {
  const edges: NetworkEdge[] = [];
  if (!Array.isArray(raw)) {
    errors.push(`${groupName} must be an array`);
    return edges;
  }
  raw.forEach((item, index) => {
    if (!isRecord(item)) {
      errors.push(`${groupName}[${index}] must be an object`);
      return;
    }
    const id = item['id'];
    const from = item['from'];
    const to = item['to'];
    const cost = item['cost'];
    const eligible = item['eligibleForCommunity'];

    if (!isNonEmptyString(id)) {
      errors.push(`${groupName}[${index}].id must be a non-empty string`);
      return;
    }
    if (seenEdgeIds.has(id)) {
      errors.push(`Duplicate edge id: ${id}`);
      return;
    }
    seenEdgeIds.add(id);

    if (!isNonEmptyString(from) || !isNonEmptyString(to)) {
      errors.push(`${groupName}[${index}] endpoints must be non-empty strings`);
      return;
    }
    if (!nodeMap.has(from) || !nodeMap.has(to)) {
      errors.push(`${groupName}[${index}] (${id}) references unknown node endpoint`);
      return;
    }
    if (from === to) {
      errors.push(`${groupName}[${index}] (${id}) cannot be a self-loop`);
      return;
    }
    if (!isNonNegativeInt(cost)) {
      errors.push(`${groupName}[${index}] (${id}) cost must be a non-negative integer`);
      return;
    }
    if (eligible !== undefined && typeof eligible !== 'boolean') {
      errors.push(
        `${groupName}[${index}] (${id}) eligibleForCommunity must be boolean if provided`
      );
      return;
    }

    const edge: NetworkEdge =
      eligible !== undefined
        ? { id, from, to, cost, eligibleForCommunity: eligible }
        : { id, from, to, cost };
    edges.push(edge);
  });
  return edges;
};

const parseGraphCore = (
  raw: Record<string, unknown>,
  errors: string[]
): {
  sourceNode: string;
  nodes: NetworkNode[];
  seedEdges: NetworkEdge[];
  candidateEdges: NetworkEdge[];
  criticalTargets: string[];
} => {
  const { nodes, nodeMap } = parseNodes(raw['nodes'], errors);
  const sourceNodeRaw = raw['sourceNode'];
  let sourceNode = '';
  if (!isNonEmptyString(sourceNodeRaw)) {
    errors.push('sourceNode must be a non-empty string');
  } else {
    sourceNode = sourceNodeRaw;
    const foundSource = nodeMap.get(sourceNode);
    if (!foundSource || foundSource.kind !== 'source') {
      errors.push(`sourceNode ${sourceNode} must exist in nodes with kind "source"`);
    }
  }
  const sourceCount = nodes.filter((n) => n.kind === 'source').length;
  if (nodes.length > 0 && sourceCount !== 1) {
    errors.push(`Expected exactly 1 source node, found ${sourceCount}`);
  }

  const criticalTargets: string[] = [];
  const rawTargets = raw['criticalTargets'];
  const seenTargets = new Set<string>();
  if (!Array.isArray(rawTargets) || rawTargets.length === 0) {
    errors.push('criticalTargets must be a non-empty array');
  } else {
    rawTargets.forEach((target, index) => {
      if (!isNonEmptyString(target)) {
        errors.push(`criticalTargets[${index}] must be a non-empty string`);
        return;
      }
      if (seenTargets.has(target)) {
        errors.push(`Duplicate critical target: ${target}`);
        return;
      }
      if (target === sourceNode) {
        errors.push('criticalTargets cannot include sourceNode');
        return;
      }
      if (!nodeMap.has(target)) {
        errors.push(`criticalTargets[${index}] (${target}) does not exist in nodes`);
        return;
      }
      seenTargets.add(target);
      criticalTargets.push(target);
    });
  }

  const seenEdgeIds = new Set<string>();
  const seedEdges = parseEdges(raw['seedEdges'], 'seedEdges', nodeMap, seenEdgeIds, errors);
  const candidateEdges = parseEdges(
    raw['candidateEdges'],
    'candidateEdges',
    nodeMap,
    seenEdgeIds,
    errors
  );

  return { sourceNode, nodes, seedEdges, candidateEdges, criticalTargets };
};

export const validateChallengeSchema = (
  raw: unknown
): SchemaValidationOutcome<NetworkChallenge> => {
  if (!isRecord(raw)) {
    return { ok: false, errors: ['Challenge must be an object'] };
  }
  const errors: string[] = [];
  const id = raw['id'];
  const date = raw['date'];
  const weekId = raw['weekId'];
  const weeklyUniverseId = raw['weeklyUniverseId'];
  const individualBudget = raw['individualBudget'];
  const communityBudget = raw['communityBudget'];
  const parCost = raw['parCost'];

  if (!isNonEmptyString(id)) errors.push('id must be a non-empty string');
  if (!isValidUtcDateString(date)) errors.push('date must be a valid UTC YYYY-MM-DD');
  if (!isValidUtcDateString(weekId)) errors.push('weekId must be a valid UTC YYYY-MM-DD');
  if (!isNonEmptyString(weeklyUniverseId)) {
    errors.push('weeklyUniverseId must be a non-empty string');
  }
  if (!isNonNegativeInt(individualBudget)) {
    errors.push('individualBudget must be a non-negative integer');
  }
  if (!isNonNegativeInt(communityBudget)) {
    errors.push('communityBudget must be a non-negative integer');
  }
  if (!isNonNegativeInt(parCost)) {
    errors.push('parCost must be a non-negative integer');
  }

  const core = parseGraphCore(raw, errors);
  const seedCost = core.seedEdges.reduce((sum, edge) => sum + edge.cost, 0);
  if (isNonNegativeInt(individualBudget) && seedCost > individualBudget) {
    errors.push(`seedEdges cost (${seedCost}) exceeds individualBudget (${individualBudget})`);
  }
  if (
    isNonNegativeInt(individualBudget) &&
    isNonNegativeInt(parCost) &&
    parCost > individualBudget
  ) {
    errors.push(`parCost (${parCost}) exceeds individualBudget (${individualBudget})`);
  }

  if (
    errors.length > 0 ||
    !isNonEmptyString(id) ||
    !isValidUtcDateString(date) ||
    !isValidUtcDateString(weekId) ||
    !isNonEmptyString(weeklyUniverseId) ||
    !isNonNegativeInt(individualBudget) ||
    !isNonNegativeInt(communityBudget) ||
    !isNonNegativeInt(parCost)
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      id,
      date,
      weekId,
      weeklyUniverseId,
      sourceNode: core.sourceNode,
      nodes: core.nodes,
      seedEdges: core.seedEdges,
      candidateEdges: core.candidateEdges,
      criticalTargets: core.criticalTargets,
      individualBudget,
      communityBudget,
      parCost,
    },
  };
};

export const validateWeeklyUniverseSchema = (
  raw: unknown
): SchemaValidationOutcome<WeeklyUniverse> => {
  if (!isRecord(raw)) {
    return { ok: false, errors: ['WeeklyUniverse must be an object'] };
  }
  const errors: string[] = [];
  const id = raw['id'];
  const weekId = raw['weekId'];
  const communityBudget = raw['communityBudget'];

  if (!isNonEmptyString(id)) errors.push('id must be a non-empty string');
  if (!isValidUtcDateString(weekId)) errors.push('weekId must be a valid UTC YYYY-MM-DD');
  if (!isNonNegativeInt(communityBudget)) {
    errors.push('communityBudget must be a non-negative integer');
  }

  const core = parseGraphCore(raw, errors);
  const eligibleCandidates = core.candidateEdges.filter(
    (edge) => edge.eligibleForCommunity === true
  );
  if (eligibleCandidates.length > MAX_COMMUNITY_CANDIDATES) {
    errors.push(
      `Eligible community candidates (${eligibleCandidates.length}) exceed ${MAX_COMMUNITY_CANDIDATES}`
    );
  }

  const seedCost = core.seedEdges.reduce((sum, edge) => sum + edge.cost, 0);
  if (isNonNegativeInt(communityBudget) && seedCost > communityBudget) {
    errors.push(`seedEdges cost (${seedCost}) exceeds communityBudget (${communityBudget})`);
  }

  if (
    errors.length > 0 ||
    !isNonEmptyString(id) ||
    !isValidUtcDateString(weekId) ||
    !isNonNegativeInt(communityBudget)
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      id,
      weekId,
      sourceNode: core.sourceNode,
      nodes: core.nodes,
      seedEdges: core.seedEdges,
      candidateEdges: core.candidateEdges,
      criticalTargets: core.criticalTargets,
      communityBudget,
    },
  };
};
