import {
  getMondayWeekIdForUtcDate,
  isValidUtcDateString,
} from '../shared/challenge-schema';
import type { NetworkChallenge, NetworkEdge, NetworkNode } from '../shared/types';
import { demoDailyChallenge, demoNodes } from './fixtures/demo-fixture';
import {
  ROTATION_ANCHOR_MONDAY,
  ROTATION_START_DATE,
  getWeeklyUniverseForWeek,
} from './weekly-universes';

export const CHALLENGE_PACK_VERSION = 'v2';
export const DAILY_FIXTURE_SOURCE = 'curated';
const DAY_MS = 86_400_000;
const DAILY_ID_PATTERN = /^daily-(\d{4}-\d{2}-\d{2})$/;

const dec07Universe = getWeeklyUniverseForWeek('2026-12-07');
const dec14Universe = getWeeklyUniverseForWeek('2026-12-14');

if (!dec07Universe || !dec14Universe) {
  throw new Error('Curated weekly universes missing for daily challenges');
}

const dec07SeedBase: NetworkEdge[] = [
  { id: 'w2-base-s-a', from: 'S', to: 'A', cost: 0 },
  { id: 'w2-base-s-b', from: 'S', to: 'B', cost: 0 },
  { id: 'w2-base-a-c', from: 'A', to: 'C', cost: 0 },
  { id: 'w2-base-b-c', from: 'B', to: 'C', cost: 0 },
];

const dec14SeedBase: NetworkEdge[] = [
  { id: 'w3-base-s-a', from: 'S', to: 'A', cost: 0 },
  { id: 'w3-base-s-b', from: 'S', to: 'B', cost: 0 },
  { id: 'w3-base-a-b', from: 'A', to: 'B', cost: 0 },
];

const makeDec07Board = (
  date: string,
  individualBudget: number,
  parCost: number,
  candidateEdges: NetworkEdge[],
  seedEdges: NetworkEdge[] = dec07SeedBase
): NetworkChallenge => ({
  id: `daily-${date}`,
  date,
  weekId: '2026-12-07',
  weeklyUniverseId: dec07Universe.id,
  sourceNode: 'S',
  nodes: dec07Universe.nodes,
  seedEdges,
  candidateEdges,
  criticalTargets: ['T1', 'T2', 'T3', 'T4', 'T5'],
  individualBudget,
  communityBudget: dec07Universe.communityBudget,
  parCost,
});

const makeDec14Board = (
  date: string,
  individualBudget: number,
  parCost: number,
  candidateEdges: NetworkEdge[],
  seedEdges: NetworkEdge[] = dec14SeedBase
): NetworkChallenge => ({
  id: `daily-${date}`,
  date,
  weekId: '2026-12-14',
  weeklyUniverseId: dec14Universe.id,
  sourceNode: 'S',
  nodes: dec14Universe.nodes,
  seedEdges,
  candidateEdges,
  criticalTargets: ['T1', 'T2', 'T3', 'T4', 'T5'],
  individualBudget,
  communityBudget: dec14Universe.communityBudget,
  parCost,
});

const dec04Challenge: NetworkChallenge = {
  id: 'daily-2026-12-04',
  date: '2026-12-04',
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-demo-01',
  sourceNode: 'S',
  nodes: demoNodes,
  seedEdges: [
    { id: 'base-s-a', from: 'S', to: 'A', cost: 0 },
    { id: 'base-s-b', from: 'S', to: 'B', cost: 0 },
  ],
  candidateEdges: [
    { id: 'd04-a-b', from: 'A', to: 'B', cost: 2 },
    { id: 'd04-a-t1', from: 'A', to: 'T1', cost: 1 },
    { id: 'd04-b-t1', from: 'B', to: 'T1', cost: 2 },
    { id: 'd04-a-t2', from: 'A', to: 'T2', cost: 2 },
    { id: 'd04-b-t2', from: 'B', to: 'T2', cost: 1 },
    { id: 'd04-t1-t2', from: 'T1', to: 'T2', cost: 1 },
    { id: 'd04-a-t3', from: 'A', to: 'T3', cost: 1 },
    { id: 'd04-b-t3', from: 'B', to: 'T3', cost: 2 },
    { id: 'd04-a-t4', from: 'A', to: 'T4', cost: 2 },
    { id: 'd04-b-t4', from: 'B', to: 'T4', cost: 1 },
    { id: 'd04-t3-t4', from: 'T3', to: 'T4', cost: 1 },
    { id: 'd04-a-t5', from: 'A', to: 'T5', cost: 1, eligibleForCommunity: true },
    { id: 'd04-b-t5', from: 'B', to: 'T5', cost: 1 },
  ],
  criticalTargets: ['T1', 'T2', 'T3', 'T4', 'T5'],
  individualBudget: 10,
  communityBudget: 9,
  parCost: 8,
};

