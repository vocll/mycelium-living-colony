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
  it('progresses deterministically across build drag, test, cut-fail, backup drag-verify, and colony scenes', () => {
    const grab = getTutorialFrameState(0.4);
    expect(grab.stepIndex).toBe(0);
    expect(grab.budgetUsed).toBe(8);
    expect(grab.dragSourceNodeId).toBe('B');
    expect(grab.bToT5State).toBe('available');

    const draggingB = getTutorialFrameState(1.9);
    expect(draggingB.cursor.draggingFrom).toBeDefined();
    expect(draggingB.snappedTargetId).toBe('T5');
    expect(draggingB.bToT5State).toBe('available');

    const connected = getTutorialFrameState(2.5);
    expect(connected.budgetUsed).toBe(9);
    expect(connected.bToT5State).toBe('selected');
    expect(connected.bToT5Flash).toBe(true);

    const testing = getTutorialFrameState(5.2);
    expect(testing.stepIndex).toBe(1);
    expect(testing.showTesting).toBe(true);

    const cutFail = getTutorialFrameState(8.0);
    expect(cutFail.stepIndex).toBe(2);
    expect(cutFail.bToT5State).toBe('failed');
    expect(cutFail.t5Disconnected).toBe(true);
    expect(cutFail.showCutAlert).toBe(true);

    const draggingBackupA = getTutorialFrameState(11.8);
    expect(draggingBackupA.stepIndex).toBe(3);
    expect(draggingBackupA.dragSourceNodeId).toBe('A');
    expect(draggingBackupA.cursor.draggingFrom).toBeDefined();
    expect(draggingBackupA.snappedTargetId).toBe('T5');

    const repaired = getTutorialFrameState(14.0);
    expect(repaired.stepIndex).toBe(3);
    expect(repaired.budgetUsed).toBe(10);
    expect(repaired.aToT5State).toBe('selected');
    expect(repaired.showVerified).toBe(true);

    const colony = getTutorialFrameState(16.6);
    expect(colony.stepIndex).toBe(4);
    expect(colony.showCollectivePanel).toBe(true);
    expect(colony.colonyVersion).toBe(2);
    expect(colony.colonyVulnerability).toBe(1);
    expect(formatTimelineTime(TUTORIAL_DURATION_SECONDS)).toBe('0:18');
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
    fireEvent.change(slider, { target: { value: '16.6' } });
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
