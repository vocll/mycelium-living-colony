export type NodeKind = 'source' | 'target' | 'relay';

export type NetworkNode = {
  id: string;
  label: string;
  kind: NodeKind;
};

export type NetworkEdge = {
  id: string;
  from: string;
  to: string;
  cost: number;
  eligibleForCommunity?: boolean;
};

export type NetworkChallenge = {
  id: string;
  date: string; // UTC YYYY-MM-DD
  weekId: string; // stable 7-day cycle ID (UTC Monday YYYY-MM-DD)
  weeklyUniverseId: string;
  sourceNode: string;
  nodes: NetworkNode[];
  seedEdges: NetworkEdge[];
  candidateEdges: NetworkEdge[];
  criticalTargets: string[];
  individualBudget: number;
  communityBudget: number;
  parCost: number;
};

export type ValidatedResult = {
  userId: string; // server-only; never expose in public DTO
  challengeId: string;
  selectedEdgeIds: string[];
  totalCost: number;
  valid: true;
  submittedAt: number; // server epoch ms
};

export type PublicValidatedResult = Omit<ValidatedResult, 'userId'>;

export type ValidationFailureReason =
  | 'unknown-or-duplicate-edge'
  | 'invalid-graph'
  | 'over-budget'
  | 'single-edge-failure';

export type ValidationResult = {
  valid: boolean;
  reason?: ValidationFailureReason;
  totalCost: number;
  failedEdgeId?: string;
  disconnectedTarget?: string;
  selectedEdgeIds?: string[];
};

export type WeeklyUniverse = {
  id: string;
  weekId: string;
  sourceNode: string;
  nodes: NetworkNode[];
  seedEdges: NetworkEdge[];
  candidateEdges: NetworkEdge[]; // at most 12 optional community reinforcements
  criticalTargets: string[];
  communityBudget: number;
};

export type WeeklyColony = {
  weekId: string;
  weeklyUniverseId: string;
  selectedEdgeIds: string[];
  communityBudget: number;
  version: number;
};

export type StressTestFailure = {
  removedEdgeId: string;
  disconnectedTargets: string[];
};

export type StressTestResponse = {
  weekId: string;
  colonyVersion: number;
  vulnerability: number;
  tests: StressTestFailure[];
};

export type ContributionResponse = {
  accepted: boolean;
  edgeId: string;
  contributionCount: number;
  selectedGraphChanged: boolean;
  vulnerabilityBefore: number;
  vulnerabilityAfter: number;
  colonyVersion: number;
  status: 'completed' | 'pending';
};

export type ContributionRequestRecord = {
  status: 'pending' | 'completed';
  requestId: string;
  edgeId: string;
  finalResponse?: ContributionResponse;
};

export type OptimizerResult = {
  selectedEdgeIds: string[];
  vulnerability: number;
  totalCost: number;
  totalSupport: number;
};
