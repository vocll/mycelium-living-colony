// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TutorialOverlay } from './TutorialOverlay';
import {
  TUTORIAL_DURATION_SECONDS,
  TUTORIAL_STEPS,
  formatTimelineTime,
  getTutorialFrameState,
} from './tutorial-timeline';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Animated How it works player (TutorialOverlay & timeline)', () => {
  it('progresses deterministically across build, test, cut-fail, repair-verify, and colony scenes', () => {
    const start = getTutorialFrameState(0.5);
    expect(start.stepIndex).toBe(0);
    expect(start.budgetUsed).toBe(8);
    expect(start.bToT5State).toBe('available');

    const connected = getTutorialFrameState(2.2);
    expect(connected.budgetUsed).toBe(9);
    expect(connected.bToT5State).toBe('selected');

    const testing = getTutorialFrameState(4.5);
    expect(testing.stepIndex).toBe(1);
    expect(testing.showTesting).toBe(true);

    const cutFail = getTutorialFrameState(7.0);
    expect(cutFail.stepIndex).toBe(2);
    expect(cutFail.bToT5State).toBe('failed');
    expect(cutFail.t5Disconnected).toBe(true);
    expect(cutFail.showCutAlert).toBe(true);

    const repaired = getTutorialFrameState(12.0);
    expect(repaired.stepIndex).toBe(3);
    expect(repaired.budgetUsed).toBe(10);
    expect(repaired.aToT5State).toBe('selected');
    expect(repaired.showVerified).toBe(true);

    const colony = getTutorialFrameState(14.8);
    expect(colony.stepIndex).toBe(4);
    expect(colony.showCollectivePanel).toBe(true);
    expect(colony.colonyVersion).toBe(2);
    expect(colony.colonyVulnerability).toBe(1);
    expect(formatTimelineTime(TUTORIAL_DURATION_SECONDS)).toBe('0:16');
  });

  it('supports stepping, Pause/Play, timeline seek scrubber, Replay, and reduced-motion pause default', () => {
    const onDismiss = vi.fn();
    render(<TutorialOverlay visible={true} onDismiss={onDismiss} />);

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('How MYCELIUM Works')).toBeTruthy();
    expect(screen.getByText(TUTORIAL_STEPS[0]!.title)).toBeTruthy();

    // Jump cleanly with Next Step & Stepper buttons
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByText(TUTORIAL_STEPS[1]!.title)).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: `Jump to ${TUTORIAL_STEPS[2]!.label}: ${TUTORIAL_STEPS[2]!.title}`,
      })
    );
    expect(screen.getByText('Cut Fail: e-b-t5 isolates Shelter (!)')).toBeTruthy();

    // Seek scrubber directly to Step 5 (colony V(G) drop)
    const slider = screen.getByRole('slider', { name: 'Seek tutorial timeline' });
    fireEvent.change(slider, { target: { value: '15.0' } });
    expect(screen.getByText('Weekly Colony (v2)')).toBeTruthy();
    expect(screen.getByText('Vulnerability V = 1')).toBeTruthy();

    // Pause then Replay back to Step 1
    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    expect(screen.getByText('Paused · Click to resume')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replay tutorial' }));
    expect(screen.getByText(TUTORIAL_STEPS[0]!.title)).toBeTruthy();

    // Close dialog fires onDismiss cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Close tutorial' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('respects prefers-reduced-motion: reduce by defaulting paused on open', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );

    render(<TutorialOverlay visible={true} />);
    expect(screen.getByRole('button', { name: 'Play animation' })).toBeTruthy();
    expect(screen.getByText('Paused · Click to resume')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: `Jump to ${TUTORIAL_STEPS[3]!.label}: ${TUTORIAL_STEPS[3]!.title}`,
      })
    );
    expect(screen.getByText('Resilient Network Verified (Par 10)')).toBeTruthy();
  });
});
