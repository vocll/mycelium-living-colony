import type {
  ChallengeApiResponse,
  ColonyResponse,
  ContributeApiResponse,
  ContributeRequest,
  HealthApiResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  PublicColonySummary,
  SavedResultResponse,
  StressReportApiResponse,
  SubmitSolutionResponse,
  ValidateNetworkResponse,
} from '../../shared/api';
import {
  validateChallengeSchema,
  validateWeeklyUniverseSchema,
} from '../../shared/challenge-schema';
import type {
  PublicValidatedResult,
  StressTestFailure,
  ValidationFailureReason,
  ValidationResult,
  WeeklyColony,
} from '../../shared/types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string | undefined;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export type HealthResponse = HealthApiResponse;

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const readString = (obj: Record<string, unknown>, key: string): string => {
  const value = obj[key];
  if (typeof value !== 'string') {
    throw new Error(`Expected string field: ${key}`);
  }
  return value;
};

const readNullableString = (
  obj: Record<string, unknown>,
  key: string
): string | null => {
  const value = obj[key];
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new Error(`Expected string or null field: ${key}`);
  }
  return value;
};

const readBoolean = (obj: Record<string, unknown>, key: string): boolean => {
  const value = obj[key];
  if (typeof value !== 'boolean') {
    throw new Error(`Expected boolean field: ${key}`);
  }
  return value;
};

const readInteger = (obj: Record<string, unknown>, key: string): number => {
  const value = obj[key];
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new Error(`Expected integer field: ${key}`);
  }
  return value;
};

const readNullableInteger = (
  obj: Record<string, unknown>,
  key: string
): number | null => {
  const value = obj[key];
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new Error(`Expected integer or null field: ${key}`);
  }
  return value;
};

const readStringArray = (obj: Record<string, unknown>, key: string): string[] => {
  const value = obj[key];
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    throw new Error(`Expected string[] field: ${key}`);
  }
  return [...value];
};

const parseFailureReason = (raw: unknown): ValidationFailureReason | undefined => {
  switch (raw) {
    case 'unknown-or-duplicate-edge':
    case 'invalid-graph':
    case 'over-budget':
    case 'single-edge-failure':
      return raw;
    default:
      return undefined;
  }
};

const parseValidationResult = (raw: unknown): ValidationResult => {
  if (!isRecord(raw)) {
    throw new Error('Expected validation result object');
  }
  const valid = readBoolean(raw, 'valid');
  const totalCost = readInteger(raw, 'totalCost');
  const reason = parseFailureReason(raw['reason']);
  const failedEdgeId =
    typeof raw['failedEdgeId'] === 'string' ? raw['failedEdgeId'] : undefined;
  const disconnectedTarget =
    typeof raw['disconnectedTarget'] === 'string'
      ? raw['disconnectedTarget']
      : undefined;
  const selectedEdgeIds = Array.isArray(raw['selectedEdgeIds'])
    ? readStringArray(raw, 'selectedEdgeIds')
    : undefined;

  const result: ValidationResult = {
    valid,
    totalCost,
    ...(reason !== undefined ? { reason } : {}),
    ...(failedEdgeId !== undefined ? { failedEdgeId } : {}),
    ...(disconnectedTarget !== undefined ? { disconnectedTarget } : {}),
    ...(selectedEdgeIds !== undefined ? { selectedEdgeIds } : {}),
  };
  return result;
};

const parsePublicValidatedResult = (raw: unknown): PublicValidatedResult => {
  if (!isRecord(raw)) {
    throw new Error('Expected validated result object');
  }
  if (raw['valid'] !== true) {
    throw new Error('Expected valid === true on saved result');
  }
  return {
    challengeId: readString(raw, 'challengeId'),
    selectedEdgeIds: readStringArray(raw, 'selectedEdgeIds'),
    totalCost: readInteger(raw, 'totalCost'),
    valid: true,
    submittedAt: readInteger(raw, 'submittedAt'),
  };
};

const parseWeeklyColony = (raw: unknown): WeeklyColony => {
  if (!isRecord(raw)) {
    throw new Error('Expected WeeklyColony object');
  }
  return {
    weekId: readString(raw, 'weekId'),
    weeklyUniverseId: readString(raw, 'weeklyUniverseId'),
    selectedEdgeIds: readStringArray(raw, 'selectedEdgeIds'),
    communityBudget: readInteger(raw, 'communityBudget'),
    version: readInteger(raw, 'version'),
  };
};

