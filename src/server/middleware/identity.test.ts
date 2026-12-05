import { createDevvitTest } from '@devvit/test/server/vitest';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import {
  AuthRequiredError,
  type AuthenticatedVariables,
  createRequireAuthMiddleware,
  getOptionalAuthenticatedUserId,
  requireAuthenticatedUserId,
} from './identity';

const authenticatedTest = createDevvitTest({
  userId: 't2_trusted_player',
  username: 'trusted_player',
});

describe('identity middleware (BE-12.1)', () => {
  authenticatedTest(
    'resolves trusted userId from Devvit server context',
    () => {
      expect(getOptionalAuthenticatedUserId()).toBe('t2_trusted_player');
      expect(requireAuthenticatedUserId()).toBe('t2_trusted_player');
    }
  );

  it('returns undefined when unauthenticated and throws 401 AuthRequiredError on protected calls', () => {
    expect(getOptionalAuthenticatedUserId(() => undefined)).toBeUndefined();
    expect(getOptionalAuthenticatedUserId(() => '   ')).toBeUndefined();

    expect(() => requireAuthenticatedUserId(() => undefined)).toThrowError(
      AuthRequiredError
    );
    try {
      requireAuthenticatedUserId(() => undefined);
    } catch (err) {
      expect(err).toMatchObject({ status: 401, code: 'AUTH_REQUIRED' });
    }
  });

  it('protects Hono routes via createRequireAuthMiddleware (BE-12.2)', async () => {
    const makeApp = (uid: string | undefined) => {
      const app = new Hono<{ Variables: AuthenticatedVariables }>();
      app.onError((err, c) => {
        if (err instanceof AuthRequiredError) {
          return c.json(
            { error: { code: err.code, message: err.message } },
            401
          );
        }
        return c.json({ error: { code: 'INTERNAL', message: 'error' } }, 500);
      });
      app.use('/protected/*', createRequireAuthMiddleware(() => uid));
      app.get('/protected/me', (c) => c.json({ userId: c.get('userId') }));
      return app;
    };

    const loggedOutRes = await makeApp(undefined).request('/protected/me');
    expect(loggedOutRes.status).toBe(401);

    const loggedInRes = await makeApp('t2_valid').request('/protected/me');
    expect(loggedInRes.status).toBe(200);
    expect(await loggedInRes.json()).toEqual({ userId: 't2_valid' });
  });
});