const dec06Challenge: NetworkChallenge = {
  id: 'daily-2026-12-06',
  date: '2026-12-06',
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-demo-01',
  sourceNode: 'S',
  nodes: demoNodes,
  seedEdges: [
    { id: 'base-s-a', from: 'S', to: 'A', cost: 0 },
    { id: 'base-s-b', from: 'S', to: 'B', cost: 0 },
  ],
  candidateEdges: [
    { id: 'd06-a-b', from: 'A', to: 'B', cost: 2 },
    { id: 'd06-a-t1', from: 'A', to: 'T1', cost: 1 },
    { id: 'd06-b-t1', from: 'B', to: 'T1', cost: 2 },
    { id: 'd06-a-t2', from: 'A', to: 'T2', cost: 2 },
    { id: 'd06-b-t2', from: 'B', to: 'T2', cost: 1 },
    { id: 'd06-t1-t2', from: 'T1', to: 'T2', cost: 1 },
    { id: 'd06-a-t3', from: 'A', to: 'T3', cost: 1 },
    { id: 'd06-b-t3', from: 'B', to: 'T3', cost: 2 },
    { id: 'd06-a-t4', from: 'A', to: 'T4', cost: 2 },
    { id: 'd06-b-t4', from: 'B', to: 'T4', cost: 1 },
    { id: 'd06-t3-t4', from: 'T3', to: 'T4', cost: 1 },
    { id: 'd06-a-t5', from: 'A', to: 'T5', cost: 1, eligibleForCommunity: true },
    { id: 'd06-b-t5', from: 'B', to: 'T5', cost: 1 },
  ],
  criticalTargets: ['T1', 'T2', 'T3', 'T4', 'T5'],
  individualBudget: 10,
  communityBudget: 9,
  parCost: 8,
};

