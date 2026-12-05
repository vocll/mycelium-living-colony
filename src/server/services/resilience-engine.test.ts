import { describe, expect, it } from 'vitest';
import { demoWeeklyUniverse } from '../../challenges/fixtures/demo-fixture';
import type { NetworkEdge, NetworkNode } from '../../shared/types';
import {
  allTargetsReachable,
  analyzeEdgeFailures,
  bfsReachable,
  buildGraph,
  calculateVulnerability,
  removeEdge,
} from './resilience-engine';

const nodes: NetworkNode[] = [
  { id: 'S', label: 'Source', kind: 'source' },
  { id: 'A', label: 'Relay A', kind: 'relay' },
  { id: 'T1', label: 'Target 1', kind: 'target' },
];

describe('resilience-engine graph building (BE-03.1)', () => {
  it('builds symmetric adjacency sets for undirected edges', () => {
    const edges: NetworkEdge[] = [
      { id: 'e1', from: 'S', to: 'A', cost: 0 },
      { id: 'e2', from: 'A', to: 'T1', cost: 1 },
    ];
    const graph = buildGraph(nodes, edges);
    expect(graph.adjacency.get('S')?.has('A')).toBe(true);
    expect(graph.adjacency.get('A')?.has('S')).toBe(true);
    expect(graph.adjacency.get('A')?.has('T1')).toBe(true);
    expect(graph.adjacency.get('T1')?.has('A')).toBe(true);
    expect(graph.adjacency.get('S')?.has('T1')).toBe(false);
  });

  it('rejects duplicate nodes, duplicate edges, unknown endpoints, and self-loops', () => {
    expect(() =>
      buildGraph(
        [...nodes, { id: 'A', label: 'Dup', kind: 'relay' }],
        []
      )
    ).toThrow(/Duplicate node/);

    expect(() =>
      buildGraph(nodes, [
        { id: 'e1', from: 'S', to: 'A', cost: 0 },
        { id: 'e1', from: 'A', to: 'T1', cost: 1 },
      ])
    ).toThrow(/Duplicate edge/);

    expect(() =>
      buildGraph(nodes, [{ id: 'bad', from: 'S', to: 'Z', cost: 1 }])
    ).toThrow(/Unknown endpoint/);

    expect(() =>
      buildGraph(nodes, [{ id: 'loop', from: 'A', to: 'A', cost: 1 }])
    ).toThrow(/Self-loop/);
  });

  it('removes a target edge immutably without altering original array (BE-03.2)', () => {
    const edges: NetworkEdge[] = [
      { id: 'e1', from: 'S', to: 'A', cost: 0 },
      { id: 'e2', from: 'A', to: 'T1', cost: 1 },
    ];
    const withoutE1 = removeEdge(edges, 'e1');
    expect(withoutE1).toHaveLength(1);
    expect(withoutE1[0]?.id).toBe('e2');
    expect(edges).toHaveLength(2);
    expect(removeEdge(edges, 'non-existent')).toHaveLength(2);
  });

  it('computes BFS reachability across cycles, disconnected islands, and unknown nodes (BE-03.3)', () => {
    const cyclicNodes: NetworkNode[] = [
      ...nodes,
      { id: 'B', label: 'Relay B', kind: 'relay' },
      { id: 'T2', label: 'Isolated Target', kind: 'target' },
    ];
    const cyclicEdges: NetworkEdge[] = [
      { id: 'e1', from: 'S', to: 'A', cost: 0 },
      { id: 'e2', from: 'A', to: 'B', cost: 0 },
      { id: 'e3', from: 'B', to: 'S', cost: 0 },
      { id: 'e4', from: 'B', to: 'T1', cost: 1 },
    ];
    const graph = buildGraph(cyclicNodes, cyclicEdges);

    expect(bfsReachable(graph, 'S', 'S')).toBe(true);
    expect(bfsReachable(graph, 'S', 'T1')).toBe(true);
    expect(bfsReachable(graph, 'S', 'T2')).toBe(false);
    expect(bfsReachable(graph, 'S', 'MISSING')).toBe(false);
    expect(bfsReachable(graph, 'MISSING', 'T1')).toBe(false);
  });

  it('checks allTargetsReachable across connected, partial, and empty target sets (BE-03.4)', () => {
    const multiNodes: NetworkNode[] = [
      ...nodes,
      { id: 'T2', label: 'Target 2', kind: 'target' },
    ];
    const connectedEdges: NetworkEdge[] = [
      { id: 'e1', from: 'S', to: 'A', cost: 0 },
      { id: 'e2', from: 'A', to: 'T1', cost: 1 },
      { id: 'e3', from: 'A', to: 'T2', cost: 1 },
    ];
    expect(
      allTargetsReachable(multiNodes, connectedEdges, 'S', ['T1', 'T2'])
    ).toBe(true);
    expect(
      allTargetsReachable(
        multiNodes,
        removeEdge(connectedEdges, 'e3'),
        'S',
        ['T1', 'T2']
      )
    ).toBe(false);
    expect(allTargetsReachable(multiNodes, connectedEdges, 'S', [])).toBe(false);
  });

  it('calculates exact V(G) vulnerability and failure scenarios on hand-calculated and demo graphs (BE-08.2)', () => {
    // Hand-calculated 4-node chain: S - A - T1, A - T2
    // Removing S-A disconnects T1 and T2 (2); A-T1 disconnects T1 (1); A-T2 disconnects T2 (1) => V = 4
    const chainNodes: NetworkNode[] = [
      { id: 'S', label: 'Source', kind: 'source' },
      { id: 'A', label: 'Relay', kind: 'relay' },
      { id: 'T1', label: 'Target 1', kind: 'target' },
      { id: 'T2', label: 'Target 2', kind: 'target' },
    ];
    const chainEdges: NetworkEdge[] = [
      { id: 'sa', from: 'S', to: 'A', cost: 0 },
      { id: 'at1', from: 'A', to: 'T1', cost: 1 },
      { id: 'at2', from: 'A', to: 'T2', cost: 1 },
    ];
    expect(
      calculateVulnerability(chainNodes, chainEdges, 'S', ['T1', 'T2'])
    ).toBe(4);
    expect(analyzeEdgeFailures(chainNodes, chainEdges, 'S', ['T1', 'T2'])).toEqual([
      { removedEdgeId: 'sa', disconnectedTargets: ['T1', 'T2'] },
      { removedEdgeId: 'at1', disconnectedTargets: ['T1'] },
      { removedEdgeId: 'at2', disconnectedTargets: ['T2'] },
    ]);

    // Canonical demoWeeklyUniverse: V(seed) = 2 (T4 & T5 single-route), V(seed + e-a-t5) = 1, V(all) = 0
    expect(
      calculateVulnerability(
        demoWeeklyUniverse.nodes,
        demoWeeklyUniverse.seedEdges,
        demoWeeklyUniverse.sourceNode,
        demoWeeklyUniverse.criticalTargets
      )
    ).toBe(2);

    const edgeAT5 = demoWeeklyUniverse.candidateEdges.find((e) => e.id === 'e-a-t5')!;
    expect(
      calculateVulnerability(
        demoWeeklyUniverse.nodes,
        [...demoWeeklyUniverse.seedEdges, edgeAT5],
        demoWeeklyUniverse.sourceNode,
        demoWeeklyUniverse.criticalTargets
      )
    ).toBe(1);

    expect(
      calculateVulnerability(
        demoWeeklyUniverse.nodes,
        [...demoWeeklyUniverse.seedEdges, ...demoWeeklyUniverse.candidateEdges],
        demoWeeklyUniverse.sourceNode,
        demoWeeklyUniverse.criticalTargets
      )
    ).toBe(0);
  });
});
