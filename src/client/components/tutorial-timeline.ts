export type TutorialStepMeta = {
  index: number;
  label: string;
  title: string;
  caption: string;
  startSec: number;
  endSec: number;
};

export type TutorialCursor = {
  x: number;
  y: number;
  clicking: boolean;
  draggingFrom?: { x: number; y: number };
};

export type TutorialFrame = {
  stepIndex: number;
  step: TutorialStepMeta;
  budgetUsed: number;
  bToT5State: 'available' | 'selected' | 'failed';
  aToT5State: 'available' | 'selected' | 'highlighted';
  bToT5Flash: boolean;
  aToT5Flash: boolean;
  dragSourceNodeId: 'A' | 'B' | null;
  activeDragTargetId: 'T5' | null;
  snappedTargetId: 'T5' | null;
  stageActionLabel: string | null;
  t5Disconnected: boolean;
  showTesting: boolean;
  showCutAlert: boolean;
  showVerified: boolean;
  showCollectivePanel: boolean;
  colonyVersion: 1 | 2;
  colonyVulnerability: 2 | 1;
  cursor: TutorialCursor;
};

export const TUTORIAL_DURATION_SECONDS = 18;

export const TUTORIAL_STEPS: readonly TutorialStepMeta[] = [
  {
    index: 0,
    label: 'STEP 1 • DRAG & CONNECT',
    title: 'Drag from Node to Node',
    caption: 'Hold South Relay (B), drag smoothly onto Shelter (T5), and release to connect.',
    startSec: 0,
    endSec: 4.2,
  },
  {
    index: 1,
    label: 'STEP 2 • TEST CUTS',
    title: 'Looks Connected — Still Fragile?',
    caption: 'Click Test the Network: the server tests removing every active link one by one.',
    startSec: 4.2,
    endSec: 7.2,
  },
  {
    index: 2,
    label: 'STEP 3 • CUT FAIL',
    title: 'Single-Edge Failure Found',
    caption: 'Losing e-b-t5 cuts off Shelter (!). Every target needs a second route.',
    startSec: 7.2,
    endSec: 10.6,
  },
  {
    index: 3,
    label: 'STEP 4 • DRAG BACKUP',
    title: 'Drag Backup Link & Verify',
    caption: 'Drag A -> T5 within budget, then test again to verify 100% single-cut survival.',
    startSec: 10.6,
    endSec: 14.8,
  },
  {
    index: 4,
    label: 'STEP 5 • COLONY',
    title: 'Rank #1 & Drop V(G)',
    caption: 'Save your solve to claim #1 and cast 1 weekly vote to harden your subreddit.',
    startSec: 14.8,
    endSec: 18.0,
  },
];

