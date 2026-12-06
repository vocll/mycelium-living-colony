export type TutorialPoint = {
  x: number;
  y: number;
};

export type TutorialStepMeta = {
  index: number;
  label: string;
  title: string;
  caption: string;
  startSec: number;
  heroSec: number;
  endSec: number;
};

export type TutorialCursor = {
  x: number;
  y: number;
  clicking: boolean;
  draggingFrom?: TutorialPoint;
};

export type TutorialPointerHintTone = 'info' | 'action' | 'snap' | 'warn' | 'good';

export type TutorialPointerHint = {
  text: string;
  cx: number;
  cy: number;
  width: number;
  tone: TutorialPointerHintTone;
};

export type TutorialFrame = {
  stepIndex: number;
  step: TutorialStepMeta;
  budgetUsed: number;
  hudGoalLabel: string;
  bToT5State: 'available' | 'selected' | 'failed';
  aToT5State: 'available' | 'selected' | 'highlighted';
  t5State: 'unlinked' | 'linked' | 'disconnected' | 'verified';
  bToT5Flash: boolean;
  aToT5Flash: boolean;
  dragSourceNodeId: 'A' | 'B' | null;
  activeDragTargetId: 'T5' | null;
  snappedTargetId: 'T5' | null;
  dragCostBadge: '+1' | null;
  showRoleCallouts: boolean;
  pointerHint: TutorialPointerHint | null;
  activeTestSweepIndex: number | null;
  blockedFlowProgress: number | null;
  rerouteDemoActive: boolean;
  rerouteFlowProgress: number | null;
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

export const TUTORIAL_DURATION_SECONDS = 32;

export const TUTORIAL_STEPS: readonly TutorialStepMeta[] = [
  {
    index: 0,
    label: 'STEP 1 • THE GOAL',
    title: 'Keep Every Target Connected to Hub',
    caption: 'Power flows from Hub (S) through Relays (A, B) to all 5 Targets. T5 needs a link.',
    startSec: 0,
    heroSec: 2.8,
    endSec: 5.2,
  },
  {
    index: 1,
    label: 'STEP 2 • DRAG TO CONNECT',
    title: 'Drag from Relay B to Target T5',
    caption: 'Hold any node, drag onto a target (+1 budget), and release when the ring snaps.',
    startSec: 5.2,
    heroSec: 8.35,
    endSec: 11.2,
  },
  {
    index: 2,
    label: 'STEP 3 • TEST CUTS',
    title: 'Simulate Breaking One Link',
    caption: 'Click Test the Network: each active link is cut one by one to check safety.',
    startSec: 11.2,
    heroSec: 15.2,
    endSec: 15.8,
  },
  {
    index: 3,
    label: 'STEP 4 • THE CUT',
    title: 'One Route Is Too Fragile',
    caption: 'Cutting B — T5 stops signal flow and strands Shelter (T5). It needs 2 routes.',
    startSec: 15.8,
    heroSec: 17.8,
    endSec: 21.0,
  },
  {
    index: 4,
    label: 'STEP 5 • ADD BACKUP ROUTE',
    title: 'Build 2 Paths & Survive Any Cut',
    caption: 'Drag backup A -> T5 (+1), then re-test: signal reroutes smoothly if B — T5 breaks.',
    startSec: 21.0,
    heroSec: 26.2,
    endSec: 27.2,
  },
  {
    index: 5,
    label: 'STEP 6 • RANK & COLONY',
    title: 'Claim #1 & Harden Weekly Colony',
    caption: 'Save your verified puzzle solve to rank daily and unlock 1 weekly subreddit vote.',
    startSec: 27.2,
    heroSec: 30.2,
    endSec: 32.0,
  },
];

export const TUTORIAL_COORDS = {
  hub: { x: 180, y: 42 },
  relayA: { x: 100, y: 82 },
  relayB: { x: 260, y: 82 },
  t1: { x: 50, y: 128 },
  t2: { x: 115, y: 128 },
  t3: { x: 180, y: 128 },
  t4: { x: 245, y: 128 },
  t5: { x: 310, y: 128 },
  testButton: { x: 298, y: 181 },
  voteButton: { x: 265, y: 134 },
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
      x: TUTORIAL_COORDS.hub.x,
      y: TUTORIAL_COORDS.hub.y,
      clicking: false,
    };
  }
  if (t < 1.8) {
    const progress = (t - 0.6) / 1.2;
    return {
      x: lerpEased(TUTORIAL_COORDS.hub.x, TUTORIAL_COORDS.relayB.x, progress),
      y: lerpEased(TUTORIAL_COORDS.hub.y, TUTORIAL_COORDS.relayB.y, progress),
      clicking: false,
    };
  }
  if (t < 3.0) {
    const progress = (t - 1.8) / 1.2;
    return {
      x: lerpEased(TUTORIAL_COORDS.relayB.x, TUTORIAL_COORDS.t5.x, progress),
      y: lerpEased(TUTORIAL_COORDS.relayB.y, TUTORIAL_COORDS.t5.y, progress),
      clicking: false,
    };
  }
  if (t < 3.9) {
    return {
      x: TUTORIAL_COORDS.t5.x,
      y: TUTORIAL_COORDS.t5.y,
      clicking: false,
    };
  }
  if (t < 5.2) {
    const progress = (t - 3.9) / 1.3;
    return {
      x: lerpEased(TUTORIAL_COORDS.t5.x, TUTORIAL_COORDS.relayB.x, progress),
      y: lerpEased(TUTORIAL_COORDS.t5.y, TUTORIAL_COORDS.relayB.y, progress),
      clicking: false,
    };
  }
  if (t < 6.4) {
    return {
      x: TUTORIAL_COORDS.relayB.x,
      y: TUTORIAL_COORDS.relayB.y,
      clicking: t >= 5.5,
    };
  }
  if (t < 8.8) {
    const progress = (t - 6.4) / 2.4;
    return {
      x: lerpEased(TUTORIAL_COORDS.relayB.x, TUTORIAL_COORDS.t5.x, progress),
      y: lerpEased(TUTORIAL_COORDS.relayB.y, TUTORIAL_COORDS.t5.y, progress),
      clicking: t >= 8.1,
      draggingFrom: TUTORIAL_COORDS.relayB,
    };
  }
  if (t < 9.6) {
    return {
      x: TUTORIAL_COORDS.t5.x,
      y: TUTORIAL_COORDS.t5.y,
      clicking: t < 9.15,
    };
  }
  if (t < 11.2) {
    const progress = (t - 9.6) / 1.6;
    return {
      x: lerpEased(TUTORIAL_COORDS.t5.x, TUTORIAL_COORDS.testButton.x, progress),
      y: lerpEased(TUTORIAL_COORDS.t5.y, TUTORIAL_COORDS.testButton.y, progress),
      clicking: false,
    };
  }
  if (t < 15.8) {
    return {
      x: TUTORIAL_COORDS.testButton.x,
      y: TUTORIAL_COORDS.testButton.y,
      clicking: t >= 12.0 && t <= 12.55,
    };
  }
  if (t < 19.0) {
    return {
      x: TUTORIAL_COORDS.testButton.x,
      y: TUTORIAL_COORDS.testButton.y,
      clicking: false,
    };
  }
  if (t < 21.0) {
    const progress = (t - 19.0) / 2.0;
    return {
      x: lerpEased(TUTORIAL_COORDS.testButton.x, TUTORIAL_COORDS.relayA.x, progress),
      y: lerpEased(TUTORIAL_COORDS.testButton.y, TUTORIAL_COORDS.relayA.y, progress),
      clicking: t >= 20.6,
    };
  }
  if (t < 21.8) {
    return {
      x: TUTORIAL_COORDS.relayA.x,
      y: TUTORIAL_COORDS.relayA.y,
      clicking: t >= 21.25,
    };
  }
  if (t < 23.8) {
    const progress = (t - 21.8) / 2.0;
    return {
      x: lerpEased(TUTORIAL_COORDS.relayA.x, TUTORIAL_COORDS.t5.x, progress),
      y: lerpEased(TUTORIAL_COORDS.relayA.y, TUTORIAL_COORDS.t5.y, progress),
      clicking: t >= 23.2,
      draggingFrom: TUTORIAL_COORDS.relayA,
    };
  }
  if (t < 24.4) {
    return {
      x: TUTORIAL_COORDS.t5.x,
      y: TUTORIAL_COORDS.t5.y,
      clicking: t < 24.05,
    };
  }
  if (t < 25.1) {
    const progress = (t - 24.4) / 0.7;
    return {
      x: lerpEased(TUTORIAL_COORDS.t5.x, TUTORIAL_COORDS.testButton.x, progress),
      y: lerpEased(TUTORIAL_COORDS.t5.y, TUTORIAL_COORDS.testButton.y, progress),
      clicking: false,
    };
  }
  if (t < 27.2) {
    return {
      x: TUTORIAL_COORDS.testButton.x,
      y: TUTORIAL_COORDS.testButton.y,
      clicking: t >= 25.1 && t <= 25.6,
    };
  }
  if (t < 29.0) {
    const progress = (t - 27.2) / 1.8;
    return {
      x: lerpEased(TUTORIAL_COORDS.testButton.x, TUTORIAL_COORDS.voteButton.x, progress),
      y: lerpEased(TUTORIAL_COORDS.testButton.y, TUTORIAL_COORDS.voteButton.y, progress),
      clicking: false,
    };
  }
  return {
    x: TUTORIAL_COORDS.voteButton.x,
    y: TUTORIAL_COORDS.voteButton.y,
    clicking: t >= 29.15 && t <= 29.75,
  };
};

