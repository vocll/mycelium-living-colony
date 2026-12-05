import { redis } from '@devvit/web/server';
import { Hono } from 'hono';
import type { HealthApiResponse } from '../shared/api';
import { registerErrorHandlers } from './middleware/errors';
import {
  type IdentityReader,
  defaultIdentityReader,
} from './middleware/identity';
import {
  type LogSink,
  createRequestLoggerMiddleware,
  defaultLogSink,
} from './middleware/logger';
import type { RedisClientLike } from './repositories/redis-repository';
import { createChallengeRoutes } from './routes/challenge';
import { createCommunityRoutes } from './routes/community';
import { createGameRoutes } from './routes/game';
import { createLeaderboardRoutes } from './routes/leaderboard';
import { menu } from './routes/menu';
import { triggers } from './routes/triggers';
import {
  type ChallengeCatalog,
  curatedChallengeCatalog,
} from './services/challenge-service';
import { type Clock, systemClock } from './services/time-service';

export type AppDeps = {
  client?: RedisClientLike;
  catalog?: ChallengeCatalog;
  clock?: Clock;
  readIdentity?: IdentityReader;
  seededStateDefault?: boolean;
  logSink?: LogSink;
  mountInternal?: boolean;
};

/**
 * Builds the configured Hono application for all `/api/*` and `/internal/*` routes.
 */
export const createApp = (deps: AppDeps = {}): Hono => {
  const app = new Hono();
  const client = deps.client ?? redis;
  const catalog = deps.catalog ?? curatedChallengeCatalog;
  const clock = deps.clock ?? systemClock;
  const readIdentity = deps.readIdentity ?? defaultIdentityReader;
  const seededStateDefault = deps.seededStateDefault ?? false;

  app.use('/api/*', createRequestLoggerMiddleware(deps.logSink ?? defaultLogSink));
  registerErrorHandlers(app);

  app.get('/api/health', (c) => {
    const payload: HealthApiResponse = { ok: true, service: 'mycelium' };
    return c.json(payload, 200);
  });

  app.route(
    '/api/challenge',
    createChallengeRoutes({
      client,
      catalog,
      clock,
    })
  );
  app.route(
    '/api/game',
    createGameRoutes({
      client,
      catalog,
      clock,
      readIdentity,
    })
  );
  app.route(
    '/api/community',
    createCommunityRoutes({
      client,
      catalog,
      clock,
      readIdentity,
      seededStateDefault,
    })
  );
  app.route(
    '/api/leaderboard',
    createLeaderboardRoutes({
      client,
      catalog,
      clock,
      readIdentity,
    })
  );

  if (deps.mountInternal ?? true) {
    const internal = new Hono();
    internal.route('/menu', menu);
    internal.route('/triggers', triggers);
    app.route('/internal', internal);
  }

  return app;
};
