import { validateChallengeSchema } from '../../shared/challenge-schema';
import type { NetworkChallenge } from '../../shared/types';
import { isValidNetwork } from './graph-validator';

export type SolverSolution = {
  selectedEdgeIds: string[];
  totalCost: number;
  edgeCount: number;
};

export type SolverSummary = {
  challengeId: string;
  solvable: boolean;
  trivial: boolean;
  solutionsCount: number;
  minimalSolutionsCount: number;
  bestSolution: SolverSolution | null;
  bestCost: number | null;
  minimalSolutions: SolverSolution[];
};

export type BoardVerificationResult = {
  valid: boolean;
  errors: string[];
  solverSummary: SolverSummary | null;
};

const MAX_SOLVER_CANDIDATES = 20;

const compareSolutions = (a: SolverSolution, b: SolverSolution): number => {
  if (a.totalCost !== b.totalCost) return a.totalCost - b.totalCost;
  if (a.edgeCount !== b.edgeCount) return a.edgeCount - b.edgeCount;
  return a.selectedEdgeIds.join(',').localeCompare(b.selectedEdgeIds.join(','));
};

const hasMinimumTargetDegrees = (
  challenge: NetworkChallenge,
  selectedIndices: number[]
): boolean => {
  const degrees = new Map<string, number>();
  for (const edge of challenge.seedEdges) {
    degrees.set(edge.from, (degrees.get(edge.from) ?? 0) + 1);
    degrees.set(edge.to, (degrees.get(edge.to) ?? 0) + 1);
  }
  for (const idx of selectedIndices) {
    const edge = challenge.candidateEdges[idx];
    if (!edge) continue;
    degrees.set(edge.from, (degrees.get(edge.from) ?? 0) + 1);
    degrees.set(edge.to, (degrees.get(edge.to) ?? 0) + 1);
  }
  return challenge.criticalTargets.every((target) => (degrees.get(target) ?? 0) >= 2);
};

/**
 * Exhaustively searches all budget-feasible candidate edge subsets for a curated
 * challenge (bounded to <= 20 candidates) and validates each candidate set
 * with the authoritative single-edge failure validator.
 */
export const solveChallenge = (challenge: NetworkChallenge): SolverSummary => {
  if (challenge.candidateEdges.length > MAX_SOLVER_CANDIDATES) {
    throw new Error(
      `Challenge ${challenge.id} exceeds reference solver candidate limit (${MAX_SOLVER_CANDIDATES})`
    );
  }

  const seedCost = challenge.seedEdges.reduce((sum, edge) => sum + edge.cost, 0);
  const targetMinZeroOrTwo = challenge.criticalTargets.length > 0;
  if (!targetMinZeroOrTwo || seedCost > challenge.individualBudget) {
    return {
      challengeId: challenge.id,
      solvable: false,
      trivial: false,
      solutionsCount: 0,
      minimalSolutionsCount: 0,
      bestSolution: null,
      bestCost: null,
      minimalSolutions: [],
    };
  }

  const trivial = isValidNetwork(challenge, []).valid;
  const allSolutions: SolverSolution[] = [];
  const chosenIndices: number[] = [];

  const search = (index: number, currentCost: number): void => {
    if (currentCost > challenge.individualBudget) {
      return;
    }
    if (index === challenge.candidateEdges.length) {
      if (!hasMinimumTargetDegrees(challenge, chosenIndices)) {
        return;
      }
      const selectedEdgeIds = chosenIndices
        .map((idx) => challenge.candidateEdges[idx]?.id)
        .filter((id): id is string => id !== undefined);
      const checked = isValidNetwork(challenge, selectedEdgeIds);
      if (checked.valid) {
        allSolutions.push({
          selectedEdgeIds: [...selectedEdgeIds].sort(),
          totalCost: checked.totalCost,
          edgeCount: challenge.seedEdges.length + selectedEdgeIds.length,
        });
      }
      return;
    }

    const candidate = challenge.candidateEdges[index];
    if (!candidate) return;

    if (currentCost + candidate.cost <= challenge.individualBudget) {
      chosenIndices.push(index);
      search(index + 1, currentCost + candidate.cost);
      chosenIndices.pop();
    }

    search(index + 1, currentCost);
  };

  search(0, seedCost);
  allSolutions.sort(compareSolutions);

  // Identify inclusion-minimal valid solutions (no proper subset is also valid).
  const minimalSolutions: SolverSolution[] = [];
  const solutionSets = allSolutions.map((sol) => new Set(sol.selectedEdgeIds));
  for (let i = 0; i < allSolutions.length; i++) {
    const sol = allSolutions[i];
    const solSet = solutionSets[i];
    if (!sol || !solSet) continue;
    let hasProperSubset = false;
    for (let j = 0; j < allSolutions.length; j++) {
      if (i === j) continue;
      const otherSet = solutionSets[j];
      if (!otherSet || otherSet.size >= solSet.size) continue;
      let isSubset = true;
      for (const id of otherSet) {
        if (!solSet.has(id)) {
          isSubset = false;
          break;
        }
      }
      if (isSubset) {
        hasProperSubset = true;
        break;
      }
    }
    if (!hasProperSubset) {
      minimalSolutions.push(sol);
    }
  }

  const bestSolution = allSolutions[0] ?? null;

  return {
    challengeId: challenge.id,
    solvable: bestSolution !== null,
    trivial,
    solutionsCount: allSolutions.length,
    minimalSolutionsCount: minimalSolutions.length,
    bestSolution,
    bestCost: bestSolution ? bestSolution.totalCost : null,
    minimalSolutions,
  };
};

/**
 * Verifies a curated challenge before release: schema validity, solvability,
 * non-triviality (empty selection cannot already pass), parCost accuracy, and
 * agreement with the authoritative server validator.
 */
export const verifyCuratedChallenge = (
  challenge: NetworkChallenge,
  options: { requireMultipleMinimalSolutions?: boolean } = {}
): BoardVerificationResult => {
  const schemaCheck = validateChallengeSchema(challenge);
  if (!schemaCheck.ok) {
    return {
      valid: false,
      errors: schemaCheck.errors,
      solverSummary: null,
    };
  }

  const summary = solveChallenge(schemaCheck.value);
  const errors: string[] = [];

  if (!summary.solvable || summary.bestSolution === null || summary.bestCost === null) {
    errors.push(`Challenge ${challenge.id} has no valid solution within budget`);
  }
  if (summary.trivial) {
    errors.push(`Challenge ${challenge.id} is trivially solved with zero candidate edges`);
  }
  if (summary.bestCost !== null && summary.bestCost !== challenge.parCost) {
    errors.push(
      `Challenge ${challenge.id} parCost (${challenge.parCost}) does not match solver bestCost (${summary.bestCost})`
    );
  }
  if (
    options.requireMultipleMinimalSolutions &&
    summary.minimalSolutionsCount < 2
  ) {
    errors.push(
      `Challenge ${challenge.id} has fewer than 2 minimal solutions (${summary.minimalSolutionsCount})`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    solverSummary: summary,
  };
};
