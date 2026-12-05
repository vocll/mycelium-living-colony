import { context } from '@devvit/web/server';
import type { MiddlewareHandler } from 'hono';

export class AuthRequiredError extends Error {
  public readonly status = 401;
  public readonly code = 'AUTH_REQUIRED';

  constructor(message = 'Sign in to save or contribute.') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

export type IdentityReader = () => string | undefined;

export const defaultIdentityReader: IdentityReader = () => context.userId;

/**
 * Returns the trusted Reddit userId from Devvit server context when signed in,
 * or undefined for logged-out individual play. Never reads client headers/JSON.
 */
export const getOptionalAuthenticatedUserId = (
  readIdentity: IdentityReader = defaultIdentityReader
): string | undefined => {
  const userId = readIdentity();
  if (typeof userId !== 'string' || userId.trim().length === 0) {
    return undefined;
  }
  return userId;
};

/**
 * Requires a trusted Devvit server userId, throwing AuthRequiredError (401)
 * when unauthenticated.
 */
export const requireAuthenticatedUserId = (
  readIdentity: IdentityReader = defaultIdentityReader
): string => {
  const userId = getOptionalAuthenticatedUserId(readIdentity);
  if (!userId) {
    throw new AuthRequiredError('Sign in to save or contribute.');
  }
  return userId;
};

export type AuthenticatedVariables = {
  userId: string;
};

/**
 * Hono middleware protecting endpoints that require an authenticated Reddit
 * context. Stores resolved trusted userId on request context variables.
 */
export const createRequireAuthMiddleware = (
  readIdentity: IdentityReader = defaultIdentityReader
): MiddlewareHandler<{ Variables: AuthenticatedVariables }> => {
  return async (c, next) => {
    const userId = requireAuthenticatedUserId(readIdentity);
    c.set('userId', userId);
    await next();
  };
};