export const TUTORIAL_COORDS = {
  hub: { x: 180, y: 26 },
  relayA: { x: 106, y: 64 },
  relayB: { x: 254, y: 64 },
  t1: { x: 58, y: 112 },
  t2: { x: 118, y: 112 },
  t3: { x: 178, y: 112 },
  t4: { x: 238, y: 112 },
  t5: { x: 302, y: 112 },
  testButton: { x: 292, y: 152 },
  voteButton: { x: 264, y: 118 },
} as const;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const easeInOutCubic = (value: number): number => {
  const x = clamp01(value);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

const lerpEased = (start: number, end: number, t: number): number =>
  start + (end - start) * easeInOutCubic(t);

export const formatTimelineTime = (seconds: number): string => {
  const safe = Math.max(0, Math.min(TUTORIAL_DURATION_SECONDS, Math.floor(seconds)));
  const padded = String(safe).padStart(2, '0');
  return `0:${padded}`;
};

export const getStepForTime = (elapsedSeconds: number): TutorialStepMeta => {
  const safe =
    ((elapsedSeconds % TUTORIAL_DURATION_SECONDS) + TUTORIAL_DURATION_SECONDS) %
    TUTORIAL_DURATION_SECONDS;
  for (let i = TUTORIAL_STEPS.length - 1; i >= 0; i--) {
    const step = TUTORIAL_STEPS[i];
    if (step && safe >= step.startSec) {
      return step;
    }
  }
  return TUTORIAL_STEPS[0]!;
};

const computeCursor = (t: number): TutorialCursor => {
  if (t < 0.6) {
    return {
      x: TUTORIAL_COORDS.relayB.x,
      y: TUTORIAL_COORDS.relayB.y,
      clicking: t >= 0.35,
    };
  }
  if (t < 2.2) {
    const progress = (t - 0.6) / 1.6;
    return {
      x: lerpEased(TUTORIAL_COORDS.relayB.x, TUTORIAL_COORDS.t5.x, progress),
      y: lerpEased(TUTORIAL_COORDS.relayB.y, TUTORIAL_COORDS.t5.y, progress),
      clicking: progress >= 0.9,
      draggingFrom: TUTORIAL_COORDS.relayB,
    };
  }
  if (t < 3.0) {
    return {
      x: TUTORIAL_COORDS.t5.x,
      y: TUTORIAL_COORDS.t5.y,
      clicking: t < 2.55,
    };
  }
  if (t < 4.2) {
    const progress = (t - 3.0) / 1.2;
    return {
      x: lerpEased(TUTORIAL_COORDS.t5.x, TUTORIAL_COORDS.testButton.x, progress),
      y: lerpEased(TUTORIAL_COORDS.t5.y, TUTORIAL_COORDS.testButton.y, progress),
      clicking: false,
    };
  }
  if (t < 7.2) {
    return {
      x: TUTORIAL_COORDS.testButton.x,
      y: TUTORIAL_COORDS.testButton.y,
      clicking: t >= 4.5 && t <= 5.1,
    };
  }
  if (t < 8.4) {
    return {
      x: TUTORIAL_COORDS.testButton.x,
      y: TUTORIAL_COORDS.testButton.y,
      clicking: false,
    };
  }
  if (t < 10.6) {
    const progress = (t - 8.4) / 2.2;
    return {
      x: lerpEased(TUTORIAL_COORDS.testButton.x, TUTORIAL_COORDS.relayA.x, progress),
      y: lerpEased(TUTORIAL_COORDS.testButton.y, TUTORIAL_COORDS.relayA.y, progress),
      clicking: t >= 10.2,
    };
  }
  if (t < 12.1) {
    const progress = (t - 10.6) / 1.5;
    return {
      x: lerpEased(TUTORIAL_COORDS.relayA.x, TUTORIAL_COORDS.t5.x, progress),
      y: lerpEased(TUTORIAL_COORDS.relayA.y, TUTORIAL_COORDS.t5.y, progress),
      clicking: progress >= 0.9,
      draggingFrom: TUTORIAL_COORDS.relayA,
    };
  }
  if (t < 12.7) {
    return {
      x: TUTORIAL_COORDS.t5.x,
      y: TUTORIAL_COORDS.t5.y,
      clicking: t < 12.45,
    };
  }
  if (t < 14.8) {
    const progress = (t - 12.7) / 0.8;
    if (progress < 1) {
      return {
        x: lerpEased(TUTORIAL_COORDS.t5.x, TUTORIAL_COORDS.testButton.x, progress),
        y: lerpEased(TUTORIAL_COORDS.t5.y, TUTORIAL_COORDS.testButton.y, progress),
        clicking: false,
      };
    }
    return {
      x: TUTORIAL_COORDS.testButton.x,
      y: TUTORIAL_COORDS.testButton.y,
      clicking: t >= 13.5 && t <= 14.0,
    };
  }
  const progress = (t - 14.8) / 2.0;
  return {
    x: lerpEased(TUTORIAL_COORDS.testButton.x, TUTORIAL_COORDS.voteButton.x, progress),
    y: lerpEased(TUTORIAL_COORDS.testButton.y, TUTORIAL_COORDS.voteButton.y, progress),
    clicking: t >= 15.9 && t <= 16.5,
  };
};

export const getTutorialFrameState = (elapsedSeconds: number): TutorialFrame => {
  const clamped = Math.max(
    0,
    Math.min(TUTORIAL_DURATION_SECONDS, elapsedSeconds)
  );
  const t = clamped === TUTORIAL_DURATION_SECONDS ? TUTORIAL_DURATION_SECONDS - 0.01 : clamped;
  const step = getStepForTime(t);

  const bToT5Connected = t >= 2.15;
  const isCutFailure = t >= 7.2 && t < 12.1;
  const aToT5Connected = t >= 12.05;
  const showTesting = t >= 4.7 && t < 7.2;
  const showVerified = t >= 13.7 && t < 14.8;
  const showCollectivePanel = t >= 14.8;
  const votedColony = t >= 16.25;

  const isDraggingBToT5 = t >= 0.6 && t < 2.2;
  const isDraggingAToT5 = t >= 10.6 && t < 12.1;

  const dragSourceNodeId: 'A' | 'B' | null =
    t >= 0.3 && t < 2.2
      ? 'B'
      : t >= 10.0 && t < 12.1
        ? 'A'
        : null;

  const activeDragTargetId: 'T5' | null =
    isDraggingBToT5 || isDraggingAToT5 || (t >= 0.3 && t < 0.6) || (t >= 10.2 && t < 10.6)
      ? 'T5'
      : null;

  const snappedTargetId: 'T5' | null =
    (isDraggingBToT5 && t >= 1.75) || (isDraggingAToT5 && t >= 11.7)
      ? 'T5'
      : null;

  let stageActionLabel: string | null = null;
  if (t >= 0.3 && t < 0.6) {
    stageActionLabel = 'Hold South Relay (B)';
  } else if (isDraggingBToT5) {
    stageActionLabel = snappedTargetId ? 'Release to connect (+1)' : 'Drag B -> T5';
  } else if (t >= 2.15 && t < 3.4) {
    stageActionLabel = 'Connected B <-> T5 (+1)';
  } else if (isDraggingAToT5) {
    stageActionLabel = snappedTargetId ? 'Snap backup A -> T5 (+1)' : 'Drag backup A -> T5';
  } else if (t >= 12.05 && t < 13.6) {
    stageActionLabel = 'Backup Connected (10 / 10)';
  }

  return {
    stepIndex: step.index,
    step,
    budgetUsed: aToT5Connected ? 10 : bToT5Connected ? 9 : 8,
    bToT5State: isCutFailure ? 'failed' : bToT5Connected ? 'selected' : 'available',
    aToT5State: aToT5Connected
      ? 'selected'
      : isCutFailure
        ? 'highlighted'
        : 'available',
    bToT5Flash: t >= 2.15 && t < 2.95,
    aToT5Flash: t >= 12.05 && t < 12.85,
    dragSourceNodeId,
    activeDragTargetId,
    snappedTargetId,
    stageActionLabel,
    t5Disconnected: isCutFailure && t < 12.05,
    showTesting,
    showCutAlert: isCutFailure && !isDraggingAToT5,
    showVerified,
    showCollectivePanel,
    colonyVersion: votedColony ? 2 : 1,
    colonyVulnerability: votedColony ? 1 : 2,
    cursor: computeCursor(t),
  };
};
