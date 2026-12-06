// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NetworkChallenge } from '../../shared/types';
import { ConstructionBudget } from './ConstructionBudget';
import { NetworkBoard } from './NetworkBoard';
import {
  calculateEdgeLabelPositions,
  calculateNodePositions,
} from './network-layout';

const boardChallenge: NetworkChallenge = {
  id: 'daily-2026-12-05',
  date: '2026-12-05',
  weekId: '2026-11-30',
  weeklyUniverseId: 'universe-2026-11-30-01',
  sourceNode: 'S',
  nodes: [
    { id: 'S', label: 'Colony Hub', kind: 'source' },
    { id: 'A', label: 'North Relay', kind: 'relay' },
    { id: 'B', label: 'South Relay', kind: 'relay' },
    { id: 'T1', label: 'Clinic', kind: 'target' },
    { id: 'T2', label: 'Library', kind: 'target' },
  ],
  seedEdges: [
    { id: 'base-s-a', from: 'S', to: 'A', cost: 0 },
    { id: 'base-s-b', from: 'S', to: 'B', cost: 0 },
  ],
  candidateEdges: [
    { id: 'e-a-t1', from: 'A', to: 'T1', cost: 1 },
    { id: 'e-b-t1', from: 'B', to: 'T1', cost: 1 },
    { id: 'e-a-t2', from: 'A', to: 'T2', cost: 1 },
    { id: 'e-b-t2', from: 'B', to: 'T2', cost: 1 },
  ],
  criticalTargets: ['T1', 'T2'],
  individualBudget: 5,
  communityBudget: 4,
  parCost: 4,
};

afterEach(() => {
  cleanup();
});