const computePointerHint = (t: number, snapped: boolean): TutorialPointerHint | null => {
  if (t >= 5.2 && t < 6.4) {
    return {
      text: '1. Hold B',
      cx: 260,
      cy: 56,
      width: 68,
      tone: 'action',
    };
  }
  if (t >= 6.4 && t < 8.8) {
    return snapped
      ? {
          text: '3. Release!',
          cx: 298,
          cy: 56,
          width: 78,
          tone: 'snap',
        }
      : {
          text: '2. Drag to T5 (+1)',
          cx: 294,
          cy: 56,
          width: 112,
          tone: 'action',
        };
  }
  if (t >= 8.8 && t < 9.9) {
    return {
      text: 'Linked! (+1)',
      cx: 300,
      cy: 56,
      width: 82,
      tone: 'good',
    };
  }
  if (t >= 11.2 && t < 12.6) {
    return {
      text: 'Click to test!',
      cx: 298,
      cy: 155,
      width: 86,
      tone: 'action',
    };
  }
  if (t >= 15.8 && t < 20.6) {
    return {
      text: 'Cut off! Only 1 route',
      cx: 288,
      cy: 155,
      width: 126,
      tone: 'warn',
    };
  }
  if (t >= 20.6 && t < 21.8) {
    return {
      text: '1. Hold A',
      cx: 100,
      cy: 56,
      width: 68,
      tone: 'action',
    };
  }
  if (t >= 21.8 && t < 23.8) {
    return snapped
      ? {
          text: '3. Release!',
          cx: 298,
          cy: 56,
          width: 78,
          tone: 'snap',
        }
      : {
          text: '2. Drag backup (+1)',
          cx: 294,
          cy: 54,
          width: 118,
          tone: 'action',
        };
  }
  if (t >= 23.8 && t < 25.1) {
    return {
      text: 'Click to verify!',
      cx: 298,
      cy: 155,
      width: 96,
      tone: 'action',
    };
  }
  if (t >= 25.5 && t < 27.2) {
    return {
      text: 'Rerouted via A! Safe',
      cx: 288,
      cy: 56,
      width: 126,
      tone: 'good',
    };
  }
  return null;
};