const week2Variants: Array<{
  date: string;
  budget: number;
  par: number;
  t1Costs: [number, number];
  t2Costs: [number, number];
  t3Costs: [number, number];
  t4Costs: [number, number];
  t5Costs: [number, number];
  bridges: NetworkEdge[];
}> = [
  {
    date: '2026-12-07',
    budget: 11,
    par: 9,
    t1Costs: [1, 1],
    t2Costs: [1, 2],
    t3Costs: [1, 2],
    t4Costs: [2, 1],
    t5Costs: [1, 1],
    bridges: [
      { id: 'w2d1-t2-t3', from: 'T2', to: 'T3', cost: 1 },
      { id: 'w2d1-t4-t5', from: 'T4', to: 'T5', cost: 2 },
    ],
  },
  {
    date: '2026-12-08',
    budget: 10,
    par: 8,
    t1Costs: [1, 2],
    t2Costs: [2, 1],
    t3Costs: [1, 1],
    t4Costs: [1, 2],
    t5Costs: [2, 1],
    bridges: [
      { id: 'w2d2-t1-t2', from: 'T1', to: 'T2', cost: 1 },
      { id: 'w2d2-t4-t5', from: 'T4', to: 'T5', cost: 1 },
    ],
  },
  {
    date: '2026-12-09',
    budget: 10,
    par: 8,
    t1Costs: [1, 2],
    t2Costs: [1, 2],
    t3Costs: [2, 1],
    t4Costs: [1, 1],
    t5Costs: [2, 1],
    bridges: [
      { id: 'w2d3-t1-t2', from: 'T1', to: 'T2', cost: 1 },
      { id: 'w2d3-t3-t5', from: 'T3', to: 'T5', cost: 1 },
    ],
  },
  {
    date: '2026-12-10',
    budget: 10,
    par: 8,
    t1Costs: [1, 1],
    t2Costs: [2, 1],
    t3Costs: [1, 2],
    t4Costs: [1, 2],
    t5Costs: [1, 1],
    bridges: [
      { id: 'w2d4-t2-t3', from: 'T2', to: 'T3', cost: 1 },
      { id: 'w2d4-t3-t4', from: 'T3', to: 'T4', cost: 1 },
    ],
  },
  {
    date: '2026-12-11',
    budget: 10,
    par: 8,
    t1Costs: [2, 1],
    t2Costs: [1, 2],
    t3Costs: [1, 2],
    t4Costs: [2, 1],
    t5Costs: [1, 1],
    bridges: [
      { id: 'w2d5-t1-t2', from: 'T1', to: 'T2', cost: 1 },
      { id: 'w2d5-t3-t4', from: 'T3', to: 'T4', cost: 1 },
    ],
  },
  {
    date: '2026-12-12',
    budget: 10,
    par: 8,
    t1Costs: [1, 1],
    t2Costs: [1, 1],
    t3Costs: [2, 1],
    t4Costs: [1, 2],
    t5Costs: [2, 1],
    bridges: [
      { id: 'w2d6-t3-t4', from: 'T3', to: 'T4', cost: 1 },
      { id: 'w2d6-t4-t5', from: 'T4', to: 'T5', cost: 1 },
    ],
  },
  {
    date: '2026-12-13',
    budget: 10,
    par: 8,
    t1Costs: [1, 2],
    t2Costs: [1, 2],
    t3Costs: [1, 1],
    t4Costs: [2, 1],
    t5Costs: [1, 2],
    bridges: [
      { id: 'w2d7-t1-t2', from: 'T1', to: 'T2', cost: 1 },
      { id: 'w2d7-t4-t5', from: 'T4', to: 'T5', cost: 1 },
    ],
  },
];

const dec07ToDec13Challenges: NetworkChallenge[] = week2Variants.map((variant) =>
  makeDec07Board(variant.date, variant.budget, variant.par, [
    { id: `${variant.date}-a-t1`, from: 'A', to: 'T1', cost: variant.t1Costs[0] },
    { id: `${variant.date}-b-t1`, from: 'B', to: 'T1', cost: variant.t1Costs[1] },
    { id: `${variant.date}-a-t2`, from: 'A', to: 'T2', cost: variant.t2Costs[0] },
    { id: `${variant.date}-c-t2`, from: 'C', to: 'T2', cost: variant.t2Costs[1] },
    { id: `${variant.date}-b-t3`, from: 'B', to: 'T3', cost: variant.t3Costs[0] },
    {
      id: `${variant.date}-c-t3`,
      from: 'C',
      to: 'T3',
      cost: variant.t3Costs[1],
      eligibleForCommunity: true,
    },
    {
      id: `${variant.date}-a-t4`,
      from: 'A',
      to: 'T4',
      cost: variant.t4Costs[0],
      eligibleForCommunity: true,
    },
    { id: `${variant.date}-c-t4`, from: 'C', to: 'T4', cost: variant.t4Costs[1] },
    { id: `${variant.date}-b-t5`, from: 'B', to: 'T5', cost: variant.t5Costs[0] },
    {
      id: `${variant.date}-c-t5`,
      from: 'C',
      to: 'T5',
      cost: variant.t5Costs[1],
      eligibleForCommunity: true,
    },
    ...variant.bridges,
  ])
);

const week3Dates = [
  '2026-12-14',
  '2026-12-15',
  '2026-12-16',
  '2026-12-17',
  '2026-12-18',
  '2026-12-19',
  '2026-12-20',
];

