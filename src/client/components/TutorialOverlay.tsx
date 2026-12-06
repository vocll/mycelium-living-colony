import { type CSSProperties, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { requestExpandedMode } from '@devvit/web/client';
import {
  type TutorialPoint,
  type TutorialPointerHintTone,
  TUTORIAL_COORDS,
  TUTORIAL_DURATION_SECONDS,
  TUTORIAL_STEPS,
  formatTimelineTime,
  getTutorialFrameState,
} from './tutorial-timeline';
import {
  CloseIcon,
  MyceliumLogoIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  StepNextIcon,
  StepPrevIcon,
} from './ui/Icons';

type TutorialOverlayProps = {
  visible: boolean;
  onDismiss?: () => void;
};

type ScrubberCssVars = CSSProperties & {
  '--slider-progress': string;
};

const prefersReducedMotionOnMount = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

const BASE_CONNECTED_SEGMENTS = [
  { from: TUTORIAL_COORDS.hub, to: TUTORIAL_COORDS.relayA },
  { from: TUTORIAL_COORDS.hub, to: TUTORIAL_COORDS.relayB },
  { from: TUTORIAL_COORDS.relayA, to: TUTORIAL_COORDS.relayB },
  { from: TUTORIAL_COORDS.relayA, to: TUTORIAL_COORDS.t1 },
  { from: TUTORIAL_COORDS.t1, to: TUTORIAL_COORDS.t2 },
  { from: TUTORIAL_COORDS.relayB, to: TUTORIAL_COORDS.t2 },
  { from: TUTORIAL_COORDS.relayA, to: TUTORIAL_COORDS.t3 },
  { from: TUTORIAL_COORDS.t3, to: TUTORIAL_COORDS.t4 },
  { from: TUTORIAL_COORDS.relayB, to: TUTORIAL_COORDS.t4 },
] as const;

const SWEEP_SEGMENT_MAP: readonly number[] = [0, 3, 5, 8, -1];

const RELAY_NODES: readonly { id: 'A' | 'B'; pt: TutorialPoint }[] = [
  { id: 'A', pt: TUTORIAL_COORDS.relayA },
  { id: 'B', pt: TUTORIAL_COORDS.relayB },
];

const TARGET_DIAMONDS = [
  { id: 'T1', point: TUTORIAL_COORDS.t1 },
  { id: 'T2', point: TUTORIAL_COORDS.t2 },
  { id: 'T3', point: TUTORIAL_COORDS.t3 },
  { id: 'T4', point: TUTORIAL_COORDS.t4 },
  { id: 'T5', point: TUTORIAL_COORDS.t5 },
] as const;

const B_TO_T5_MIDPOINT: TutorialPoint = {
  x: (TUTORIAL_COORDS.relayB.x + TUTORIAL_COORDS.t5.x) / 2,
  y: (TUTORIAL_COORDS.relayB.y + TUTORIAL_COORDS.t5.y) / 2,
};

const A_TO_T5_MIDPOINT: TutorialPoint = {
  x: (TUTORIAL_COORDS.relayA.x + TUTORIAL_COORDS.t5.x) / 2,
  y: (TUTORIAL_COORDS.relayA.y + TUTORIAL_COORDS.t5.y) / 2,
};

const BLOCKED_PATH: readonly TutorialPoint[] = [
  TUTORIAL_COORDS.hub,
  TUTORIAL_COORDS.relayB,
  B_TO_T5_MIDPOINT,
];

const REROUTE_PATH: readonly TutorialPoint[] = [
  TUTORIAL_COORDS.hub,
  TUTORIAL_COORDS.relayA,
  TUTORIAL_COORDS.t5,
];

const HINT_TONE_COLORS: Record<TutorialPointerHintTone, string> = {
  info: 'var(--color-border)',
  action: 'var(--color-secondary)',
  snap: 'var(--color-focus)',
  warn: 'var(--color-error)',
  good: 'var(--color-primary)',
};

const samplePolyline = (points: readonly TutorialPoint[], progress: number): TutorialPoint => {
  const clamped = Math.max(0, Math.min(1, progress));
  const segCount = points.length - 1;
  if (segCount <= 0) {
    return points[0] ?? { x: 0, y: 0 };
  }
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const start = points[idx]!;
  const end = points[idx + 1]!;
  return {
    x: start.x + (end.x - start.x) * localT,
    y: start.y + (end.y - start.y) * localT,
  };
};

/**
 * Interactive calm 32s 6-step beginner "How it works" walkthrough player with
 * 0.75x / 1x playback speed control, on-canvas pointer hints, cut signal stop,
 * backup reroute proof, and accessible scrubber/keyboard navigation.
 */
export const TutorialOverlay = ({ visible, onDismiss }: TutorialOverlayProps) => {
  if (!visible) {
    return null;
  }

  return <TutorialPlayer {...(onDismiss ? { onDismiss } : {})} />;
};

type TutorialPlayerProps = {
  onDismiss?: () => void;
};

const TutorialPlayer = ({ onDismiss }: TutorialPlayerProps) => {
  const headingId = useId();
  const scrubberId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [paused, setPaused] = useState<boolean>(prefersReducedMotionOnMount);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 0.75>(1);

  useEffect(() => {
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    return () => window.clearTimeout(focusTimer);
  }, []);

  useEffect(() => {
    if (paused) {
      return;
    }
    const tickMs = 33;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + (tickMs / 1000) * playbackSpeed;
        return next >= TUTORIAL_DURATION_SECONDS ? 0 : next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [paused, playbackSpeed]);

  const frame = getTutorialFrameState(elapsedSeconds);
  const progressPercent = Math.max(
    0,
    Math.min(100, (elapsedSeconds / TUTORIAL_DURATION_SECONDS) * 100)
  );
  const scrubberStyle: ScrubberCssVars = {
    '--slider-progress': `${progressPercent.toFixed(1)}%`,
  };

  const jumpToStep = (index: number) => {
    const safeIdx =
      ((index % TUTORIAL_STEPS.length) + TUTORIAL_STEPS.length) %
      TUTORIAL_STEPS.length;
    const step = TUTORIAL_STEPS[safeIdx];
    if (step) {
      setElapsedSeconds(paused ? step.heroSec : step.startSec + 0.05);
    }
  };

  const handleContainerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type === 'range') {
      return;
    }
    if (event.key === ' ' && !(target instanceof HTMLButtonElement)) {
      event.preventDefault();
      setPaused((prev) => !prev);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      jumpToStep(frame.stepIndex - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      jumpToStep(frame.stepIndex + 1);
    }
  };

  const activeSweepSegIndex =
    frame.activeTestSweepIndex !== null
      ? (SWEEP_SEGMENT_MAP[frame.activeTestSweepIndex] ?? -99)
      : -99;

  const blockedDot =
    frame.blockedFlowProgress !== null
      ? samplePolyline(BLOCKED_PATH, Math.min(1, frame.blockedFlowProgress / 0.85))
      : null;

  const rerouteDot =
    frame.rerouteFlowProgress !== null
      ? samplePolyline(REROUTE_PATH, frame.rerouteFlowProgress)
      : null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={headingId}
      onKeyDown={handleContainerKeyDown}
      className="mycelium-tutorial-popover text-[var(--color-text)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-raised)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <MyceliumLogoIcon
            size={18}
            className="text-[var(--color-primary)] shrink-0"
          />
          <h2 id={headingId} className="text-sm font-semibold truncate">
            How MYCELIUM Works
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setPlaybackSpeed((prev) => (prev === 1 ? 0.75 : 1))}
            aria-label={
              playbackSpeed === 1
                ? 'Playback speed 1x. Switch to 0.75x slower playback'
                : 'Playback speed 0.75x. Switch to 1x normal playback'
            }
            className="mycelium-touch-control inline-flex items-center justify-center min-h-[32px] rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-semibold font-mono text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer transition-colors"
          >
            {playbackSpeed === 1 ? '1x' : '0.75x'}
          </button>
          <button
            type="button"
            onClick={() => setPaused((prev) => !prev)}
            className="mycelium-touch-control inline-flex items-center gap-1 min-h-[32px] rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer transition-colors"
          >
            {paused ? <PlayIcon size={11} /> : <PauseIcon size={11} />}
            <span>{paused ? 'Play' : 'Pause'}</span>
          </button>
          {onDismiss && (
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onDismiss}
              aria-label="Close tutorial"
              className="mycelium-touch-control inline-flex items-center justify-center min-h-[32px] min-w-[32px] rounded-[var(--radius-md)] border border-transparent text-[var(--color-text-muted)] hover:border-[var(--color-border)] hover:text-[var(--color-text)] cursor-pointer transition-colors"
            >
              <CloseIcon size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Interactive animated visual stage */}
      <div
        role="button"
        tabIndex={0}
        aria-label={
          paused
            ? 'Resume animated tutorial preview'
            : 'Pause animated tutorial preview'
        }
        onClick={() => setPaused((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            setPaused((prev) => !prev);
          }
        }}
        className="relative bg-[var(--color-bg)] px-3 pt-2.5 pb-2 cursor-pointer focus-visible:outline-none"
      >
        <svg
          viewBox="0 0 360 200"
          role="img"
          aria-label={`Animated demonstration step ${frame.stepIndex + 1}: ${frame.step.title}`}
          className="block w-full h-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)]"
        >
          {/* Top mini HUD */}
          <rect
            x="8"
            y="6"
            width="96"
            height="19"
            rx="9.5"
            fill="var(--color-surface-raised)"
            stroke="var(--color-border)"
            strokeWidth="1"
          />
          <text
            x="56"
            y="18.5"
            textAnchor="middle"
            fill="var(--color-text)"
            fontSize="9.5"
            fontWeight="600"
          >
            {`Budget: ${frame.budgetUsed} / 10`}
          </text>

          <rect
            x="110"
            y="6"
            width="148"
            height="19"
            rx="9.5"
            fill="var(--color-surface-raised)"
            stroke={
              frame.showVerified ? 'var(--color-primary)' : 'var(--color-border-subtle)'
            }
            strokeWidth="1"
          />
          <text
            x="184"
            y="18.5"
            textAnchor="middle"
            fill={frame.showVerified ? 'var(--color-primary)' : 'var(--color-text-muted)'}
            fontSize="9"
            fontWeight="600"
          >
            {frame.hudGoalLabel}
          </text>

          <rect
            x="264"
            y="6"
            width="88"
            height="19"
            rx="9.5"
            fill="var(--color-surface-raised)"
            stroke="var(--color-border)"
            strokeWidth="1"
          />
          <text
            x="308"
            y="18.5"
            textAnchor="middle"
            fill="var(--color-primary)"
            fontSize="9.5"
            fontWeight="600"
          >
            Par Cost: 10
          </text>

          {!frame.showCollectivePanel ? (
            <g>
              {BASE_CONNECTED_SEGMENTS.map((seg, idx) => {
                const isSwept = idx === activeSweepSegIndex;
                return (
                  <g key={idx}>
                    {isSwept && (
                      <line
                        x1={seg.from.x}
                        y1={seg.from.y}
                        x2={seg.to.x}
                        y2={seg.to.y}
                        stroke="var(--color-accent)"
                        strokeOpacity="0.45"
                        strokeWidth={9}
                        strokeLinecap="round"
                      />
                    )}
                    <line
                      x1={seg.from.x}
                      y1={seg.from.y}
                      x2={seg.to.x}
                      y2={seg.to.y}
                      stroke={isSwept ? 'var(--color-accent)' : 'var(--edge-selected)'}
                      strokeWidth={isSwept ? 3.5 : 2.8}
                      strokeDasharray={isSwept ? '5 4' : undefined}
                      strokeLinecap="round"
                    />
                    {!paused && !isSwept && (
                      <line
                        x1={seg.from.x}
                        y1={seg.from.y}
                        x2={seg.to.x}
                        y2={seg.to.y}
                        stroke="var(--edge-flow)"
                        strokeWidth={1.3}
                        strokeDasharray="4 14"
                        strokeLinecap="round"
                        className={
                          frame.showVerified
                            ? 'edge-flow-pulse-verified'
                            : 'edge-flow-pulse-seed'
                        }
                      />
                    )}
                  </g>
                );
              })}

              {/* Highlighted safe reroute backbone S -> A when rerouteDemoActive */}
              {frame.rerouteDemoActive && (
                <line
                  x1={TUTORIAL_COORDS.hub.x}
                  y1={TUTORIAL_COORDS.hub.y}
                  x2={TUTORIAL_COORDS.relayA.x}
                  y2={TUTORIAL_COORDS.relayA.y}
                  stroke="var(--color-primary)"
                  strokeOpacity="0.4"
                  strokeWidth={8}
                  strokeLinecap="round"
                />
              )}

              {/* Edge A -> T5 (backup edge) */}
              {frame.rerouteDemoActive && (
                <line
                  x1={TUTORIAL_COORDS.relayA.x}
                  y1={TUTORIAL_COORDS.relayA.y}
                  x2={TUTORIAL_COORDS.t5.x}
                  y2={TUTORIAL_COORDS.t5.y}
                  stroke="var(--color-primary)"
                  strokeOpacity="0.4"
                  strokeWidth={8}
                  strokeLinecap="round"
                />
              )}
              <line
                x1={TUTORIAL_COORDS.relayA.x}
                y1={TUTORIAL_COORDS.relayA.y}
                x2={TUTORIAL_COORDS.t5.x}
                y2={TUTORIAL_COORDS.t5.y}
                stroke={
                  frame.aToT5State === 'selected'
                    ? 'var(--edge-selected)'
                    : frame.aToT5State === 'highlighted'
                      ? 'var(--color-accent)'
                      : 'var(--edge-available)'
                }
                strokeWidth={frame.aToT5State === 'selected' ? 3.5 : 2}
                strokeDasharray={frame.aToT5State === 'selected' ? undefined : '5 4'}
                strokeLinecap="round"
              />
              {frame.aToT5State !== 'selected' && (
                <g transform={`translate(${A_TO_T5_MIDPOINT.x}, ${A_TO_T5_MIDPOINT.y})`}>
                  <rect
                    x="-9"
                    y="-7"
                    width="18"
                    height="14"
                    rx="4"
                    fill="var(--color-surface-raised)"
                    stroke={
                      frame.aToT5State === 'highlighted'
                        ? 'var(--color-accent)'
                        : 'var(--color-border)'
                    }
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="3.2"
                    textAnchor="middle"
                    fill="var(--color-text-muted)"
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    1
                  </text>
                </g>
              )}
              {frame.aToT5State === 'selected' && !paused && (
                <line
                  x1={TUTORIAL_COORDS.relayA.x}
                  y1={TUTORIAL_COORDS.relayA.y}
                  x2={TUTORIAL_COORDS.t5.x}
                  y2={TUTORIAL_COORDS.t5.y}
                  stroke="var(--edge-flow)"
                  strokeWidth={1.6}
                  strokeDasharray="5 12"
                  strokeLinecap="round"
                  className={
                    frame.showVerified ? 'edge-flow-pulse-verified' : 'edge-flow-pulse'
                  }
                />
              )}
              {frame.aToT5Flash && (
                <line
                  x1={TUTORIAL_COORDS.relayA.x}
                  y1={TUTORIAL_COORDS.relayA.y}
                  x2={TUTORIAL_COORDS.t5.x}
                  y2={TUTORIAL_COORDS.t5.y}
                  stroke="var(--edge-flow)"
                  strokeWidth={9}
                  strokeLinecap="round"
                  className="edge-connect-flash"
                />
              )}

              {/* Edge B -> T5 (featured cut edge) */}
              {activeSweepSegIndex === -1 && (
                <line
                  x1={TUTORIAL_COORDS.relayB.x}
                  y1={TUTORIAL_COORDS.relayB.y}
                  x2={TUTORIAL_COORDS.t5.x}
                  y2={TUTORIAL_COORDS.t5.y}
                  stroke="var(--color-accent)"
                  strokeOpacity="0.45"
                  strokeWidth={9}
                  strokeLinecap="round"
                />
              )}
              <line
                x1={TUTORIAL_COORDS.relayB.x}
                y1={TUTORIAL_COORDS.relayB.y}
                x2={TUTORIAL_COORDS.t5.x}
                y2={TUTORIAL_COORDS.t5.y}
                stroke={
                  activeSweepSegIndex === -1
                    ? 'var(--color-accent)'
                    : frame.bToT5State === 'failed'
                      ? 'var(--edge-failed)'
                      : frame.bToT5State === 'selected'
                        ? 'var(--edge-selected)'
                        : 'var(--edge-available)'
                }
                strokeOpacity={frame.rerouteDemoActive ? 0.5 : 1}
                strokeWidth={frame.bToT5State === 'available' ? 2 : 3.4}
                strokeDasharray={
                  frame.bToT5State === 'failed'
                    ? '6 4'
                    : frame.bToT5State === 'available' || activeSweepSegIndex === -1
                      ? '5 4'
                      : undefined
                }
                strokeLinecap="round"
              />
              {frame.bToT5State === 'available' && (
                <g transform={`translate(${B_TO_T5_MIDPOINT.x}, ${B_TO_T5_MIDPOINT.y})`}>
                  <rect
                    x="-9"
                    y="-7"
                    width="18"
                    height="14"
                    rx="4"
                    fill="var(--color-surface-raised)"
                    stroke="var(--color-border)"
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="3.2"
                    textAnchor="middle"
                    fill="var(--color-text-muted)"
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    1
                  </text>
                </g>
              )}
              {frame.bToT5State === 'selected' && !paused && activeSweepSegIndex !== -1 && (
                <line
                  x1={TUTORIAL_COORDS.relayB.x}
                  y1={TUTORIAL_COORDS.relayB.y}
                  x2={TUTORIAL_COORDS.t5.x}
                  y2={TUTORIAL_COORDS.t5.y}
                  stroke="var(--edge-flow)"
                  strokeWidth={1.6}
                  strokeDasharray="5 12"
                  strokeLinecap="round"
                  className={
                    frame.showVerified ? 'edge-flow-pulse-verified' : 'edge-flow-pulse'
                  }
                />
              )}
              {frame.bToT5Flash && (
                <line
                  x1={TUTORIAL_COORDS.relayB.x}
                  y1={TUTORIAL_COORDS.relayB.y}
                  x2={TUTORIAL_COORDS.t5.x}
                  y2={TUTORIAL_COORDS.t5.y}
                  stroke="var(--edge-flow)"
                  strokeWidth={9}
                  strokeLinecap="round"
                  className="edge-connect-flash"
                />
              )}
              {frame.bToT5State === 'failed' && (
                <g transform={`translate(${B_TO_T5_MIDPOINT.x}, ${B_TO_T5_MIDPOINT.y})`}>
                  <rect
                    x={frame.rerouteDemoActive ? '-21' : '-12'}
                    y="-8"
                    width={frame.rerouteDemoActive ? '42' : '24'}
                    height="16"
                    rx="5"
                    fill="var(--color-surface-raised)"
                    stroke="var(--edge-failed)"
                    strokeWidth="1.2"
                  />
                  <text
                    x="0"
                    y="3.2"
                    textAnchor="middle"
                    fill="var(--color-error)"
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    {frame.rerouteDemoActive ? 'Cut OK' : 'X Cut'}
                  </text>
                </g>
              )}

              {/* Step 4 Blocked Signal Flow Packet stopping at red X cut */}
              {blockedDot && (
                <g pointerEvents="none">
                  <circle
                    cx={blockedDot.x}
                    cy={blockedDot.y}
                    r="5.5"
                    fill="var(--color-error)"
                    fillOpacity="0.28"
                  />
                  <circle
                    cx={blockedDot.x}
                    cy={blockedDot.y}
                    r="3.2"
                    fill="var(--color-error)"
                    stroke="var(--color-bg)"
                    strokeWidth="1"
                  />
                </g>
              )}

              {/* Step 5 Rerouted Signal Flow Packet traveling S -> A -> T5 around cut */}
              {rerouteDot && (
                <g pointerEvents="none">
                  <circle
                    cx={rerouteDot.x}
                    cy={rerouteDot.y}
                    r="6.5"
                    fill="var(--color-primary)"
                    fillOpacity="0.32"
                  />
                  <circle
                    cx={rerouteDot.x}
                    cy={rerouteDot.y}
                    r="3.4"
                    fill="var(--edge-flow)"
                    stroke="var(--color-bg)"
                    strokeWidth="1"
                  />
                </g>
              )}

              {/* Crisp animated drag wire + floating +1 pill while cursor drags */}
              {frame.cursor.draggingFrom && (
                <g pointerEvents="none" data-tutorial-drag="true">
                  <line
                    x1={frame.cursor.draggingFrom.x}
                    y1={frame.cursor.draggingFrom.y}
                    x2={frame.cursor.x}
                    y2={frame.cursor.y}
                    stroke={
                      frame.snappedTargetId ? 'var(--color-primary)' : 'var(--color-focus)'
                    }
                    strokeOpacity={frame.snappedTargetId ? 0.36 : 0.22}
                    strokeWidth={frame.snappedTargetId ? 8 : 6}
                    strokeLinecap="round"
                  />
                  <line
                    x1={frame.cursor.draggingFrom.x}
                    y1={frame.cursor.draggingFrom.y}
                    x2={frame.cursor.x}
                    y2={frame.cursor.y}
                    stroke={
                      frame.snappedTargetId ? 'var(--color-primary)' : 'var(--color-focus)'
                    }
                    strokeWidth="2.8"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                    className={!paused ? 'edge-drag-preview' : undefined}
                  />
                  <circle
                    cx={frame.cursor.x}
                    cy={frame.cursor.y}
                    r={frame.snappedTargetId ? 6.5 : 4.5}
                    fill={
                      frame.snappedTargetId ? 'var(--color-primary)' : 'var(--color-focus)'
                    }
                    fillOpacity={0.35}
                  />
                  <circle
                    cx={frame.cursor.x}
                    cy={frame.cursor.y}
                    r={2.5}
                    fill="var(--color-bg)"
                    stroke="var(--color-focus)"
                    strokeWidth="1.3"
                  />
                  {frame.dragCostBadge && (
                    <g
                      transform={`translate(${Math.min(338, Math.max(24, frame.cursor.x - 18))}, ${Math.max(38, frame.cursor.y - 18)})`}
                    >
                      <rect
                        x="-12"
                        y="-8"
                        width="24"
                        height="16"
                        rx="6"
                        fill="var(--color-surface-raised)"
                        stroke="var(--color-primary)"
                        strokeWidth="1.2"
                      />
                      <text
                        x="0"
                        y="3.2"
                        textAnchor="middle"
                        fill="var(--color-primary)"
                        fontSize="8.8"
                        fontWeight="700"
                      >
                        {frame.dragCostBadge}
                      </text>
                    </g>
                  )}
                </g>
              )}

              {/* Hub S hexagon */}
              <g transform={`translate(${TUTORIAL_COORDS.hub.x}, ${TUTORIAL_COORDS.hub.y})`}>
                {frame.showVerified && (
                  <circle
                    r="16"
                    fill="none"
                    stroke="var(--color-primary)"
                    strokeWidth="1.5"
                    className="node-verified-ring"
                  />
                )}
                <polygon
                  points="0,-11.5 10.5,-5.8 10.5,5.8 0,11.5 -10.5,5.8 -10.5,-5.8"
                  fill="var(--color-surface-raised)"
                  stroke="var(--node-source)"
                  strokeWidth="2.2"
                />
                <text
                  x="0"
                  y="3.2"
                  textAnchor="middle"
                  fill="var(--node-source)"
                  fontSize="9"
                  fontWeight="700"
                >
                  S
                </text>
              </g>

              {/* Relays A & B */}
              {RELAY_NODES.map((relay) => {
                const isGrabbed = frame.dragSourceNodeId === relay.id;
                return (
                  <g key={relay.id} transform={`translate(${relay.pt.x}, ${relay.pt.y})`}>
                    {isGrabbed && (
                      <circle
                        r="16"
                        fill="var(--color-primary)"
                        fillOpacity="0.14"
                        stroke="var(--color-focus)"
                        strokeWidth="2"
                        strokeDasharray="3.5 2.5"
                      />
                    )}
                    <circle
                      r="10"
                      fill="var(--color-surface-raised)"
                      stroke={isGrabbed ? 'var(--color-focus)' : 'var(--node-relay)'}
                      strokeWidth={isGrabbed ? 2.5 : 2}
                    />
                    <text
                      x="0"
                      y="3.2"
                      textAnchor="middle"
                      fill={isGrabbed ? 'var(--color-focus)' : 'var(--node-relay)'}
                      fontSize="9"
                      fontWeight="700"
                    >
                      {relay.id}
                    </text>
                  </g>
                );
              })}

              {/* Target Diamonds T1..T5 */}
              {TARGET_DIAMONDS.map((target) => {
                const isT5 = target.id === 'T5';
                const isUnlinkedT5 = isT5 && frame.t5State === 'unlinked';
                const isFailedT5 = isT5 && frame.t5State === 'disconnected';
                const isTargetGuide = target.id === frame.activeDragTargetId;
                const isTargetSnap = target.id === frame.snappedTargetId;
                const stroke = isFailedT5
                  ? 'var(--color-error)'
                  : isTargetSnap
                    ? 'var(--color-focus)'
                    : isUnlinkedT5
                      ? 'var(--color-warning)'
                      : 'var(--node-target)';
                return (
                  <g
                    key={target.id}
                    transform={`translate(${target.point.x}, ${target.point.y})`}
                  >
                    {isUnlinkedT5 && !isTargetGuide && (
                      <circle
                        r="15"
                        fill="var(--color-warning)"
                        fillOpacity="0.1"
                        stroke="var(--color-warning)"
                        strokeWidth="1.2"
                        strokeDasharray="3 2.5"
                      />
                    )}
                    {isTargetGuide && !isTargetSnap && (
                      <circle
                        r="15.5"
                        fill="none"
                        stroke="var(--color-secondary)"
                        strokeWidth="1.5"
                        strokeDasharray="3.5 3"
                      />
                    )}
                    {isTargetSnap && (
                      <circle
                        r="18"
                        fill="var(--color-primary)"
                        fillOpacity="0.18"
                        stroke="var(--color-focus)"
                        strokeWidth="2"
                        className={!paused ? 'drag-snap-ring' : undefined}
                      />
                    )}
                    {frame.showVerified && (
                      <circle
                        r="16"
                        fill="none"
                        stroke="var(--color-primary)"
                        strokeWidth="1.5"
                        className="node-verified-ring"
                      />
                    )}
                    <polygon
                      points="0,-11.5 11.5,0 0,11.5 -11.5,0"
                      fill="var(--color-surface-raised)"
                      stroke={stroke}
                      strokeWidth={isFailedT5 || isTargetSnap || isUnlinkedT5 ? 2.4 : 2}
                      strokeDasharray={isFailedT5 || isUnlinkedT5 ? '3 2' : undefined}
                    />
                    <text
                      x="0"
                      y="3.2"
                      textAnchor="middle"
                      fill={stroke}
                      fontSize="8.5"
                      fontWeight="700"
                    >
                      {isFailedT5 ? '!' : target.id}
                    </text>
                  </g>
                );
              })}

              {/* Step 1 Beginner Shape Role Callouts */}
              {frame.showRoleCallouts && (
                <g pointerEvents="none">
                  <g transform="translate(254, 36)">
                    <rect
                      x="-58"
                      y="-9"
                      width="116"
                      height="18"
                      rx="6"
                      fill="var(--color-surface-raised)"
                      stroke="var(--node-source)"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3.2"
                      textAnchor="middle"
                      fill="var(--color-text)"
                      fontSize="8.5"
                      fontWeight="700"
                    >
                      Hexagon = Hub (Power)
                    </text>
                  </g>

                  <g transform="translate(46, 82)">
                    <rect
                      x="-38"
                      y="-9"
                      width="76"
                      height="18"
                      rx="6"
                      fill="var(--color-surface-raised)"
                      stroke="var(--node-relay)"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3.2"
                      textAnchor="middle"
                      fill="var(--color-text)"
                      fontSize="8.5"
                      fontWeight="700"
                    >
                      Circle = Relay
                    </text>
                  </g>

                  <g transform="translate(148, 155)">
                    <rect
                      x="-54"
                      y="-8"
                      width="108"
                      height="16"
                      rx="6"
                      fill="var(--color-surface-raised)"
                      stroke="var(--node-target)"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3.2"
                      textAnchor="middle"
                      fill="var(--node-target)"
                      fontSize="8.5"
                      fontWeight="700"
                    >
                      T1–T4: Connected
                    </text>
                  </g>

                  <g transform="translate(302, 155)">
                    <rect
                      x="-50"
                      y="-8"
                      width="100"
                      height="16"
                      rx="6"
                      fill="var(--color-surface-raised)"
                      stroke="var(--color-warning)"
                      strokeWidth="1.2"
                    />
                    <text
                      x="0"
                      y="3.2"
                      textAnchor="middle"
                      fill="var(--color-warning)"
                      fontSize="8.5"
                      fontWeight="700"
                    >
                      T5 = Needs Link!
                    </text>
                  </g>
                </g>
              )}

              {/* Contextual near-node action hints (1. Hold B, 2. Drag to T5, 3. Release!) */}
              {frame.pointerHint && (
                <g
                  pointerEvents="none"
                  transform={`translate(${frame.pointerHint.cx}, ${frame.pointerHint.cy})`}
                >
                  <rect
                    x={-frame.pointerHint.width / 2}
                    y="-9.5"
                    width={frame.pointerHint.width}
                    height="19"
                    rx="7"
                    fill="var(--color-surface-raised)"
                    stroke={HINT_TONE_COLORS[frame.pointerHint.tone]}
                    strokeWidth="1.25"
                  />
                  <text
                    x="0"
                    y="3.3"
                    textAnchor="middle"
                    fill={HINT_TONE_COLORS[frame.pointerHint.tone]}
                    fontSize="9"
                    fontWeight="700"
                  >
                    {frame.pointerHint.text}
                  </text>
                </g>
              )}

              {/* Bottom left status banner */}
              <g transform="translate(8, 169)">
                <rect
                  width="228"
                  height="24"
                  rx="7"
                  fill="var(--color-surface-raised)"
                  stroke={
                    frame.showCutAlert
                      ? 'var(--color-error)'
                      : frame.showVerified
                        ? 'var(--color-primary)'
                        : 'var(--color-secondary)'
                  }
                  strokeWidth="1.2"
                />
                <text
                  x="114"
                  y="15.5"
                  textAnchor="middle"
                  fill={
                    frame.showCutAlert
                      ? 'var(--color-error)'
                      : frame.showVerified
                        ? 'var(--color-primary)'
                        : 'var(--color-secondary)'
                  }
                  fontSize="9"
                  fontWeight="700"
                >
                  {frame.stageActionLabel ?? ''}
                </text>
              </g>

              {/* Bottom right mini "Test the Network" button */}
              <g transform={`translate(${TUTORIAL_COORDS.testButton.x}, ${TUTORIAL_COORDS.testButton.y})`}>
                {frame.pointerHint?.text.startsWith('Click') && (
                  <rect
                    x="-57"
                    y="-15"
                    width="114"
                    height="30"
                    rx="9"
                    fill="none"
                    stroke="var(--color-focus)"
                    strokeWidth="1.4"
                    strokeDasharray="4 3"
                  />
                )}
                <rect
                  x="-54"
                  y="-12"
                  width="108"
                  height="24"
                  rx="7"
                  fill="var(--color-primary)"
                  opacity={frame.cursor.clicking && frame.showTesting ? 0.85 : 1}
                />
                <text
                  x="0"
                  y="3.5"
                  textAnchor="middle"
                  fill="var(--color-bg)"
                  fontSize="9.5"
                  fontWeight="700"
                >
                  Test the Network
                </text>
              </g>
            </g>
          ) : (
            /* Step 6: Leaderboard + Weekly Colony V(G) impact showcase */
            <g>
              <rect
                x="14"
                y="38"
                width="156"
                height="140"
                rx="10"
                fill="var(--color-surface-raised)"
                stroke="var(--color-border)"
                strokeWidth="1.2"
              />
              <text
                x="26"
                y="58"
                fill="var(--color-text)"
                fontSize="10.5"
                fontWeight="700"
              >
                Daily Leaderboard
              </text>
              <rect
                x="24"
                y="70"
                width="136"
                height="32"
                rx="6"
                fill="var(--color-surface)"
                stroke="var(--color-primary)"
                strokeWidth="1.2"
              />
              <text
                x="32"
                y="89.5"
                fill="var(--color-primary)"
                fontSize="10"
                fontWeight="700"
              >
                #1 You · Cost 10 · Par
              </text>
              <text
                x="26"
                y="124"
                fill="var(--color-text)"
                fontSize="9"
                fontWeight="600"
              >
                2-route safety verified
              </text>
              <text
                x="26"
                y="142"
                fill="var(--color-text-muted)"
                fontSize="9"
              >
                Unlocks 1 weekly colony vote
              </text>

              <rect
                x="184"
                y="38"
                width="162"
                height="140"
                rx="10"
                fill="var(--color-surface-raised)"
                stroke={
                  frame.colonyVersion === 2
                    ? 'var(--color-primary)'
                    : 'var(--color-secondary)'
                }
                strokeWidth="1.4"
              />
              <text
                x="196"
                y="58"
                fill="var(--color-text)"
                fontSize="10.5"
                fontWeight="700"
              >
                Weekly Colony ({`v${frame.colonyVersion}`})
              </text>
              <rect
                x="196"
                y="70"
                width="138"
                height="26"
                rx="6"
                fill="var(--color-surface)"
                stroke="var(--color-border)"
                strokeWidth="1"
              />
              <text
                x="265"
                y="86.5"
                textAnchor="middle"
                fill={
                  frame.colonyVulnerability === 1
                    ? 'var(--color-primary)'
                    : 'var(--color-warning)'
                }
                fontSize="10"
                fontWeight="700"
              >
                {`Vulnerability V = ${frame.colonyVulnerability}`}
              </text>
              <text
                x="265"
                y="110"
                textAnchor="middle"
                fill="var(--color-text-muted)"
                fontSize="8.5"
              >
                {frame.colonyVersion === 2
                  ? 'Shared risk reduced!'
                  : 'Back top backup link'}
              </text>
              <rect
                x="206"
                y="121"
                width="118"
                height="26"
                rx="7"
                fill="var(--color-primary)"
              />
              <text
                x="265"
                y="137.5"
                textAnchor="middle"
                fill="var(--color-bg)"
                fontSize="9.5"
                fontWeight="700"
              >
                {frame.colonyVersion === 2 ? 'Vote Synced (+1)' : 'Vote Backup Link'}
              </text>
            </g>
          )}

          {/* Animated miniature pointer cursor */}
          <g transform={`translate(${frame.cursor.x}, ${frame.cursor.y}) scale(1.22)`}>
            {frame.cursor.clicking && (
              <circle
                cx="0"
                cy="0"
                r="10"
                fill="var(--color-primary)"
                fillOpacity="0.28"
                stroke="var(--color-primary)"
                strokeWidth="1.5"
              />
            )}
            <polygon
              points="0,0 0,13 3.5,10 6,15 8,14 5.5,9 10,8.5"
              fill="var(--color-text)"
              stroke="var(--color-bg)"
              strokeWidth="1.15"
            />
          </g>
        </svg>

        {paused && (
          <div className="mt-1.5 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-text)]">
              <PlayIcon size={11} />
              <span>Paused · Click to resume</span>
            </span>
          </div>
        )}
      </div>

      {/* Player controls, scrubber, step caption & stepper dots */}
      <div className="flex flex-col gap-2.5 border-t border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3.5 py-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={scrubberId} className="visually-hidden">
            Seek tutorial timeline
          </label>
          <input
            id={scrubberId}
            type="range"
            min={0}
            max={TUTORIAL_DURATION_SECONDS}
            step={0.05}
            value={Number(elapsedSeconds.toFixed(2))}
            aria-valuetext={`${formatTimelineTime(elapsedSeconds)} of ${formatTimelineTime(TUTORIAL_DURATION_SECONDS)} (${playbackSpeed}x)`}
            onChange={(event) => {
              setElapsedSeconds(Number(event.target.value));
            }}
            style={scrubberStyle}
            className="mycelium-scrubber"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={paused ? 'Play animation' : 'Pause animation'}
                onClick={() => setPaused((prev) => !prev)}
                className="mycelium-touch-control inline-flex items-center justify-center min-h-[30px] min-w-[30px] rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-raised)] text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer transition-colors"
              >
                {paused ? <PlayIcon size={13} /> : <PauseIcon size={13} />}
              </button>
              <button
                type="button"
                aria-label="Previous step"
                onClick={() => jumpToStep(frame.stepIndex - 1)}
                className="mycelium-touch-control inline-flex items-center justify-center min-h-[30px] min-w-[30px] rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-muted)] hover:border-[var(--color-border)] hover:text-[var(--color-text)] cursor-pointer transition-colors"
              >
                <StepPrevIcon size={13} />
              </button>
              <button
                type="button"
                aria-label="Next step"
                onClick={() => jumpToStep(frame.stepIndex + 1)}
                className="mycelium-touch-control inline-flex items-center justify-center min-h-[30px] min-w-[30px] rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-muted)] hover:border-[var(--color-border)] hover:text-[var(--color-text)] cursor-pointer transition-colors"
              >
                <StepNextIcon size={13} />
              </button>
              <button
                type="button"
                aria-label="Replay tutorial"
                onClick={() => {
                  setElapsedSeconds(0);
                  setPaused(false);
                }}
                className="mycelium-touch-control inline-flex items-center justify-center min-h-[30px] min-w-[30px] rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-muted)] hover:border-[var(--color-border)] hover:text-[var(--color-text)] cursor-pointer transition-colors"
              >
                <ResetIcon size={13} />
              </button>
            </div>

            <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
              {formatTimelineTime(elapsedSeconds)} / {formatTimelineTime(TUTORIAL_DURATION_SECONDS)}
              {playbackSpeed === 0.75 ? ' · 0.75x' : ''}
            </span>
          </div>
        </div>

        <div className="text-center px-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-secondary)]">
            {frame.step.label}
          </p>
          <p className="mt-0.5 text-sm font-bold text-[var(--color-text)]">
            {frame.step.title}
          </p>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            {frame.step.caption}
          </p>
        </div>

        <div className="flex items-center justify-center gap-1.5" role="group" aria-label="Tutorial steps">
          {TUTORIAL_STEPS.map((step) => {
            const active = step.index === frame.stepIndex;
            return (
              <button
                key={step.index}
                type="button"
                aria-label={`Jump to ${step.label}: ${step.title}`}
                aria-current={active ? 'step' : undefined}
                onClick={() => jumpToStep(step.index)}
                className={`h-2 rounded-[var(--radius-pill)] transition-all cursor-pointer border-0 ${
                  active
                    ? 'w-6 bg-[var(--color-primary)]'
                    : 'w-2 bg-[var(--color-border)] hover:bg-[var(--color-secondary)]'
                }`}
              />
            );
          })}
        </div>

        <div className="border-t border-[var(--color-border-subtle)] pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
          <span>
            Keys: U undo · R reset · T test · H guide · Space play/pause · Esc close
          </span>
          <button
            type="button"
            onClick={(event) => {
              void requestExpandedMode(event.nativeEvent, 'guide');
            }}
            className="text-[var(--color-primary)] font-semibold hover:underline cursor-pointer bg-transparent border-0 p-0"
          >
            Open Full Guide
          </button>
        </div>
      </div>
    </div>
  );
};