const parsePublicColonySummary = (raw: unknown): PublicColonySummary => {
  if (!isRecord(raw)) {
    throw new Error('Expected colony summary object');
  }
  return {
    ...parseWeeklyColony(raw),
    vulnerability: readInteger(raw, 'vulnerability'),
    seededState: readBoolean(raw, 'seededState'),
  };
};

const extractErrorInfo = (body: unknown): { message: string; code?: string } => {
  if (!isRecord(body)) {
    return { message: 'Request failed' };
  }
  const nestedError = body['error'];
  if (isRecord(nestedError)) {
    const msg =
      typeof nestedError['message'] === 'string'
        ? nestedError['message']
        : 'Request failed';
    const code =
      typeof nestedError['code'] === 'string' ? nestedError['code'] : undefined;
    return code !== undefined ? { message: msg, code } : { message: msg };
  }
  if (typeof body['message'] === 'string') {
    return { message: body['message'] };
  }
  return { message: 'Request failed' };
};

export async function apiRequest<T>(
  path: string,
  parse: (data: unknown) => T,
  options: RequestInit = {}
): Promise<T> {
  if (!path.startsWith('/api/')) {
    throw new Error('Only relative Devvit API routes are allowed');
  }
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const info = extractErrorInfo(body);
    throw new ApiError(info.message, response.status, info.code);
  }
  return parse(body);
}

const parseHealthResponse = (data: unknown): HealthResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid health payload');
  }
  return {
    ok: readBoolean(data, 'ok'),
    service: readString(data, 'service'),
  };
};

const parseChallengeResponse = (data: unknown): ChallengeApiResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid challenge payload');
  }
  const checked = validateChallengeSchema(data['challenge']);
  if (!checked.ok) {
    throw new Error(`Invalid daily challenge schema: ${checked.errors.join('; ')}`);
  }
  return {
    challenge: checked.value,
    weeklyUniverseId: readString(data, 'weeklyUniverseId'),
    colonySummary: parsePublicColonySummary(data['colonySummary']),
  };
};

const parseValidateNetworkResponse = (data: unknown): ValidateNetworkResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid validation response payload');
  }
  return {
    result: parseValidationResult(data['result']),
  };
};

const parseSubmitSolutionResponse = (data: unknown): SubmitSolutionResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid submission response payload');
  }
  return {
    result: parsePublicValidatedResult(data['result']),
    rank: readInteger(data, 'rank'),
    edgeCount: readInteger(data, 'edgeCount'),
    parCost: readInteger(data, 'parCost'),
    bestCost: readInteger(data, 'bestCost'),
  };
};

const parseSavedResultResponse = (data: unknown): SavedResultResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid saved result payload');
  }
  const rawResult = data['result'];
  return {
    result: rawResult === null ? null : parsePublicValidatedResult(rawResult),
    rank: readNullableInteger(data, 'rank'),
  };
};

const parseLeaderboardEntry = (raw: unknown): LeaderboardEntry => {
  if (!isRecord(raw)) {
    throw new Error('Expected leaderboard entry object');
  }
  return {
    rank: readInteger(raw, 'rank'),
    playerLabel: readString(raw, 'playerLabel'),
    totalCost: readInteger(raw, 'totalCost'),
    edgeCount: readInteger(raw, 'edgeCount'),
    submittedAt: readInteger(raw, 'submittedAt'),
    isCurrentUser: readBoolean(raw, 'isCurrentUser'),
  };
};

const parseLeaderboardResponse = (data: unknown): LeaderboardResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid leaderboard payload');
  }
  const rawEntries = data['entries'];
  if (!Array.isArray(rawEntries)) {
    throw new Error('Expected leaderboard entries array');
  }
  return {
    challengeId: readString(data, 'challengeId'),
    date: readString(data, 'date'),
    entries: rawEntries.map(parseLeaderboardEntry),
    bestCost: readNullableInteger(data, 'bestCost'),
    currentUserRank: readNullableInteger(data, 'currentUserRank'),
  };
};

const parseSupportCounts = (raw: unknown): Record<string, number> => {
  if (!isRecord(raw)) {
    throw new Error('Expected supportCounts object');
  }
  const counts: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0) {
      throw new Error(`Invalid support count for ${key}`);
    }
    counts[key] = val;
  }
  return counts;
};

