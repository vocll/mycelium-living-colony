import type {
  ContributionResponse,
  NetworkChallenge,
  NetworkEdge,
  PublicValidatedResult,
  StressTestResponse,
  ValidationFailureReason,
  ValidationResult,
  WeeklyUniverse,
} from './types';

export const CHALLENGE_PROVENANCE_NOTICE =
  'Curated solver-verified board · zero runtime AI generation';
export const SEEDED_STATE_LABEL = 'Seeded test starting state';
export const SIMULATION_DISCLOSURE =
  'Game cut simulation (single-edge reachability count) — not a real-world infrastructure rating.';
export const RECORDED_FALLBACK_LABEL = 'Recorded test demonstration';

export type PersonalComparisonSummary = {
  activeCost: number;
  deltaVsPar: number;
  deltaVsDailyBest: number | null;
  improvesSavedBest: boolean;
  costSavedFromPrior: number;
  headline: string;
  detail: string;
};

export type WeeklyResilienceSummary = {
  weekId: string;
  colonyVersion: number;
  vulnerability: number;
  failingEdgeCount: number;
  vulnerableTargets: string[];
  survivingTargets: string[];
  status: 'resilient' | 'vulnerable';
  summaryText: string;
};

export type ContributionImpactKind =
  | 'vulnerability-improved'
  | 'graph-changed'
  | 'support-only'
  | 'pending';

export type ContributionOutcomeSummary = {
  kind: ContributionImpactKind;
  headline: string;
  detail: string;
};

export type ValidationSummary = {
  code: ValidationFailureReason | 'valid';
  message: string;
  failedEdgeLabel?: string;
  disconnectedTargetLabel?: string;
};

/**
 * Finds an undirected candidate edge connecting nodes a and b.
 */
export const findCandidateEdgeBetween = (
  edges: NetworkEdge[],
  a: string,
  b: string
): NetworkEdge | undefined => {
  return edges.find(
    (edge) =>
      (edge.from === a && edge.to === b) || (edge.from === b && edge.to === a)
  );
};

/**
 * Maps machine-readable server ValidationResult into consistent,
 * human-readable feedback without exposing stack traces or raw internals.
 */
export const describeValidationOutcome = (
  challenge: NetworkChallenge,
  result: ValidationResult
): ValidationSummary => {
  if (result.valid) {
    return {
      code: 'valid',
      message:
        'Network verified. Every critical destination remained reachable during every tested single-connection failure.',
    };
  }

  switch (result.reason) {
    case 'single-edge-failure': {
      const targetNode = challenge.nodes.find(
        (n) => n.id === result.disconnectedTarget
      );
      const targetLabel =
        targetNode?.label ?? result.disconnectedTarget ?? 'A critical destination';
      const edgeLabel = result.failedEdgeId ?? 'selected connection';
      return {
        code: 'single-edge-failure',
        message: `Connection ${edgeLabel} was removed. ${targetLabel} can no longer be reached.`,
        failedEdgeLabel: edgeLabel,
        disconnectedTargetLabel: targetLabel,
      };
    }
    case 'over-budget':
      return {
        code: 'over-budget',
        message: `Total cost (${result.totalCost}) exceeds the construction budget (${challenge.individualBudget}).`,
      };
    case 'unknown-or-duplicate-edge':
      return {
        code: 'unknown-or-duplicate-edge',
        message: 'Selection includes an unknown or duplicate connection.',
      };
    case 'invalid-graph':
    default:
      return {
        code: 'invalid-graph',
        message:
          'Connect the source to every critical destination before testing single-connection failures.',
      };
  }
};

/**
 * Classifies a ContributionResponse honestly into distinct outcomes:
 * accepted/pending, support-only, selected-graph-changed, or measured
 * vulnerability improved. Never relabels support changes as resilience gains.
 */
export const describeContributionOutcome = (
  response: ContributionResponse
): ContributionOutcomeSummary => {
  if (response.status === 'pending') {
    return {
      kind: 'pending',
      headline: 'Reinforcement recorded; colony update pending',
      detail: `Proposal for ${response.edgeId} was recorded. Recompute will complete on retry without duplicating support.`,
    };
  }

  if (response.vulnerabilityAfter < response.vulnerabilityBefore) {
    return {
      kind: 'vulnerability-improved',
      headline: 'Colony vulnerability decreased',
      detail: `Support for ${response.edgeId} (${response.contributionCount}) updated the active colony and reduced vulnerability from ${response.vulnerabilityBefore} to ${response.vulnerabilityAfter}.`,
    };
  }

  if (response.selectedGraphChanged) {
    return {
      kind: 'graph-changed',
      headline: 'Active colony graph updated',
      detail: `Support for ${response.edgeId} (${response.contributionCount}) changed the selected colony configuration while vulnerability remained ${response.vulnerabilityAfter}.`,
    };
  }

  return {
    kind: 'support-only',
    headline: 'Support count recorded',
    detail: `Your support for ${response.edgeId} increased its count to ${response.contributionCount}. The selected colony graph and vulnerability (${response.vulnerabilityAfter}) did not change.`,
  };
};