export const getTutorialFrameState = (elapsedSeconds: number): TutorialFrame => {
  const clamped = Math.max(0, Math.min(TUTORIAL_DURATION_SECONDS, elapsedSeconds));
  const t = clamped === TUTORIAL_DURATION_SECONDS ? TUTORIAL_DURATION_SECONDS - 0.01 : clamped;
  const step = getStepForTime(t);

  const showRoleCallouts = t < 5.2;
  const bToT5Connected = t >= 8.75;
  const isCutFailure = t >= 15.8 && t < 23.8;
  const aToT5Connected = t >= 23.75;
  const showTesting = t >= 12.4 && t < 15.8;
  const rerouteDemoActive = t >= 25.5 && t < 27.2;
  const showVerified = rerouteDemoActive;
  const showCollectivePanel = t >= 27.2;
  const votedColony = t >= 29.45;

  const isDraggingBToT5 = t >= 6.4 && t < 8.8;
  const isDraggingAToT5 = t >= 21.8 && t < 23.8;

  const dragSourceNodeId: 'A' | 'B' | null =
    t >= 5.2 && t < 8.8
      ? 'B'
      : t >= 20.8 && t < 23.8
        ? 'A'
        : null;

  const activeDragTargetId: 'T5' | null =
    t >= 5.2 && t < 8.8
      ? 'T5'
      : t >= 20.8 && t < 23.8
        ? 'T5'
        : null;

  const snappedTargetId: 'T5' | null =
    (isDraggingBToT5 && t >= 8.1) || (isDraggingAToT5 && t >= 23.2)
      ? 'T5'
      : null;

  const activeTestSweepIndex: number | null = showTesting
    ? Math.min(4, Math.floor(((t - 12.4) / (15.8 - 12.4)) * 5))
    : null;

  const blockedFlowProgress: number | null =
    t >= 15.8 && t < 21.0 ? ((t - 15.8) % 1.4) / 1.4 : null;

  const rerouteFlowProgress: number | null = rerouteDemoActive
    ? ((t - 25.5) % 1.2) / 1.2
    : null;

  const t5State: TutorialFrame['t5State'] = showVerified
    ? 'verified'
    : isCutFailure && t < 23.75
      ? 'disconnected'
      : bToT5Connected || aToT5Connected
        ? 'linked'
        : 'unlinked';

  let stageActionLabel: string | null = null;
  if (t < 5.2) {
    stageActionLabel = 'Goal: Link all 5 targets — survive any 1 cut';
  } else if (t < 8.8) {
    stageActionLabel = snappedTargetId
      ? 'Release to connect B <-> T5 (+1)'
      : 'Hold B and drag onto Shelter (T5)';
  } else if (t < 12.4) {
    stageActionLabel = 'All 5 linked (9/10) — Now test safety';
  } else if (showTesting) {
    stageActionLabel = 'Testing what happens if 1 link breaks...';
  } else if (t < 21.0) {
    stageActionLabel = 'B — T5 broke -> T5 stranded (1 path only)';
  } else if (t < 23.8) {
    stageActionLabel = snappedTargetId
      ? 'Release backup A <-> T5 (+1)'
      : 'Drag 2nd route A -> T5 within budget';
  } else if (t < 25.5) {
    stageActionLabel = 'Backup linked (10/10) — Click Test to verify';
  } else if (rerouteDemoActive) {
    stageActionLabel = 'Verified! Survives ANY cut (10/10)';
  }

  const hudGoalLabel = showCollectivePanel
    ? 'Rank #1 · Colony Impact'
    : rerouteDemoActive
      ? 'Safe: 2 Routes Ready'
      : 'Rule: Survive 1 Cut';

  return {
    stepIndex: step.index,
    step,
    budgetUsed: aToT5Connected ? 10 : bToT5Connected ? 9 : 8,
    hudGoalLabel,
    bToT5State:
      isCutFailure || rerouteDemoActive
        ? 'failed'
        : bToT5Connected
          ? 'selected'
          : 'available',
    aToT5State: aToT5Connected
      ? 'selected'
      : t >= 19.0 && t < 23.8
        ? 'highlighted'
        : 'available',
    t5State,
    bToT5Flash: t >= 8.75 && t < 9.65,
    aToT5Flash: t >= 23.75 && t < 24.65,
    dragSourceNodeId,
    activeDragTargetId,
    snappedTargetId,
    dragCostBadge: isDraggingBToT5 || isDraggingAToT5 ? '+1' : null,
    showRoleCallouts,
    pointerHint: computePointerHint(t, snappedTargetId !== null),
    activeTestSweepIndex,
    blockedFlowProgress,
    rerouteDemoActive,
    rerouteFlowProgress,
    stageActionLabel,
    t5Disconnected: t5State === 'disconnected',
    showTesting,
    showCutAlert: isCutFailure && !isDraggingAToT5 && t < 21.0,
    showVerified,
    showCollectivePanel,
    colonyVersion: votedColony ? 2 : 1,
    colonyVulnerability: votedColony ? 1 : 2,
    cursor: computeCursor(t),
  };
};
