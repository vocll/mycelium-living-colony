import { describe, expect, it } from 'vitest';
import { toPublicValidatedResult } from './api';
import type { ValidatedResult } from './types';

describe('shared API DTO helpers', () => {
  it('strips userId and defensively copies selectedEdgeIds', () => {
    const saved: ValidatedResult = {
      userId: 't2_secret_player',
      challengeId: 'daily-2026-12-05',
      selectedEdgeIds: ['e-a-t1', 'e-a-t5'],
      totalCost: 2,
      valid: true,
      submittedAt: 1796432400000,
    };

    const pub = toPublicValidatedResult(saved);
    expect('userId' in pub).toBe(false);
    expect(pub).toEqual({
      challengeId: 'daily-2026-12-05',
      selectedEdgeIds: ['e-a-t1', 'e-a-t5'],
      totalCost: 2,
      valid: true,
      submittedAt: 1796432400000,
    });

    pub.selectedEdgeIds.push('mutated');
    expect(saved.selectedEdgeIds).toEqual(['e-a-t1', 'e-a-t5']);
  });
});