/**
 * Summarizes a versioned StressTestResponse for display in both server
 * diagnostics and weekly stress-report UI without claiming real-world
 * percentage reliability.
 */
export const summarizeStressReport = (
  universe: WeeklyUniverse,
  report: StressTestResponse
): WeeklyResilienceSummary => {
  const vulnerableSet = new Set<string>();
  for (const test of report.tests) {
    for (const target of test.disconnectedTargets) {
      vulnerableSet.add(target);
    }
  }
  const vulnerableTargets = universe.criticalTargets.filter((t) =>
    vulnerableSet.has(t)
  );
  const survivingTargets = universe.criticalTargets.filter(
    (t) => !vulnerableSet.has(t)
  );

  if (report.vulnerability === 0 && report.tests.length === 0) {
    return {
      weekId: report.weekId,
      colonyVersion: report.colonyVersion,
      vulnerability: 0,
      failingEdgeCount: 0,
      vulnerableTargets: [],
      survivingTargets,
      status: 'resilient',
      summaryText: `All ${universe.criticalTargets.length} critical destinations survive every tested single-edge cut (V = 0).`,
    };
  }

  return {
    weekId: report.weekId,
    colonyVersion: report.colonyVersion,
    vulnerability: report.vulnerability,
    failingEdgeCount: report.tests.length,
    vulnerableTargets,
    survivingTargets,
    status: 'vulnerable',
    summaryText: `${report.tests.length} single-edge failure(s) affect ${vulnerableTargets.length} critical destination(s) (${vulnerableTargets.join(', ')}); ${survivingTargets.length} destination(s) remain protected (V = ${report.vulnerability}).`,
  };
};

/**
 * Compares a verified draft or saved player result against daily par, daily
 * best leaderboard cost, and prior persisted personal best (EN-02).
 */
export const compareResultAgainstTargets = (params: {
  savedResult: PublicValidatedResult | null;
  currentValidation: ValidationResult | null;
  parCost: number;
  bestCost: number | null;
}): PersonalComparisonSummary | null => {
  const { savedResult, currentValidation, parCost, bestCost } = params;
  const activeCost =
    currentValidation && currentValidation.valid
      ? currentValidation.totalCost
      : savedResult
        ? savedResult.totalCost
        : null;

  if (activeCost === null) {
    return null;
  }

  const deltaVsPar = activeCost - parCost;
  const deltaVsDailyBest = bestCost !== null ? activeCost - bestCost : null;
  const priorSavedCost = savedResult?.totalCost ?? null;
  const improvesSavedBest =
    currentValidation?.valid === true &&
    priorSavedCost !== null &&
    currentValidation.totalCost < priorSavedCost;
  const costSavedFromPrior = improvesSavedBest
    ? priorSavedCost - currentValidation.totalCost
    : 0;

  let headline = `Matches daily par (${parCost})`;
  if (improvesSavedBest) {
    headline = `Personal best improved by ${costSavedFromPrior} (${priorSavedCost} -> ${activeCost})`;
  } else if (deltaVsPar < 0) {
    headline = `Beats daily par by ${Math.abs(deltaVsPar)} (${activeCost} vs par ${parCost})`;
  } else if (deltaVsPar > 0) {
    headline = `${deltaVsPar} above daily par (${activeCost} vs par ${parCost})`;
  }

  const bestPhrase =
    deltaVsDailyBest === null
      ? 'No daily benchmark saved yet.'
      : deltaVsDailyBest <= 0
        ? `Matches today’s best cost (${bestCost}).`
        : `${deltaVsDailyBest} above today’s top leaderboard cost (${bestCost}).`;

  const improvementHint = improvesSavedBest
    ? ' Submit now to lock in your lower cost.'
    : deltaVsPar > 0
      ? ' Trim higher-cost links while keeping every target doubly protected to reach par.'
      : '';

  return {
    activeCost,
    deltaVsPar,
    deltaVsDailyBest,
    improvesSavedBest,
    costSavedFromPrior,
    headline,
    detail: `${bestPhrase}${improvementHint}`,
  };
};
