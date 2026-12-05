import { createDevvitTest } from '@devvit/test/server/vitest';
import { redis } from '@devvit/web/server';
import { describe, expect } from 'vitest';
import { redisKeys } from '../../shared/constants';

const test = createDevvitTest();

describe('Devvit Redis isolated test harness', () => {
  test('stores and retrieves namespaced challenge JSON', async () => {
    const key = redisKeys.dailyChallenge('2026-12-05');
    const payload = { id: 'daily-2026-12-05', date: '2026-12-05' };
    await redis.set(key, JSON.stringify(payload));
    const raw = await redis.get(key);
    expect(raw).toBeDefined();
    expect(JSON.parse(raw ?? 'null')).toEqual(payload);
  });

  test('isolates Redis state between test runs and supports atomic increments', async () => {
    const key = redisKeys.edgeSupport('2026-11-30');
    expect(await redis.get(redisKeys.dailyChallenge('2026-12-05'))).toBeUndefined();
    await redis.hIncrBy(key, 'e-a-t5', 1);
    await redis.hIncrBy(key, 'e-a-t5', 1);
    expect(await redis.hGet(key, 'e-a-t5')).toBe('2');
  });

  test('supports WATCH / MULTI / EXEC optimistic transactions', async () => {
    const key = redisKeys.weeklyColony('2026-11-30');
    await redis.hSet(key, { version: '1' });
    const tx = await redis.watch(key);
    await tx.multi();
    await tx.hSet(key, { version: '2' });
    const results = await tx.exec();
    expect(Array.isArray(results)).toBe(true);
    expect(await redis.hGet(key, 'version')).toBe('2');
  });
});
