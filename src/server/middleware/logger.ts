import type { MiddlewareHandler } from 'hono';

export type LogEntry = {
  level: 'info' | 'warn' | 'error';
  method: string;
  path: string;
  status: number;
  durationMs: number;
};

export type LogSink = (entry: LogEntry) => void;

export const defaultLogSink: LogSink = (entry) => {
  const line = `[MYCELIUM] ${entry.method} ${entry.path} ${entry.status} (${entry.durationMs}ms)`;
  if (entry.level === 'error') {
    console.error(line);
  } else if (entry.level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
};

/**
 * Lightweight structured request logger recording method, path, HTTP status,
 * and duration without logging user identifiers, tokens, or payloads.
 */
export const createRequestLoggerMiddleware = (
  sink: LogSink = defaultLogSink
): MiddlewareHandler => {
  return async (c, next) => {
    const startMs = Date.now();
    await next();
    const durationMs = Math.max(0, Date.now() - startMs);
    const status = c.res.status;
    const level: LogEntry['level'] =
      status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
    sink({
      level,
      method: c.req.method,
      path: c.req.path,
      status,
      durationMs,
    });
  };
};
