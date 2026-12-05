import { describe, expect, it, vi } from 'vitest';
import { createJourneyTracker } from './journeys';

describe('Devvit Journeys bounded analytics wrapper (EN-04)', () => {
  it('accepts each of the five enumerated milestone events at most once per session', () => {
    const sink = vi.fn();
    const tracker = createJourneyTracker(sink);

    expect(tracker.trackOnce('tutorial_start')).toBe(true);
    expect(tracker.trackOnce('tutorial_start')).toBe(false);
    expect(tracker.trackOnce('first_move')).toBe(true);
    expect(tracker.trackOnce('valid_solve')).toBe(true);
    expect(tracker.trackOnce('contribution')).toBe(true);
    expect(tracker.trackOnce('stress_report_view')).toBe(true);

    expect(sink).toHaveBeenCalledTimes(5);
    expect(tracker.getRecordedEvents()).toEqual([
      'tutorial_start',
      'first_move',
      'valid_solve',
      'contribution',
      'stress_report_view',
    ]);
  });

  it('absorbs dispatcher failures silently without impacting gameplay', () => {
    const tracker = createJourneyTracker(() => {
      throw new Error('Telemetry offline');
    });
    expect(tracker.trackOnce('valid_solve')).toBe(true);
  });
});
