import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { HttpError, registerErrorHandlers } from './errors';
import {
  parseContributeRequest,
  parseGameSelectionRequest,
  parseLeaderboardLimit,
  readBoundedJsonBody,
} from './validation';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

describe('validation middleware (BE-12.3)', () => {
  it('accepts clean selection payloads and rejects spoofed cost/userId/valid fields', () => {
    expect(
      parseGameSelectionRequest({
        challengeId: 'daily-2026-12-05',
        selectedEdgeIds: ['e-a-t1', 'e-b-t1'],
      })
    ).toEqual({
      challengeId: 'daily-2026-12-05',
      selectedEdgeIds: ['e-a-t1', 'e-b-t1'],
    });

    for (const badBody of [
      null,
      [],
      { challengeId: '', selectedEdgeIds: [] },
      { challengeId: 'c1', selectedEdgeIds: [123] },
      { challengeId: 'c1', selectedEdgeIds: [], userId: 't2_spoof' },
      { challengeId: 'c1', selectedEdgeIds: [], totalCost: 0 },
      { challengeId: 'c1', selectedEdgeIds: [], valid: true },
      { challengeId: 'c1', selectedEdgeIds: [], elapsedTime: 5 },
    ]) {
      expect(() => parseGameSelectionRequest(badBody)).toThrowError(HttpError);
    }
  });

  it('validates contribute requests and leaderboard limit bounds', () => {
    expect(
      parseContributeRequest({ edgeId: 'e-a-t5', requestId: VALID_UUID })
    ).toEqual({
      edgeId: 'e-a-t5',
      requestId: VALID_UUID,
    });

    expect(() =>
      parseContributeRequest({
        edgeId: 'e-a-t5',
        requestId: 'bad-uuid',
      })
    ).toThrowError(HttpError);

    expect(() =>
      parseContributeRequest({
        edgeId: 'e-a-t5',
        requestId: VALID_UUID,
        userId: 't2_spoof',
      })
    ).toThrowError(HttpError);

    expect(parseLeaderboardLimit(undefined)).toBe(25);
    expect(parseLeaderboardLimit('10')).toBe(10);
    expect(parseLeaderboardLimit('999')).toBe(25);
    expect(() => parseLeaderboardLimit('0')).toThrowError(HttpError);
    expect(() => parseLeaderboardLimit('abc')).toThrowError(HttpError);
  });

  it('enforces bounded JSON payload size and max edge count safeguards (BE-12.4)', async () => {
    const tooManyEdges = Array.from({ length: 65 }, (_, idx) => `e-${idx}`);
    expect(() =>
      parseGameSelectionRequest({
        challengeId: 'daily-2026-12-05',
        selectedEdgeIds: tooManyEdges,
      })
    ).toThrowError(HttpError);

    const app = new Hono();
    registerErrorHandlers(app);
    app.post('/bounded', async (c) => {
      const body = await readBoundedJsonBody(c, 64);
      return c.json({ ok: true, body });
    });

    const okRes = await app.request('/bounded', {
      method: 'POST',
      body: JSON.stringify({ challengeId: 'c1' }),
    });
    expect(okRes.status).toBe(200);

    const largeRes = await app.request('/bounded', {
      method: 'POST',
      body: JSON.stringify({ padding: 'x'.repeat(200) }),
    });
    expect(largeRes.status).toBe(413);
    expect(await largeRes.json()).toMatchObject({
      error: { code: 'PAYLOAD_TOO_LARGE' },
    });

    const badJsonRes = await app.request('/bounded', {
      method: 'POST',
      body: '{not-json',
    });
    expect(badJsonRes.status).toBe(400);
  });
});
