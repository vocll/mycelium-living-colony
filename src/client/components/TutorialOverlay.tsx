import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import {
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

const TARGET_DIAMONDS = [
  { id: 'T1', point: TUTORIAL_COORDS.t1 },
  { id: 'T2', point: TUTORIAL_COORDS.t2 },
  { id: 'T3', point: TUTORIAL_COORDS.t3 },
  { id: 'T4', point: TUTORIAL_COORDS.t4 },
  { id: 'T5', point: TUTORIAL_COORDS.t5 },
] as const;

/**
 * Interactive animated "How it works" walkthrough player inspired by timed
 * mini-tour players: auto-loops visually through connect -> cut -> repair ->
 * verify -> collective colony while obeying reduced-motion and keyboard control.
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

  useEffect(() => {
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    return () => window.clearTimeout(focusTimer);
  }, []);

  useEffect(() => {
    if (paused) {
      return;
    }
    const tickMs = 50;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + tickMs / 1000;
        return next >= TUTORIAL_DURATION_SECONDS ? 0 : next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [paused]);

  const frame = getTutorialFrameState(elapsedSeconds);

  const jumpToStep = (index: number) => {
    const safeIdx =
      ((index % TUTORIAL_STEPS.length) + TUTORIAL_STEPS.length) %
      TUTORIAL_STEPS.length;
    const step = TUTORIAL_STEPS[safeIdx];
    if (step) {
      const targetTime = paused
        ? Math.max(step.startSec + 0.05, step.endSec - 0.45)
        : step.startSec + 0.05;
      setElapsedSeconds(targetTime);
    }
  };

  const handleContainerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type === 'range') {
      return;
    }
    if (
      event.key === ' ' &&
      !(target instanceof HTMLButtonElement)
    ) {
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
          viewBox="0 0 360 176"
          role="img"
          aria-label={`Animated demonstration step ${frame.stepIndex + 1}: ${frame.step.title}`}
          className="block w-full h-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)]"
        >
          {/* Top mini HUD */}
          <rect
            x="10"
            y="8"
            width="106"
            height="20"
            rx="10"
            fill="var(--color-surface-raised)"
            stroke="var(--color-border)"
            strokeWidth="1"
          />
          <text
            x="63"
            y="21"
            textAnchor="middle"
            fill="var(--color-text)"
            fontSize="10"
            fontWeight="600"
          >
            {`Budget: ${frame.budgetUsed} / 10`}
          </text>

          <rect
            x="266"
            y="8"
            width="84"
            height="20"
            rx="10"
            fill="var(--color-surface-raised)"
            stroke="var(--color-border)"
            strokeWidth="1"
          />
          <text
            x="308"
            y="21"
            textAnchor="middle"
            fill="var(--color-primary)"
            fontSize="10"
            fontWeight="600"
          >
            Par Cost: 10
          </text>

          {!frame.showCollectivePanel ? (
            <g>
              {BASE_CONNECTED_SEGMENTS.map((seg, idx) => (
                <g key={idx}>
                  <line
                    x1={seg.from.x}
                    y1={seg.from.y}
                    x2={seg.to.x}
                    y2={seg.to.y}
                    stroke="var(--edge-selected)"
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  {!paused && (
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
              ))}

              {/* Edge A -> T5 (backup edge) */}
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
              {frame.aToT5State === 'selected' && !paused && (
                <line
                  x1={TUTORIAL_COORDS.relayA.x}
                  y1={TUTORIAL_COORDS.relayA.y}
                  x2={TUTORIAL_COORDS.t5.x}
                  y2={TUTORIAL_COORDS.t5.y}
                  stroke="var(--edge-flow)"
                  strokeWidth={1.5}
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
              <line
                x1={TUTORIAL_COORDS.relayB.x}
                y1={TUTORIAL_COORDS.relayB.y}
                x2={TUTORIAL_COORDS.t5.x}
                y2={TUTORIAL_COORDS.t5.y}
                stroke={
                  frame.bToT5State === 'failed'
                    ? 'var(--edge-failed)'
                    : frame.bToT5State === 'selected'
                      ? 'var(--edge-selected)'
                      : 'var(--edge-available)'
                }
                strokeWidth={frame.bToT5State === 'available' ? 2 : 3.5}
                strokeDasharray={
                  frame.bToT5State === 'failed'
                    ? '6 4'
                    : frame.bToT5State === 'available'
                      ? '5 4'
                      : undefined
                }
                strokeLinecap="round"
              />
              {frame.bToT5State === 'selected' && !paused && (
                <line
                  x1={TUTORIAL_COORDS.relayB.x}
                  y1={TUTORIAL_COORDS.relayB.y}
                  x2={TUTORIAL_COORDS.t5.x}
                  y2={TUTORIAL_COORDS.t5.y}
                  stroke="var(--edge-flow)"
                  strokeWidth={1.5}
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
                <g transform="translate(278, 88)">
                  <rect
                    x="-11"
                    y="-8"
                    width="22"
                    height="16"
                    rx="5"
                    fill="var(--color-surface-raised)"
                    stroke="var(--edge-failed)"
                    strokeWidth="1.2"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fill="var(--color-error)"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    X
                  </text>
                </g>
              )}

              {/* Crisp animated drag wire while cursor drags B -> T5 or A -> T5 */}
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
                    strokeOpacity={frame.snappedTargetId ? 0.34 : 0.2}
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
                  points="0,-12 11,-6 11,6 0,12 -11,6 -11,-6"
                  fill="var(--color-surface-raised)"
                  stroke="var(--node-source)"
                  strokeWidth="2.2"
                />
                <text
                  x="0"
                  y="3.5"
                  textAnchor="middle"
                  fill="var(--node-source)"
                  fontSize="9"
                  fontWeight="700"
                >
                  S
                </text>
              </g>

              {/* Relays A & B */}
              {[
                { id: 'A' as const, pt: TUTORIAL_COORDS.relayA },
                { id: 'B' as const, pt: TUTORIAL_COORDS.relayB },
              ].map((relay) => {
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
                      r="10.5"
                      fill="var(--color-surface-raised)"
                      stroke={isGrabbed ? 'var(--color-focus)' : 'var(--node-relay)'}
                      strokeWidth={isGrabbed ? 2.5 : 2}
                    />
                    <text
                      x="0"
                      y="3.5"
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
                const isFailedT5 = target.id === 'T5' && frame.t5Disconnected;
                const isTargetGuide = target.id === frame.activeDragTargetId;
                const isTargetSnap = target.id === frame.snappedTargetId;
                const stroke = isFailedT5
                  ? 'var(--color-error)'
                  : isTargetSnap
                    ? 'var(--color-focus)'
                    : 'var(--node-target)';
                return (
                  <g
                    key={target.id}
                    transform={`translate(${target.point.x}, ${target.point.y})`}
                  >
                    {isTargetGuide && !isTargetSnap && (
                      <circle
                        r="16"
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
                      points="0,-12 12,0 0,12 -12,0"
                      fill="var(--color-surface-raised)"
                      stroke={stroke}
                      strokeWidth={isFailedT5 || isTargetSnap ? 2.5 : 2}
                      strokeDasharray={isFailedT5 ? '3 2' : undefined}
                    />
                    <text
                      x="0"
                      y="3.5"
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

              {/* Bottom left contextual drag / cut / test / verify status banner */}
              {!frame.showCutAlert &&
                !frame.showVerified &&
                !frame.showTesting &&
                frame.stageActionLabel && (
                  <g transform="translate(10, 140)">
                    <rect
                      width="210"
                      height="24"
                      rx="7"
                      fill="var(--color-surface-raised)"
                      stroke="var(--color-secondary)"
                      strokeWidth="1.2"
                    />
                    <text
                      x="105"
                      y="15.5"
                      textAnchor="middle"
                      fill="var(--color-secondary)"
                      fontSize="9.5"
                      fontWeight="700"
                    >
                      {frame.stageActionLabel}
                    </text>
                  </g>
                )}

              {/* Bottom left status banner */}
              {frame.showCutAlert && (
                <g transform="translate(10, 140)">
                  <rect
                    width="210"
                    height="24"
                    rx="7"
                    fill="var(--color-surface-raised)"
                    stroke="var(--color-error)"
                    strokeWidth="1.2"
                  />
                  <text
                    x="105"
                    y="15.5"
                    textAnchor="middle"
                    fill="var(--color-error)"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    Cut Fail: e-b-t5 isolates Shelter (!)
                  </text>
                </g>
              )}

              {frame.showVerified && (
                <g transform="translate(10, 140)">
                  <rect
                    width="210"
                    height="24"
                    rx="7"
                    fill="var(--color-surface-raised)"
                    stroke="var(--color-primary)"
                    strokeWidth="1.2"
                  />
                  <text
                    x="105"
                    y="15.5"
                    textAnchor="middle"
                    fill="var(--color-primary)"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    Resilient Network Verified (Par 10)
                  </text>
                </g>
              )}

              {frame.showTesting && (
                <g transform="translate(10, 140)">
                  <rect
                    width="210"
                    height="24"
                    rx="7"
                    fill="var(--color-surface-raised)"
                    stroke="var(--color-secondary)"
                    strokeWidth="1.2"
                  />
                  <text
                    x="105"
                    y="15.5"
                    textAnchor="middle"
                    fill="var(--color-secondary)"
                    fontSize="9.5"
                    fontWeight="600"
                  >
                    Server simulating single-edge cuts...
                  </text>
                </g>
              )}

              {/* Bottom right mini "Test the Network" button */}
              <g transform={`translate(${TUTORIAL_COORDS.testButton.x}, ${TUTORIAL_COORDS.testButton.y})`}>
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
            /* Step 5: Leaderboard + Weekly Colony V(G) impact showcase */
            <g>
              <rect
                x="14"
                y="40"
                width="156"
                height="112"
                rx="10"
                fill="var(--color-surface-raised)"
                stroke="var(--color-border)"
                strokeWidth="1.2"
              />
              <text
                x="26"
                y="60"
                fill="var(--color-text)"
                fontSize="10.5"
                fontWeight="700"
              >
                Daily Leaderboard
              </text>
              <rect
                x="24"
                y="72"
                width="136"
                height="30"
                rx="6"
                fill="var(--color-surface)"
                stroke="var(--color-primary)"
                strokeWidth="1.2"
              />
              <text
                x="32"
                y="90"
                fill="var(--color-primary)"
                fontSize="10"
                fontWeight="700"
              >
                #1 You · Cost 10 · Par
              </text>
              <text
                x="26"
                y="126"
                fill="var(--color-text-muted)"
                fontSize="9.5"
              >
                Unlocks 1 weekly colony vote
              </text>

              <rect
                x="184"
                y="40"
                width="162"
                height="112"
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
                y="60"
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
                height="24"
                rx="6"
                fill="var(--color-surface)"
                stroke="var(--color-border)"
                strokeWidth="1"
              />
              <text
                x="265"
                y="85.5"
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
              <rect
                x="208"
                y="104"
                width="114"
                height="26"
                rx="7"
                fill="var(--color-primary)"
              />
              <text
                x="265"
                y="120.5"
                textAnchor="middle"
                fill="var(--color-bg)"
                fontSize="9.5"
                fontWeight="700"
              >
                {frame.colonyVersion === 2 ? 'Vote Synced (+e-a-t5)' : 'Vote Backup Link'}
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
            step={0.1}
            value={Number(elapsedSeconds.toFixed(1))}
            onChange={(event) => {
              setElapsedSeconds(Number(event.target.value));
            }}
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

        <p className="border-t border-[var(--color-border-subtle)] pt-2 text-center text-[11px] text-[var(--color-text-muted)]">
          Keys: U undo · R reset · T test · H guide · Space play/pause · Esc close
        </p>
      </div>
    </div>
  );
};