const parseColonyResponse = (data: unknown): ColonyResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid colony payload');
  }
  const checkedUniverse = validateWeeklyUniverseSchema(data['universe']);
  if (!checkedUniverse.ok) {
    throw new Error(
      `Invalid weekly universe schema: ${checkedUniverse.errors.join('; ')}`
    );
  }
  return {
    colony: parseWeeklyColony(data['colony']),
    universe: checkedUniverse.value,
    vulnerability: readInteger(data, 'vulnerability'),
    supportCounts: parseSupportCounts(data['supportCounts']),
    seededState: readBoolean(data, 'seededState'),
    hasContributedThisWeek: readBoolean(data, 'hasContributedThisWeek'),
  };
};

const parseContributeResponse = (data: unknown): ContributeApiResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid contribution payload');
  }
  const statusRaw = data['status'];
  if (statusRaw !== 'completed' && statusRaw !== 'pending') {
    throw new Error('Invalid contribution status');
  }
  return {
    accepted: readBoolean(data, 'accepted'),
    edgeId: readString(data, 'edgeId'),
    contributionCount: readInteger(data, 'contributionCount'),
    selectedGraphChanged: readBoolean(data, 'selectedGraphChanged'),
    vulnerabilityBefore: readInteger(data, 'vulnerabilityBefore'),
    vulnerabilityAfter: readInteger(data, 'vulnerabilityAfter'),
    colonyVersion: readInteger(data, 'colonyVersion'),
    status: statusRaw,
  };
};

const parseStressFailure = (raw: unknown): StressTestFailure => {
  if (!isRecord(raw)) {
    throw new Error('Expected stress-test failure entry');
  }
  return {
    removedEdgeId: readString(raw, 'removedEdgeId'),
    disconnectedTargets: readStringArray(raw, 'disconnectedTargets'),
  };
};

const parseStressReportResponse = (data: unknown): StressReportApiResponse => {
  if (!isRecord(data)) {
    throw new Error('Invalid stress-report payload');
  }
  const testsRaw = data['tests'];
  if (!Array.isArray(testsRaw)) {
    throw new Error('Expected tests array on stress report');
  }
  return {
    weekId: readString(data, 'weekId'),
    colonyVersion: readInteger(data, 'colonyVersion'),
    vulnerability: readInteger(data, 'vulnerability'),
    tests: testsRaw.map(parseStressFailure),
  };
};

export const fetchHealth = (): Promise<HealthResponse> => {
  return apiRequest('/api/health', parseHealthResponse);
};

export const fetchTodayChallenge = (): Promise<ChallengeApiResponse> => {
  return apiRequest('/api/challenge/today', parseChallengeResponse);
};

export const validateNetwork = (
  challengeId: string,
  selectedEdgeIds: string[]
): Promise<ValidateNetworkResponse> => {
  return apiRequest('/api/game/validate', parseValidateNetworkResponse, {
    method: 'POST',
    body: JSON.stringify({ challengeId, selectedEdgeIds }),
  });
};

export const submitSolution = (
  challengeId: string,
  selectedEdgeIds: string[]
): Promise<SubmitSolutionResponse> => {
  return apiRequest('/api/game/submit', parseSubmitSolutionResponse, {
    method: 'POST',
    body: JSON.stringify({ challengeId, selectedEdgeIds }),
  });
};

export const fetchSavedResult = (
  challengeId?: string
): Promise<SavedResultResponse> => {
  const query =
    challengeId !== undefined && challengeId.length > 0
      ? `?challengeId=${encodeURIComponent(challengeId)}`
      : '';
  return apiRequest(`/api/game/result${query}`, parseSavedResultResponse);
};

export const fetchLeaderboard = (
  limit = 25,
  date?: string
): Promise<LeaderboardResponse> => {
  const params = new URLSearchParams();
  params.set('limit', String(limit));
  if (date !== undefined && date.length > 0) {
    params.set('date', date);
  }
  return apiRequest(
    `/api/leaderboard?${params.toString()}`,
    parseLeaderboardResponse
  );
};

export const fetchColony = (): Promise<ColonyResponse> => {
  return apiRequest('/api/community/colony', parseColonyResponse);
};

export const contributeReinforcement = (
  request: ContributeRequest
): Promise<ContributeApiResponse> => {
  return apiRequest('/api/community/contribute', parseContributeResponse, {
    method: 'POST',
    body: JSON.stringify({
      edgeId: request.edgeId,
      requestId: request.requestId,
    }),
  });
};

export const fetchStressReport = (): Promise<StressReportApiResponse> => {
  return apiRequest('/api/community/stress-test', parseStressReportResponse);
};

// Re-export helper so callers can distinguish nullish strings if needed.
export const __apiValidationHelpers = {
  readNullableString,
};
