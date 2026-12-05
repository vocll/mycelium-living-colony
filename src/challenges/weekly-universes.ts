import type { NetworkNode, WeeklyUniverse } from '../shared/types';
import { demoWeeklyUniverse } from './fixtures/demo-fixture';

export const WEEKLY_UNIVERSE_PACK_VERSION = 'v2';
export const WEEKLY_FIXTURE_SOURCE = 'curated';

const weekDec07Nodes: NetworkNode[] = [
  { id: 'S', label: 'Spore Core', kind: 'source' },
  { id: 'A', label: 'Canopy Node', kind: 'relay' },
  { id: 'B', label: 'Root Node', kind: 'relay' },
  { id: 'C', label: 'Moss Bridge', kind: 'relay' },
  { id: 'T1', label: 'Seed Vault', kind: 'target' },
  { id: 'T2', label: 'Water Well', kind: 'target' },
  { id: 'T3', label: 'Greenhouse', kind: 'target' },
  { id: 'T4', label: 'Archive', kind: 'target' },
  { id: 'T5', label: 'Beacon', kind: 'target' },
];

const weekDec07Universe: WeeklyUniverse = {
  id: 'universe-2026-12-07-01',
  weekId: '2026-12-07',
  sourceNode: 'S',
  nodes: weekDec07Nodes,
  seedEdges: [
    { id: 'w2-base-s-a', from: 'S', to: 'A', cost: 0 },
    { id: 'w2-base-s-b', from: 'S', to: 'B', cost: 0 },
    { id: 'w2-base-a-c', from: 'A', to: 'C', cost: 0 },
    { id: 'w2-base-b-c', from: 'B', to: 'C', cost: 0 },
    { id: 'w2-a-t1', from: 'A', to: 'T1', cost: 1 },
    { id: 'w2-b-t1', from: 'B', to: 'T1', cost: 1 },
    { id: 'w2-a-t2', from: 'A', to: 'T2', cost: 1 },
    { id: 'w2-c-t2', from: 'C', to: 'T2', cost: 1 },
    { id: 'w2-b-t3', from: 'B', to: 'T3', cost: 1 },
    { id: 'w2-c-t4', from: 'C', to: 'T4', cost: 1 },
    { id: 'w2-b-t5', from: 'B', to: 'T5', cost: 1 },
  ],
  candidateEdges: [
    { id: 'w2-c-t3', from: 'C', to: 'T3', cost: 1, eligibleForCommunity: true },
    { id: 'w2-a-t4', from: 'A', to: 'T4', cost: 1, eligibleForCommunity: true },
    { id: 'w2-c-t5', from: 'C', to: 'T5', cost: 1, eligibleForCommunity: true },
    { id: 'w2-t3-t4', from: 'T3', to: 'T4', cost: 2, eligibleForCommunity: true },
  ],
  criticalTargets: ['T1', 'T2', 'T3', 'T4', 'T5'],
  communityBudget: 9,
};

const weekDec14Nodes: NetworkNode[] = [
  { id: 'S', label: 'Heartwood', kind: 'source' },
  { id: 'A', label: 'West Trunk', kind: 'relay' },
  { id: 'B', label: 'East Trunk', kind: 'relay' },
  { id: 'T1', label: 'Infirmary', kind: 'target' },
  { id: 'T2', label: 'Foundry', kind: 'target' },
  { id: 'T3', label: 'Granary', kind: 'target' },
  { id: 'T4', label: 'Observatory', kind: 'target' },
  { id: 'T5', label: 'Sanctuary', kind: 'target' },
];

const weekDec14Universe: WeeklyUniverse = {
  id: 'universe-2026-12-14-01',
  weekId: '2026-12-14',
  sourceNode: 'S',
  nodes: weekDec14Nodes,
  seedEdges: [
    { id: 'w3-base-s-a', from: 'S', to: 'A', cost: 0 },
    { id: 'w3-base-s-b', from: 'S', to: 'B', cost: 0 },
    { id: 'w3-base-a-b', from: 'A', to: 'B', cost: 0 },
    { id: 'w3-a-t1', from: 'A', to: 'T1', cost: 1 },
    { id: 'w3-b-t1', from: 'B', to: 'T1', cost: 1 },
    { id: 'w3-a-t2', from: 'A', to: 'T2', cost: 1 },
    { id: 'w3-b-t2', from: 'B', to: 'T2', cost: 1 },
    { id: 'w3-a-t3', from: 'A', to: 'T3', cost: 1 },
    { id: 'w3-b-t4', from: 'B', to: 'T4', cost: 1 },
    { id: 'w3-a-t5', from: 'A', to: 'T5', cost: 1 },
  ],
  candidateEdges: [
    { id: 'w3-b-t3', from: 'B', to: 'T3', cost: 1, eligibleForCommunity: true },
    { id: 'w3-a-t4', from: 'A', to: 'T4', cost: 1, eligibleForCommunity: true },
    { id: 'w3-b-t5', from: 'B', to: 'T5', cost: 1, eligibleForCommunity: true },
    { id: 'w3-t3-t5', from: 'T3', to: 'T5', cost: 2, eligibleForCommunity: true },
  ],
  criticalTargets: ['T1', 'T2', 'T3', 'T4', 'T5'],
  communityBudget: 9,
};

export const WEEKLY_UNIVERSES: WeeklyUniverse[] = [
  demoWeeklyUniverse,
  weekDec07Universe,
  weekDec14Universe,
];

export const getWeeklyUniverseById = (id: string): WeeklyUniverse | undefined => {
  return WEEKLY_UNIVERSES.find((universe) => universe.id === id);
};

export const getWeeklyUniverseForWeek = (
  weekId: string
): WeeklyUniverse | undefined => {
  return WEEKLY_UNIVERSES.find((universe) => universe.weekId === weekId);
};
