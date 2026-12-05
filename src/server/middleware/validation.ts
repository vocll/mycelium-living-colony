import type { Context } from 'hono';
import type {
  ContributeRequest,
  SubmitSolutionRequest,
  ValidateNetworkRequest,
} from '../../shared/api';
import {
  MAX_LEADERBOARD_ENTRIES,
  MAX_REQUEST_BODY_BYTES,
  MAX_SELECTED_EDGE_IDS,
} from '../../shared/constants';
import { isValidUuid } from '../services/contribution-service';
import { HttpError } from './errors';

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const assertAllowedKeys = (
  obj: Record<string, unknown>,
  allowed: readonly string[]
): void => {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(obj)) {
    if (!allowedSet.has(key)) {
      throw new HttpError(
        400,
        'INVALID_REQUEST',
        `Unexpected request field: ${key}`
      );
    }
  }
};

/**
 * Strictly validates validate/submit payloads. Rejects client-supplied userId,
 * cost, score, elapsedTime, or valid fields so only server state is trusted.
 */
export const parseGameSelectionRequest = (
  body: unknown
): ValidateNetworkRequest & SubmitSolutionRequest => {
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'INVALID_REQUEST', 'Request body must be a JSON object.');
  }
  assertAllowedKeys(body, ['challengeId', 'selectedEdgeIds']);

  const challengeId = body['challengeId'];
  const selectedEdgeIds = body['selectedEdgeIds'];

  if (
    typeof challengeId !== 'string' ||
    challengeId.trim().length === 0 ||
    challengeId.length > 128
  ) {
    throw new HttpError(
      400,
      'INVALID_REQUEST',
      'challengeId must be a non-empty string.'
    );
  }
  if (!Array.isArray(selectedEdgeIds)) {
    throw new HttpError(
      400,
      'INVALID_REQUEST',
      'selectedEdgeIds must be an array of edge IDs.'
    );
  }
  if (selectedEdgeIds.length > MAX_SELECTED_EDGE_IDS) {
    throw new HttpError(
      400,
      'TOO_MANY_EDGES',
      `selectedEdgeIds cannot exceed ${MAX_SELECTED_EDGE_IDS} items.`
    );
  }
  const cleanIds: string[] = [];
  for (const edgeId of selectedEdgeIds) {
    if (
      typeof edgeId !== 'string' ||
      edgeId.trim().length === 0 ||
      edgeId.length > 128
    ) {
      throw new HttpError(
        400,
        'INVALID_REQUEST',
        'Every item in selectedEdgeIds must be a non-empty string.'
      );
    }
    cleanIds.push(edgeId);
  }

  return {
    challengeId: challengeId.trim(),
    selectedEdgeIds: cleanIds,
  };
};

/**
 * Strictly validates community contribution payloads (`edgeId` + UUID `requestId`).
 */
export const parseContributeRequest = (body: unknown): ContributeRequest => {
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'INVALID_REQUEST', 'Request body must be a JSON object.');
  }
  assertAllowedKeys(body, ['edgeId', 'requestId']);

  const edgeId = body['edgeId'];
  const requestId = body['requestId'];

  if (typeof edgeId !== 'string' || edgeId.trim().length === 0 || edgeId.length > 128) {
    throw new HttpError(400, 'INVALID_REQUEST', 'edgeId must be a non-empty string.');
  }
  if (typeof requestId !== 'string' || !isValidUuid(requestId)) {
    throw new HttpError(400, 'INVALID_REQUEST', 'requestId must be a valid UUID.');
  }

  return {
    edgeId: edgeId.trim(),
    requestId: requestId.toLowerCase(),
  };
};

export const parseLeaderboardLimit = (raw: string | undefined): number => {
  if (raw === undefined || raw.trim().length === 0) {
    return MAX_LEADERBOARD_ENTRIES;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new HttpError(
      400,
      'INVALID_REQUEST',
      'limit must be a positive integer.'
    );
  }
  return Math.min(parsed, MAX_LEADERBOARD_ENTRIES);
};

const utf8Encoder = new TextEncoder();

/**
 * Reads and parses a JSON request body while enforcing a strict byte ceiling
 * (checking both Content-Length and decoded UTF-8 byte size).
 */
export const readBoundedJsonBody = async (
  c: Context,
  maxBytes: number = MAX_REQUEST_BODY_BYTES
): Promise<unknown> => {
  const declaredLength = c.req.header('content-length');
  if (declaredLength !== undefined) {
    const parsedLen = Number(declaredLength);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      throw new HttpError(
        413,
        'PAYLOAD_TOO_LARGE',
        `Request payload exceeds ${maxBytes} bytes.`
      );
    }
  }

  const rawText = await c.req.text();
  if (utf8Encoder.encode(rawText).byteLength > maxBytes) {
    throw new HttpError(
      413,
      'PAYLOAD_TOO_LARGE',
      `Request payload exceeds ${maxBytes} bytes.`
    );
  }
  if (rawText.trim().length === 0) {
    throw new HttpError(400, 'INVALID_REQUEST', 'Request body is required.');
  }
  try {
    return JSON.parse(rawText);
  } catch {
    throw new HttpError(400, 'INVALID_REQUEST', 'Malformed JSON body.');
  }
};
