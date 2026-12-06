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
  t5Disconnected: boolean;
  showTesting: boolean;
  showCutAlert: boolean;
  showVerified: boolean;
  showCollectivePanel: boolean;
  colonyVersion: 1 | 2;
  colonyVulnerability: 2 | 1;
  cursor: TutorialCursor;
};

export const TUTORIAL_DURATION_SECONDS = 16;

export const TUTORIAL_STEPS: readonly TutorialStepMeta[] = [
  {
    index: 0,
    label: 'STEP 1 • BUILD',
    title: 'Connect Hub to Targets',
    caption: 'Tap or drag between nodes to link Hub (S) to all five targets inside budget.',
    startSec: 0,
    endSec: 3.2,
  },
  {
    index: 1,
    label: 'STEP 2 • TEST',
    title: 'Looks Connected — Still Fragile?',
    caption: 'Click Test the Network: the server tests removing every active link one by one.',
    startSec: 3.2,
    endSec: 6.4,
  },
  {
    index: 2,
    label: 'STEP 3 • CUT FAIL',
    title: 'Single-Edge Failure Found',
    caption: 'Losing e-b-t5 cuts off Shelter (!). Every target needs a second route.',
    startSec: 6.4,
    endSec: 9.8,
  },
  {
    index: 3,
    label: 'STEP 4 • REPAIR',
    title: 'Add Backup & Verify',
    caption: 'Wire North Relay -> Shelter within budget to prove 100% single-cut survival.',
    startSec: 9.8,
    endSec: 13.0,
  },
  {
    index: 4,
    label: 'STEP 5 • COLONY',
    title: 'Rank #1 & Drop V(G)',
    caption: 'Save your solve to claim #1 and cast 1 weekly vote to harden your subreddit.',
    startSec: 13.0,
    endSec: 16.0,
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
  midpointAT5: { x: 204, y: 88 },
  voteButton: { x: 264, y: 118 },
} as const;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const lerp = (start: number, end: number, t: number): number =>
  start + (end - start) * clamp01(t);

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
  if (t < 1.5) {
    const progress = t / 1.5;
    return {
      x: lerp(TUTORIAL_COORDS.relayB.x, TUTORIAL_COORDS.t5.x, progress),
      y: lerp(TUTORIAL_COORDS.relayB.y, TUTORIAL_COORDS.t5.y, progress),
      clicking: progress > 0.85,
      draggingFrom: TUTORIAL_COORDS.relayB,
    };
  }
  if (t < 3.2) {
    const progress = (t - 1.5) / 1.7;
    return {
      x: lerp(TUTORIAL_COORDS.t5.x, TUTORIAL_COORDS.testButton.x, progress),
      y: lerp(TUTORIAL_COORDS.t5.y, TUTORIAL_COORDS.testButton.y, progress),
      clicking: false,
    };
  }
  if (t < 6.4) {
    return {
      x: TUTORIAL_COORDS.testButton.x,
      y: TUTORIAL_COORDS.testButton.y,
      clicking: t >= 3.6 && t <= 4.3,
    };
  }
  if (t < 9.8) {
    const progress = (t - 6.4) / 3.4;
    return {
      x: lerp(TUTORIAL_COORDS.testButton.x, TUTORIAL_COORDS.midpointAT5.x, progress),
      y: lerp(TUTORIAL_COORDS.testButton.y, TUTORIAL_COORDS.midpointAT5.y, progress),
      clicking: false,
    };
  }
  if (t < 11.1) {
    const progress = (t - 9.8) / 1.3;
    return {
      x: lerp(TUTORIAL_COORDS.midpointAT5.x, TUTORIAL_COORDS.testButton.x, progress),
      y: lerp(TUTORIAL_COORDS.midpointAT5.y, TUTORIAL_COORDS.testButton.y, progress),
      clicking: t <= 10.2,
    };
  }
  if (t < 13.0) {
    return {
      x: TUTORIAL_COORDS.testButton.x,
      y: TUTORIAL_COORDS.testButton.y,
      clicking: t <= 11.6,
    };
  }
  const progress = (t - 13.0) / 3.0;
  return {
    x: lerp(TUTORIAL_COORDS.testButton.x, TUTORIAL_COORDS.voteButton.x, progress),
    y: lerp(TUTORIAL_COORDS.testButton.y, TUTORIAL_COORDS.voteButton.y, progress),
    clicking: t >= 14.0 && t <= 14.6,
  };
};

export const getTutorialFrameState = (elapsedSeconds: number): TutorialFrame => {
  const clamped = Math.max(
    0,
    Math.min(TUTORIAL_DURATION_SECONDS, elapsedSeconds)
  );
  const t = clamped === TUTORIAL_DURATION_SECONDS ? TUTORIAL_DURATION_SECONDS - 0.01 : clamped;
  const step = getStepForTime(t);

  const bToT5Connected = t >= 1.4;
  const isCutFailure = t >= 6.4 && t < 9.8;
  const aToT5Connected = t >= 10.1;
  const showTesting = t >= 3.9 && t < 6.4;
  const showVerified = t >= 11.4 && t < 13.0;
  const showCollectivePanel = t >= 13.0;
  const votedColony = t >= 14.3;

  return {
    stepIndex: step.index,
    step,
    budgetUsed: aToT5Connected ? 10 : bToT5Connected ? 9 : 8,
    bToT5State: isCutFailure ? 'failed' : bToT5Connected ? 'selected' : 'available',
    aToT5State: aToT5Connected
      ? 'selected'
      : t >= 7.8 && t < 9.8
        ? 'highlighted'
        : 'available',
    t5Disconnected: isCutFailure,
    showTesting,
    showCutAlert: isCutFailure,
    showVerified,
    showCollectivePanel,
    colonyVersion: votedColony ? 2 : 1,
    colonyVulnerability: votedColony ? 1 : 2,
    cursor: computeCursor(t),
  };
};
