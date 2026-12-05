import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { RedisConflictError } from '../repositories/redis-repository';
import { ChallengeServiceError } from '../services/challenge-service';
import { ContributionServiceError } from '../services/contribution-service';
import { HttpError, registerErrorHandlers, toHttpError } from './errors';
import { AuthRequiredError } from './identity';

describe('errors middleware (BE-12.5)', () => {
  it('maps domain and infrastructure errors into safe structured HttpError instances', () => {
    expect(toHttpError(new AuthRequiredError())).toMatchObject({
      status: 401,
      code: 'AUTH_REQUIRED',
    });
    expect(
      toHttpError(new ChallengeServiceError('CHALLENGE_NOT_FOUND', 'Missing'))
    ).toMatchObject({
      status: 404,
      code: 'CHALLENGE_NOT_FOUND',
    });
    expect(
      toHttpError(new ContributionServiceError(409, 'ALREADY_CONTRIBUTED', 'Dup'))
    ).toMatchObject({
      status: 409,
      code: 'ALREADY_CONTRIBUTED',
    });
    expect(toHttpError(new RedisConflictError())).toMatchObject({
      status: 503,
      code: 'SERVICE_BUSY',
    });

    const unknown = toHttpError(new Error('SQL syntax / stack secret'));
    expect(unknown).toBeInstanceOf(HttpError);
    expect(unknown.status).toBe(500);
    expect(unknown.code).toBe('INTERNAL_ERROR');
    expect(unknown.message).not.toContain('SQL');
  });

  it('registers global Hono error and 404 handlers returning consistent ApiErrorPayload JSON (BE-12.6)', async () => {
    const reported: Array<{ status: number; code: string }> = [];
    const app = new Hono();
    registerErrorHandlers(app, (_err, info) => {
      reported.push({ status: info.status, code: info.code });
    });

    app.get('/boom', () => {
      throw new Error('sensitive internal stack info');
    });
    app.get('/auth', () => {
      throw new AuthRequiredError();
    });

    const boomRes = await app.request('/boom');
    expect(boomRes.status).toBe(500);
    const boomBody: unknown = await boomRes.json();
    expect(boomBody).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected server error occurred. Please try again.',
      },
    });
    expect(reported).toEqual([{ status: 500, code: 'INTERNAL_ERROR' }]);

    const authRes = await app.request('/auth');
    expect(authRes.status).toBe(401);
    expect(await authRes.json()).toEqual({
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Sign in to save or contribute.',
      },
    });

    const missingRes = await app.request('/missing');
    expect(missingRes.status).toBe(404);
    expect(await missingRes.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route not found.' },
    });
  });
});