const dec14ToDec20Challenges: NetworkChallenge[] = week3Dates.map((date, index) => {
  const oddDay = index % 2 === 1;
  return makeDec14Board(date, 11, oddDay ? 10 : 8, [
    { id: `${date}-a-t1`, from: 'A', to: 'T1', cost: 1 },
    { id: `${date}-b-t1`, from: 'B', to: 'T1', cost: 2 },
    { id: `${date}-a-t2`, from: 'A', to: 'T2', cost: 2 },
    { id: `${date}-b-t2`, from: 'B', to: 'T2', cost: 1 },
    { id: `${date}-a-t3`, from: 'A', to: 'T3', cost: 1 },
    { id: `${date}-b-t3`, from: 'B', to: 'T3', cost: 2 },
    { id: `${date}-a-t4`, from: 'A', to: 'T4', cost: 2 },
    { id: `${date}-b-t4`, from: 'B', to: 'T4', cost: 1 },
    { id: `${date}-a-t5`, from: 'A', to: 'T5', cost: oddDay ? 2 : 1 },
    { id: `${date}-b-t5`, from: 'B', to: 'T5', cost: 1 },
    { id: `${date}-t1-t2`, from: 'T1', to: 'T2', cost: oddDay ? 2 : 1 },
    { id: `${date}-t3-t4`, from: 'T3', to: 'T4', cost: 1 },
  ]);
});

const buildRotatedChallengeForDate = (
  date: string
): NetworkChallenge | undefined => {
  if (!isValidUtcDateString(date) || date < ROTATION_START_DATE) {
    return undefined;
  }
  const weekId = getMondayWeekIdForUtcDate(date);
  const universe = getWeeklyUniverseForWeek(weekId);
  if (!universe) {
    return undefined;
  }
  const dateMs = Date.parse(`${date}T00:00:00.000Z`);
  const anchorMs = Date.parse(`${ROTATION_ANCHOR_MONDAY}T00:00:00.000Z`);
  const daysSinceAnchor = Math.round((dateMs - anchorMs) / DAY_MS);
  const weekOffset = Math.floor(daysSinceAnchor / 7);
  const dayIndex = daysSinceAnchor % 7;
  const weekBoards =
    weekOffset % 2 === 0 ? dec07ToDec13Challenges : dec14ToDec20Challenges;
  const template = weekBoards[dayIndex];
  if (!template) {
    return undefined;
  }

  return {
    id: `daily-${date}`,
    date,
    weekId: universe.weekId,
    weeklyUniverseId: universe.id,
    sourceNode: template.sourceNode,
    nodes: template.nodes.map((node) => ({ ...node })),
    seedEdges: template.seedEdges.map((edge) => ({ ...edge })),
    candidateEdges: template.candidateEdges.map((edge) => ({
      ...edge,
      id: edge.id.startsWith(template.date)
        ? `${date}${edge.id.slice(template.date.length)}`
        : `${date}-${edge.id}`,
    })),
    criticalTargets: [...template.criticalTargets],
    individualBudget: template.individualBudget,
    communityBudget: universe.communityBudget,
    parCost: template.parCost,
  };
};

export const CURATED_DAILY_CHALLENGES: NetworkChallenge[] = [
  dec04Challenge,
  demoDailyChallenge,
  dec06Challenge,
  ...dec07ToDec13Challenges,
  ...dec14ToDec20Challenges,
];

export const getCuratedChallengeByDate = (
  date: string
): NetworkChallenge | undefined => {
  const exact = CURATED_DAILY_CHALLENGES.find(
    (challenge) => challenge.date === date
  );
  if (exact) {
    return exact;
  }
  return buildRotatedChallengeForDate(date);
};

export const getCuratedChallengeById = (
  id: string
): NetworkChallenge | undefined => {
  const exact = CURATED_DAILY_CHALLENGES.find(
    (challenge) => challenge.id === id
  );
  if (exact) {
    return exact;
  }
  const match = DAILY_ID_PATTERN.exec(id);
  const date = match?.[1];
  return date ? getCuratedChallengeByDate(date) : undefined;
};

export const getNodeListCopy = (nodes: NetworkNode[]): NetworkNode[] =>
  nodes.map((node) => ({ ...node }));
