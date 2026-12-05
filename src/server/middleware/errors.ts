import type { Hono } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiErrorPayload } from '../../shared/api';
import { RedisConflictError } from '../repositories/redis-repository';
import { ChallengeServiceError } from '../services/challenge-service';
import { ContributionServiceError } from '../services/contribution-service';
import { AuthRequiredError } from './identity';

export class HttpError extends Error {
  public readonly status: ContentfulStatusCode;
  public readonly code: string;

  constructor(status: ContentfulStatusCode, code: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

const mapStatusCode = (status: number): ContentfulStatusCode => {
  switch (status) {
    case 400:
    case 401:
    case 403:
    case 404:
    case 409:
    case 413:
    case 422:
    case 500:
    case 503:
      return status;
    default:
      return 500;
  }
};

/**
 * Converts known domain/service exceptions into structured, client-safe HttpErrors
 * without ever leaking raw stack traces or internal details.
 */
export const toHttpError = (error: unknown): HttpError => {
  if (error instanceof HttpError) {
    return error;
  }
  if (error instanceof AuthRequiredError) {
    return new HttpError(401, error.code, error.message);
  }
  if (error instanceof ChallengeServiceError) {
    if (
      error.code === 'CHALLENGE_NOT_FOUND' ||
      error.code === 'WEEKLY_UNIVERSE_NOT_FOUND'
    ) {
      return new HttpError(404, error.code, error.message);
    }
    return new HttpError(500, error.code, 'Daily challenge configuration error.');
  }
  if (error instanceof ContributionServiceError) {
    return new HttpError(
      mapStatusCode(error.status),
      error.code,
      error.message
    );
  }
  if (error instanceof RedisConflictError) {
    return new HttpError(
      503,
      'SERVICE_BUSY',
      'Colony state was updated concurrently. Please retry.'
    );
  }
  return new HttpError(
    500,
    'INTERNAL_ERROR',
    'An unexpected server error occurred. Please try again.'
  );
};

export type ErrorReporter = (
  error: unknown,
  contextInfo: { method: string; path: string; status: number; code: string }
) => void;

/**
 * Registers global Hono `onError` and `notFound` handlers returning uniform
 * ApiErrorPayload JSON without leaking stack traces.
 */
export const registerErrorHandlers = <E extends { Variables?: Record<string, unknown> }>(
  app: Hono<E>,
  reportError: ErrorReporter = (err, info) => {
    if (info.status >= 500) {
      console.error(
        `[MYCELIUM] ${info.method} ${info.path} -> ${info.status} (${info.code}):`,
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }
): void => {
  app.onError((error, c) => {
    const httpErr = toHttpError(error);
    reportError(error, {
      method: c.req.method,
      path: c.req.path,
      status: httpErr.status,
      code: httpErr.code,
    });
    const payload: ApiErrorPayload = {
      error: {
        code: httpErr.code,
        message: httpErr.message,
      },
    };
    return c.json(payload, httpErr.status);
  });

  app.notFound((c) => {
    const payload: ApiErrorPayload = {
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    };
    return c.json(payload, 404);
  });
};
