import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { type LogEntry, createRequestLoggerMiddleware } from './logger';

describe('logger middleware (BE-12.7)', () => {
  it('logs method, path, status, and duration without leaking payload data', async () => {
    const logs: LogEntry[] = [];
    const app = new Hono();
    app.use('*', createRequestLoggerMiddleware((entry) => logs.push(entry)));
    app.get('/api/health', (c) => c.json({ ok: true }));
    app.post('/api/game/submit', (c) => c.json({ error: 'denied' }, 401));

    await app.request('/api/health');
    await app.request('/api/game/submit', {
      method: 'POST',
      body: JSON.stringify({ secret: 'do-not-log' }),
    });

    expect(logs).toHaveLength(2);
    expect(logs[0]).toMatchObject({
      level: 'info',
      method: 'GET',
      path: '/api/health',
      status: 200,
    });
    expect(logs[1]).toMatchObject({
      level: 'warn',
      method: 'POST',
      path: '/api/game/submit',
      status: 401,
    });
    expect(JSON.stringify(logs)).not.toContain('do-not-log');
  });
});
