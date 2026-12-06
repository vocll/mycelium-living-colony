// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TutorialOverlay } from './TutorialOverlay';
import {
  TUTORIAL_DURATION_SECONDS,
  TUTORIAL_STEPS,
  formatTimelineTime,
  getTutorialFrameState,
} from './tutorial-timeline';

const mockRequestExpandedMode = vi.fn();

vi.mock('@devvit/web/client', () => ({
  requestExpandedMode: (...args: unknown[]) => mockRequestExpandedMode(...args),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Animated How it works player (TutorialOverlay & timeline)', () => {
  it('progresses calmly across 6 beginner steps: goal, drag, test sweep, cut fail, reroute backup, and colony', () => {
    const goal = getTutorialFrameState(1.2);
    expect(goal.stepIndex).toBe(0);
    expect(goal.budgetUsed).toBe(8);
    expect(goal.t5State).toBe('unlinked');
    expect(goal.showRoleCallouts).toBe(true);

    const holdB = getTutorialFrameState(5.6);
    expect(holdB.stepIndex).toBe(1);
    expect(holdB.dragSourceNodeId).toBe('B');
    expect(holdB.pointerHint?.text).toBe('1. Hold B');

    const draggingB = getTutorialFrameState(7.2);
    expect(draggingB.cursor.draggingFrom).toBeDefined();
    expect(draggingB.dragCostBadge).toBe('+1');
    expect(draggingB.pointerHint?.text).toBe('2. Drag to T5 (+1)');
    expect(draggingB.snappedTargetId).toBeNull();

    const snappedB = getTutorialFrameState(8.35);
    expect(snappedB.snappedTargetId).toBe('T5');
    expect(snappedB.pointerHint?.text).toBe('3. Release!');

    const connectedB = getTutorialFrameState(9.0);
    expect(connectedB.budgetUsed).toBe(9);
    expect(connectedB.bToT5State).toBe('selected');
    expect(connectedB.t5State).toBe('linked');
    expect(connectedB.bToT5Flash).toBe(true);

    const testing = getTutorialFrameState(14.0);
    expect(testing.stepIndex).toBe(2);
    expect(testing.showTesting).toBe(true);
    expect(testing.activeTestSweepIndex).not.toBeNull();

    const cutFail = getTutorialFrameState(17.8);
    expect(cutFail.stepIndex).toBe(3);
    expect(cutFail.bToT5State).toBe('failed');
    expect(cutFail.t5Disconnected).toBe(true);
    expect(cutFail.blockedFlowProgress).not.toBeNull();
    expect(cutFail.pointerHint?.text).toBe('Cut off! Only 1 route');

    const draggingBackupA = getTutorialFrameState(23.4);
    expect(draggingBackupA.stepIndex).toBe(4);
    expect(draggingBackupA.dragSourceNodeId).toBe('A');
    expect(draggingBackupA.cursor.draggingFrom).toBeDefined();
    expect(draggingBackupA.snappedTargetId).toBe('T5');

    const rerouteVerified = getTutorialFrameState(26.2);
    expect(rerouteVerified.stepIndex).toBe(4);
    expect(rerouteVerified.budgetUsed).toBe(10);
    expect(rerouteVerified.aToT5State).toBe('selected');
    expect(rerouteVerified.rerouteDemoActive).toBe(true);
    expect(rerouteVerified.showVerified).toBe(true);
    expect(rerouteVerified.pointerHint?.text).toBe('Rerouted via A! Safe');

    const colony = getTutorialFrameState(30.2);
    expect(colony.stepIndex).toBe(5);
    expect(colony.showCollectivePanel).toBe(true);
    expect(colony.colonyVersion).toBe(2);
    expect(colony.colonyVulnerability).toBe(1);
    expect(formatTimelineTime(TUTORIAL_DURATION_SECONDS)).toBe('0:32');
  });

  it('supports 0.75x/1x speed toggle, 6-step navigation, scrubber seek, Pause/Play, and Replay', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<TutorialOverlay visible={true} onDismiss={onDismiss} />);

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('How MYCELIUM Works')).toBeTruthy();
    expect(screen.getByText('Hexagon = Hub (Power)')).toBeTruthy();
    expect(screen.getByText('T5 = Needs Link!')).toBeTruthy();

    // Toggle speed pill 1x -> 0.75x and confirm slower advance
    const speedBtn = screen.getByRole('button', {
      name: /Playback speed 1x/i,
    });
    fireEvent.click(speedBtn);
    expect(screen.getByText('0.75x')).toBeTruthy();
    expect(screen.getByText(/0:00 \/ 0:32 · 0\.75x/)).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const slider = screen.getByRole('slider', { name: 'Seek tutorial timeline' });
    const advancedAtSlow = Number(slider.getAttribute('value'));
    expect(advancedAtSlow).toBeGreaterThan(0.6);
    expect(advancedAtSlow).toBeLessThan(0.9);

    // Jump cleanly with Next Step & Stepper dots across 6 steps
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByText(TUTORIAL_STEPS[1]!.title)).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: `Jump to ${TUTORIAL_STEPS[3]!.label}: ${TUTORIAL_STEPS[3]!.title}`,
      })
    );
    expect(screen.getByText('Cut off! Only 1 route')).toBeTruthy();

    // Seek scrubber directly to Step 6 (colony V(G) drop)
    fireEvent.change(slider, { target: { value: '30.2' } });
    expect(screen.getByText('Weekly Colony (v2)')).toBeTruthy();
    expect(screen.getByText('Vulnerability V = 1')).toBeTruthy();

    // Pause then Replay back to Step 1
    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    expect(screen.getByText('Paused · Click to resume')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replay tutorial' }));
    expect(screen.getByText(TUTORIAL_STEPS[0]!.title)).toBeTruthy();

    // Close dialog fires onDismiss cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Open Full Guide' }));
    expect(mockRequestExpandedMode).toHaveBeenCalledWith(expect.any(MouseEvent), 'guide');

    fireEvent.click(screen.getByRole('button', { name: 'Close tutorial' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('respects prefers-reduced-motion: reduce by defaulting paused on open and jumping to hero frames', () => {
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
        name: `Jump to ${TUTORIAL_STEPS[4]!.label}: ${TUTORIAL_STEPS[4]!.title}`,
      })
    );
    expect(screen.getByText('Rerouted via A! Safe')).toBeTruthy();
    expect(screen.getByText('Verified! Survives ANY cut (10/10)')).toBeTruthy();
  });
});