describe('NetworkBoard, layout & controls (FE-05, FE-06)', () => {
  it('computes collision-free node and edge label positions', () => {
    const nodePos = calculateNodePositions(boardChallenge.nodes);
    const labelPos = calculateEdgeLabelPositions(
      [...boardChallenge.seedEdges, ...boardChallenge.candidateEdges],
      nodePos
    );

    expect(nodePos['S']).toEqual({ x: 500, y: 86 });
    for (const labelPt of Object.values(labelPos)) {
      for (const nodePt of Object.values(nodePos)) {
        const dist = Math.hypot(labelPt.x - nodePt.x, labelPt.y - nodePt.y);
        expect(dist).toBeGreaterThanOrEqual(32);
      }
    }
  });

  it('supports tap-node-to-tap-node, keyboard Enter/Space, and announces unavailable pairs', () => {
    const onToggleEdge = vi.fn();
    const onAnnounce = vi.fn();

    render(
      <NetworkBoard
        nodes={boardChallenge.nodes}
        seedEdges={boardChallenge.seedEdges}
        candidateEdges={boardChallenge.candidateEdges}
        selectedEdgeIds={['e-a-t1']}
        failedEdgeId="e-a-t1"
        disconnectedTargetId="T1"
        onToggleEdge={onToggleEdge}
        onAnnounce={onAnnounce}
      />
    );

    const relayA = screen.getByRole('button', { name: /North Relay/i });
    const target1 = screen.getByRole('button', { name: /Clinic/i });
    const target2 = screen.getByRole('button', { name: /Library/i });

    // Tap two nodes with candidate edge
    fireEvent.click(relayA);
    fireEvent.click(target2);
    expect(onToggleEdge).toHaveBeenCalledWith('e-a-t2');

    // Non-candidate pair T1 -> T2 announces unavailable cleanly
    fireEvent.click(target1);
    fireEvent.click(target2);
    expect(onAnnounce).toHaveBeenCalledWith(
      "That connection is not available in today's challenge."
    );

    // Keyboard Enter + Space triggers candidate toggle without pointer
    fireEvent.keyDown(relayA, { key: 'Enter' });
    fireEvent.keyDown(target1, { key: ' ' });
    fireEvent.keyUp(target1, { key: ' ' });
    expect(onToggleEdge).toHaveBeenCalledWith('e-a-t1');
  });

  it('renders ConstructionBudget near-limit cue and undo/reset actions', () => {
    const onUndo = vi.fn();
    const onReset = vi.fn();
    render(
      <ConstructionBudget
        usedBudget={4}
        individualBudget={5}
        parCost={4}
        remainingBudget={1}
        selectedCount={4}
        canUndo={true}
        canReset={true}
        onUndo={onUndo}
        onReset={onReset}
      />
    );

    expect(screen.getByText('Budget Used: 4 / 5')).toBeTruthy();
    expect(screen.getByText(/Near budget ceiling/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('renders animated flow filaments on active edges, verified win rings, and supports Pause/Play pulse', () => {
    const { container } = render(
      <NetworkBoard
        nodes={boardChallenge.nodes}
        seedEdges={boardChallenge.seedEdges}
        candidateEdges={boardChallenge.candidateEdges}
        selectedEdgeIds={['e-a-t1', 'e-b-t1']}
        networkVerified={true}
      />
    );

    const svg = screen.getByRole('img');
    expect(svg.getAttribute('data-verified')).toBe('true');
    expect(svg.getAttribute('data-flow-paused')).toBe('false');
    // Seed edges (2) + selected active edges (2) have flow pulses; unchosen available (2) do not
    expect(container.querySelectorAll('[data-edge-flow="true"]')).toHaveLength(4);
    // Source hub + 2 critical targets get verified win rings
    expect(
      container.querySelectorAll('[data-node-verified-ring="true"]')
    ).toHaveLength(3);

    const pauseButton = screen.getByRole('button', { name: 'Pause pulse' });
    expect(pauseButton.getAttribute('aria-pressed')).toBeNull();
    fireEvent.click(pauseButton);

    expect(svg.getAttribute('data-flow-paused')).toBe('true');
    expect(container.querySelectorAll('[data-edge-flow="true"]')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Play pulse' })).toBeTruthy();
  });

  it('shows magnetic snap preview, cost pill, and connect flash when dragging near a valid target', () => {
    const onToggleEdge = vi.fn();
    const nodePos = calculateNodePositions(boardChallenge.nodes);
    const posA = nodePos['A']!;
    const posT2 = nodePos['T2']!;

    const { container } = render(
      <NetworkBoard
        nodes={boardChallenge.nodes}
        seedEdges={boardChallenge.seedEdges}
        candidateEdges={boardChallenge.candidateEdges}
        selectedEdgeIds={[]}
        onToggleEdge={onToggleEdge}
      />
    );

    const svg = screen.getByRole('img');
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 560,
      right: 1000,
      bottom: 560,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const relayA = screen.getByRole('button', { name: /North Relay/i });
    const targetT1 = screen.getByRole('button', { name: /Clinic/i });
    const targetT2 = screen.getByRole('button', { name: /Library/i });

    // Start dragging from Relay A and move within T2's magnetic snap radius (< 44 units)
    fireEvent.pointerDown(relayA, { clientX: posA.x, clientY: posA.y });
    fireEvent.pointerMove(svg, { clientX: posT2.x - 32, clientY: posT2.y });

    expect(svg.getAttribute('data-dragging')).toBe('true');
    expect(svg.getAttribute('data-hovered-target')).toBe('T2');
    expect(container.querySelector('[data-drag-preview="true"]')).toBeTruthy();
    expect(screen.getByText('+1 cost')).toBeTruthy();
    expect(relayA.getAttribute('data-drag-source')).toBe('true');
    expect(targetT1.getAttribute('data-valid-drop')).toBe('true');
    expect(targetT2.getAttribute('data-drop-hover')).toBe('true');

    // Releasing pointer on the SVG (even slightly outside node hit circle) completes magnetic snap
    fireEvent.pointerUp(svg, { clientX: posT2.x - 32, clientY: posT2.y });
    expect(onToggleEdge).toHaveBeenCalledWith('e-a-t2');
    expect(
      container.querySelector('[data-edge-id="e-a-t2"]')?.getAttribute('data-just-connected')
    ).toBe('true');
  });
});
