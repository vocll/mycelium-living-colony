import type {
  NetworkChallenge,
  NetworkEdge,
  NetworkNode,
  WeeklyUniverse,
} from '../../shared/types';

export const DEMO_FIXTURE_METADATA = {
  challengeId: 'daily-2026-12-05',
  date: '2026-12-05',
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-demo-01',
} as const;

export const demoNodes: NetworkNode[] = [
  { id: 'S', label: 'Colony Hub', kind: 'source' },
  { id: 'A', label: 'North Relay', kind: 'relay' },
  { id: 'B', label: 'South Relay', kind: 'relay' },
  { id: 'T1', label: 'Clinic', kind: 'target' },
  { id: 'T2', label: 'Library', kind: 'target' },
  { id: 'T3', label: 'Workshop', kind: 'target' },
  { id: 'T4', label: 'Garden', kind: 'target' },
  { id: 'T5', label: 'Shelter', kind: 'target' },
];

export const demoBaseEdges: NetworkEdge[] = [
  { id: 'base-s-a', from: 'S', to: 'A', cost: 0 },
  { id: 'base-s-b', from: 'S', to: 'B', cost: 0 },
  { id: 'base-a-b', from: 'A', to: 'B', cost: 0 },
];

export const demoDailyCandidates: NetworkEdge[] = [
  { id: 'e-a-t1', from: 'A', to: 'T1', cost: 1, eligibleForCommunity: true },
  { id: 'e-b-t1', from: 'B', to: 'T1', cost: 1, eligibleForCommunity: true },
  { id: 'e-a-t2', from: 'A', to: 'T2', cost: 1, eligibleForCommunity: true },
  { id: 'e-b-t2', from: 'B', to: 'T2', cost: 1, eligibleForCommunity: true },
  { id: 'e-a-t3', from: 'A', to: 'T3', cost: 1, eligibleForCommunity: true },
  { id: 'e-b-t3', from: 'B', to: 'T3', cost: 1, eligibleForCommunity: true },
  { id: 'e-a-t4', from: 'A', to: 'T4', cost: 1, eligibleForCommunity: true },
  { id: 'e-b-t4', from: 'B', to: 'T4', cost: 1, eligibleForCommunity: true },
  { id: 'e-a-t5', from: 'A', to: 'T5', cost: 1, eligibleForCommunity: true },
  { id: 'e-b-t5', from: 'B', to: 'T5', cost: 1, eligibleForCommunity: true },
];

const pickEdgesById = (ids: string[]): NetworkEdge[] => {
  return ids.map((id) => {
    const found = demoDailyCandidates.find((edge) => edge.id === id);
    if (!found) {
      throw new Error(`Missing demo candidate edge: ${id}`);
    }
    return found;
  });
};

export const demoDailyChallenge: NetworkChallenge = {
  id: 'daily-2026-12-05',
  date: '2026-12-05',
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-demo-01',
  sourceNode: 'S',
  nodes: demoNodes,
  seedEdges: demoBaseEdges,
  candidateEdges: demoDailyCandidates,
  criticalTargets: ['T1', 'T2', 'T3', 'T4', 'T5'],
  individualBudget: 10,
  communityBudget: 9,
  parCost: 10,
};

export const DEMO_FRAGILE_SELECTION: string[] = [
  'e-a-t1',
  'e-b-t1',
  'e-a-t2',
  'e-b-t2',
  'e-a-t3',
  'e-b-t3',
  'e-a-t4',
  'e-b-t4',
  'e-b-t5',
];

export const DEMO_VALID_SELECTION: string[] = [
  ...DEMO_FRAGILE_SELECTION,
  'e-a-t5',
];

export const demoWeeklyUniverse: WeeklyUniverse = {
  id: 'universe-2026-11-30-demo-01',
  weekId: '2026-11-30',
  sourceNode: 'S',
  nodes: demoNodes,
  seedEdges: [
    ...demoBaseEdges,
    ...pickEdgesById([
      'e-a-t1',
      'e-b-t1',
      'e-a-t2',
      'e-b-t2',
      'e-a-t3',
      'e-b-t3',
      'e-b-t4',
      'e-b-t5',
    ]),
  ],
  candidateEdges: [
    { id: 'e-a-t4', from: 'A', to: 'T4', cost: 1, eligibleForCommunity: true },
    { id: 'e-a-t5', from: 'A', to: 'T5', cost: 1, eligibleForCommunity: true },
  ],
  criticalTargets: ['T1', 'T2', 'T3', 'T4', 'T5'],
  communityBudget: 9,
};
