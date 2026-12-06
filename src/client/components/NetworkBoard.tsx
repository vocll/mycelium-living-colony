import { type PointerEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { findCandidateEdgeBetween } from '../../shared/graph-utils';
import type { NetworkEdge, NetworkNode as NetworkNodeModel } from '../../shared/types';
import { ConnectionEdge, type EdgeVisualState } from './ConnectionEdge';
import { NetworkNode } from './NetworkNode';
import {
  BOARD_VIEWBOX_HEIGHT,
  BOARD_VIEWBOX_WIDTH,
  type Point,
  calculateEdgeLabelPositions,
  calculateNodePositions,
} from './network-layout';

type NetworkBoardProps = {
  nodes: NetworkNodeModel[];
  seedEdges: NetworkEdge[];
  candidateEdges: NetworkEdge[];
  selectedEdgeIds: string[];
  reinforcementEdgeIds?: string[];
  supportCounts?: Record<string, number>;
  failedEdgeId?: string | null;
  disconnectedTargetId?: string | null;
  animateFailure?: boolean;
  networkVerified?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  title?: string;
  description?: string;
  onToggleEdge?: (edgeId: string) => void;
  onAnnounce?: (message: string) => void;
};

const DRAG_SNAP_RADIUS = 44;

type DragState = {
  sourceId: string;
  cursor: Point;
  movedFar: boolean;
  hoveredTargetId: string | null;
};

export const NetworkBoard = ({
  nodes,
  seedEdges,
  candidateEdges,
  selectedEdgeIds,
  reinforcementEdgeIds = [],
  supportCounts,
  failedEdgeId = null,
  disconnectedTargetId = null,
  animateFailure = false,
  networkVerified = false,
  readOnly = false,
  disabled = false,
  title = 'Colony network graph',
  description,
  onToggleEdge,
  onAnnounce,
}: NetworkBoardProps) => {
  const interactive = !readOnly && !disabled && onToggleEdge !== undefined;
  const [selectedSourceNodeId, setSelectedSourceNodeId] = useState<string | null>(
    null
  );
  const [flowPaused, setFlowPaused] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [justConnectedEdgeId, setJustConnectedEdgeId] = useState<string | null>(
    null
  );
  const flashTimerRef = useRef<number | null>(null);
  const suppressClickNodeRef = useRef<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const nodePositions = useMemo(() => calculateNodePositions(nodes), [nodes]);
  const allEdges = useMemo(
    () => [...seedEdges, ...candidateEdges],
    [seedEdges, candidateEdges]
  );
  const labelPositions = useMemo(
    () => calculateEdgeLabelPositions(allEdges, nodePositions),
    [allEdges, nodePositions]
  );

  const selectedSet = useMemo(() => new Set(selectedEdgeIds), [selectedEdgeIds]);
  const reinforcementSet = useMemo(
    () => new Set(reinforcementEdgeIds),
    [reinforcementEdgeIds]
  );
  const seedIdSet = useMemo(
    () => new Set(seedEdges.map((edge) => edge.id)),
    [seedEdges]
  );

  const clientToViewBox = (clientX: number, clientY: number): Point | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * BOARD_VIEWBOX_WIDTH,
      y: ((clientY - rect.top) / rect.height) * BOARD_VIEWBOX_HEIGHT,
    };
  };

  const triggerEdgeToggle = (edgeId: string) => {
    if (!interactive || !onToggleEdge) return;
    if (!selectedSet.has(edgeId)) {
      setJustConnectedEdgeId(edgeId);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setJustConnectedEdgeId(null);
      }, 650);
    }
    onToggleEdge(edgeId);
  };

  const validDropTargetSet = useMemo(() => {
    if (!dragState || !dragState.movedFar) {
      return new Set<string>();
    }
    const valid = new Set<string>();
    for (const edge of candidateEdges) {
      if (edge.from === dragState.sourceId) {
        valid.add(edge.to);
      } else if (edge.to === dragState.sourceId) {
        valid.add(edge.from);
      }
    }
    return valid;
  }, [candidateEdges, dragState]);

  const findSnapTargetId = (sourceId: string, cursor: Point): string | null => {
    let bestId: string | null = null;
    let bestDistance = DRAG_SNAP_RADIUS;
    for (const node of nodes) {
      if (node.id === sourceId) continue;
      if (!findCandidateEdgeBetween(candidateEdges, sourceId, node.id)) {
        continue;
      }
      const pos = nodePositions[node.id];
      if (!pos) continue;
      const dist = Math.hypot(cursor.x - pos.x, cursor.y - pos.y);
      if (dist <= bestDistance) {
        bestDistance = dist;
        bestId = node.id;
      }
    }
    return bestId;
  };

  const connectNodePair = (a: string, b: string) => {
    if (!interactive || !onToggleEdge) return;
    if (a === b) return;
    const matched = findCandidateEdgeBetween(candidateEdges, a, b);
    if (matched) {
      triggerEdgeToggle(matched.id);
    } else {
      onAnnounce?.("That connection is not available in today's challenge.");
    }
  };

  const handleActivateNode = (nodeId: string) => {
    if (!interactive) return;
    if (suppressClickNodeRef.current === nodeId) {
      suppressClickNodeRef.current = null;
      return;
    }
    suppressClickNodeRef.current = null;
    if (selectedSourceNodeId === null) {
      setSelectedSourceNodeId(nodeId);
      const node = nodes.find((item) => item.id === nodeId);
      onAnnounce?.(
        `Selected ${node?.label ?? nodeId}. Choose a second node to toggle their connection.`
      );
      return;
    }
    if (selectedSourceNodeId === nodeId) {
      setSelectedSourceNodeId(null);
      onAnnounce?.('Cleared node selection.');
      return;
    }
    connectNodePair(selectedSourceNodeId, nodeId);
    setSelectedSourceNodeId(null);
  };

  const handlePointerStart = (
    nodeId: string,
    event: PointerEvent<SVGGElement>
  ) => {
    if (!interactive) return;
    const point =
      clientToViewBox(event.clientX, event.clientY) ??
      nodePositions[nodeId] ?? { x: 500, y: 280 };
    setDragState({
      sourceId: nodeId,
      cursor: point,
      movedFar: false,
      hoveredTargetId: null,
    });
  };

  const handleSvgPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const point = clientToViewBox(event.clientX, event.clientY);
    if (!point) return;
    const origin = nodePositions[dragState.sourceId];
    const movedFar =
      dragState.movedFar ||
      (origin !== undefined &&
        Math.hypot(point.x - origin.x, point.y - origin.y) >= 14);
    const hoveredTargetId = movedFar
      ? findSnapTargetId(dragState.sourceId, point)
      : null;
    setDragState((prev) =>
      prev
        ? {
            sourceId: prev.sourceId,
            cursor: point,
            movedFar,
            hoveredTargetId,
          }
        : null
    );
  };

  const handleNodePointerEnd = (
    targetNodeId: string,
    event: PointerEvent<SVGGElement>
  ) => {
    if (!dragState || !interactive) return;
    event.stopPropagation();
    const { sourceId, movedFar } = dragState;
    setDragState(null);
    if (movedFar && sourceId === targetNodeId) {
      suppressClickNodeRef.current = sourceId;
      return;
    }
    if (movedFar && sourceId !== targetNodeId) {
      suppressClickNodeRef.current = null;
      setSelectedSourceNodeId(null);
      connectNodePair(sourceId, targetNodeId);
    }
  };

  const handleSvgPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const { sourceId, movedFar, cursor, hoveredTargetId } = dragState;
    setDragState(null);
    if (!movedFar || !interactive) return;
    const endPoint = clientToViewBox(event.clientX, event.clientY) ?? cursor;
    const snappedTarget =
      hoveredTargetId ?? findSnapTargetId(sourceId, endPoint);
    if (snappedTarget && snappedTarget !== sourceId) {
      suppressClickNodeRef.current = null;
      setSelectedSourceNodeId(null);
      connectNodePair(sourceId, snappedTarget);
    }
  };

  const clearDrag = () => {
    if (dragState) {
      setDragState(null);
    }
  };

  const handleArrowNavigate = (nodeId: string, direction: 'prev' | 'next') => {
    const idx = nodes.findIndex((item) => item.id === nodeId);
    if (idx === -1 || nodes.length === 0) return;
    const nextIdx =
      direction === 'next'
        ? (idx + 1) % nodes.length
        : (idx - 1 + nodes.length) % nodes.length;
    const targetNode = nodes[nextIdx];
    if (!targetNode || !svgRef.current) return;
    const el = svgRef.current.querySelector(
      `[data-node-id="${targetNode.id}"]`
    );
    if (el instanceof SVGElement || el instanceof HTMLElement) {
      el.focus();
    }
  };

  const getEdgeState = (edge: NetworkEdge): EdgeVisualState => {
    if (failedEdgeId !== null && edge.id === failedEdgeId) {
      return 'failed';
    }
    if (reinforcementSet.has(edge.id)) {
      return 'reinforcement';
    }
    if (seedIdSet.has(edge.id)) {
      return 'seed';
    }
    if (selectedSet.has(edge.id)) {
      return 'selected';
    }
    return 'available';
  };

  const activeOrigin = dragState ? nodePositions[dragState.sourceId] : undefined;
  const snappedEndPoint =
    dragState?.hoveredTargetId !== null && dragState?.hoveredTargetId !== undefined
      ? (nodePositions[dragState.hoveredTargetId] ?? dragState.cursor)
      : dragState?.cursor;
  const hoveredCandidateEdge =
    dragState?.hoveredTargetId !== null && dragState?.hoveredTargetId !== undefined
      ? findCandidateEdgeBetween(
          candidateEdges,
          dragState.sourceId,
          dragState.hoveredTargetId
        )
      : undefined;
  const dragPillLabel = hoveredCandidateEdge
    ? selectedSet.has(hoveredCandidateEdge.id)
      ? 'Remove'
      : `+${hoveredCandidateEdge.cost} cost`
    : null;
  const computedDescription =
    description ??
    `Network graph with ${nodes.length} nodes, ${seedEdges.length} base connections, and ${selectedEdgeIds.length} active candidate connections.`;

  return (
    <figure className="m-0 flex flex-col gap-2">
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-2">
        <svg
          ref={svgRef}
          role="img"
          aria-labelledby={titleId}
          aria-describedby={descId}
          viewBox={`0 0 ${BOARD_VIEWBOX_WIDTH} ${BOARD_VIEWBOX_HEIGHT}`}
          data-dragging={dragState?.movedFar ? 'true' : 'false'}
          data-hovered-target={dragState?.hoveredTargetId ?? ''}
          data-verified={networkVerified ? 'true' : 'false'}
          data-flow-paused={flowPaused ? 'true' : 'false'}
          className="network-board-svg"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={clearDrag}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setSelectedSourceNodeId(null);
              setDragState(null);
              onAnnounce?.('Cleared active node selection.');
            }
          }}
        >
          <title id={titleId}>{title}</title>
          <desc id={descId}>{computedDescription}</desc>

          {/* Render all edges before nodes so nodes stay above edges */}
          <g>
            {allEdges.map((edge) => {
              const from = nodePositions[edge.from];
              const to = nodePositions[edge.to];
              const labelPos = labelPositions[edge.id];
              if (!from || !to || !labelPos) {
                return null;
              }
              return (
                <ConnectionEdge
                  key={edge.id}
                  edge={edge}
                  from={from}
                  to={to}
                  labelPos={labelPos}
                  state={getEdgeState(edge)}
                  interactive={interactive}
                  {...(supportCounts?.[edge.id] !== undefined
                    ? { supportCount: supportCounts[edge.id] }
                    : {})}
                  animateFailure={animateFailure}
                  networkVerified={networkVerified}
                  flowPaused={flowPaused}
                  justConnected={justConnectedEdgeId === edge.id}
                  {...(onToggleEdge ? { onToggle: triggerEdgeToggle } : {})}
                />
              );
            })}

            {dragState &&
              dragState.movedFar &&
              activeOrigin &&
              snappedEndPoint && (
                <g pointerEvents="none" data-drag-preview="true">
                  <line
                    x1={activeOrigin.x}
                    y1={activeOrigin.y}
                    x2={snappedEndPoint.x}
                    y2={snappedEndPoint.y}
                    stroke={
                      dragState.hoveredTargetId
                        ? 'var(--color-primary)'
                        : 'var(--color-focus)'
                    }
                    strokeOpacity={dragState.hoveredTargetId ? 0.3 : 0.18}
                    strokeWidth={dragState.hoveredTargetId ? 10 : 7}
                    strokeLinecap="round"
                  />
                  <line
                    x1={activeOrigin.x}
                    y1={activeOrigin.y}
                    x2={snappedEndPoint.x}
                    y2={snappedEndPoint.y}
                    stroke={
                      dragState.hoveredTargetId
                        ? 'var(--color-primary)'
                        : 'var(--color-focus)'
                    }
                    strokeWidth={3}
                    strokeDasharray="7 5"
                    strokeLinecap="round"
                    className="edge-drag-preview"
                  />
                  <circle
                    cx={snappedEndPoint.x}
                    cy={snappedEndPoint.y}
                    r={dragState.hoveredTargetId ? 7 : 5}
                    fill={
                      dragState.hoveredTargetId
                        ? 'var(--color-primary)'
                        : 'var(--color-focus)'
                    }
                    fillOpacity={0.3}
                  />
                  <circle
                    cx={snappedEndPoint.x}
                    cy={snappedEndPoint.y}
                    r={3}
                    fill="var(--color-bg)"
                    stroke="var(--color-focus)"
                    strokeWidth={1.5}
                  />
                  {dragPillLabel && (
                    <g
                      transform={`translate(${(activeOrigin.x + snappedEndPoint.x) / 2}, ${(activeOrigin.y + snappedEndPoint.y) / 2 - 14})`}
                    >
                      <rect
                        x={-28}
                        y={-10}
                        width={56}
                        height={20}
                        rx={10}
                        fill="var(--color-surface-raised)"
                        stroke="var(--color-primary)"
                        strokeWidth={1.5}
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fill="var(--color-primary)"
                        fontSize={10.5}
                        fontWeight={700}
                      >
                        {dragPillLabel}
                      </text>
                    </g>
                  )}
                </g>
              )}
          </g>

          <g>
            {nodes.map((node) => {
              const pos = nodePositions[node.id];
              if (!pos) return null;
              const isDraggingThisSource =
                dragState?.movedFar === true && dragState.sourceId === node.id;
              const isValidTarget = validDropTargetSet.has(node.id);
              const isHoveredTarget =
                dragState?.movedFar === true &&
                dragState.hoveredTargetId === node.id;
              return (
                <NetworkNode
                  key={node.id}
                  node={node}
                  position={pos}
                  isSelectedSource={selectedSourceNodeId === node.id}
                  isDraggingSource={isDraggingThisSource}
                  isValidDropTarget={isValidTarget}
                  isHoveredDropTarget={isHoveredTarget}
                  isDisconnected={disconnectedTargetId === node.id}
                  isVerified={networkVerified}
                  interactive={interactive}
                  onActivate={handleActivateNode}
                  onPointerStart={handlePointerStart}
                  onPointerEnd={handleNodePointerEnd}
                  onArrowNavigate={handleArrowNavigate}
                />
              );
            })}
          </g>
        </svg>
      </div>

      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)] px-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Hexagon: Source hub</span>
          <span>Circle: Relay</span>
          <span>Diamond: Critical target</span>
          <span>Solid line: Seed / active</span>
          <span>Dashed: Available</span>
          <span>Dashed + X: Cut failure</span>
        </div>
        <button
          type="button"
          onClick={() => setFlowPaused((prev) => !prev)}
          className="mycelium-touch-control min-h-[32px] rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-transparent px-2.5 py-1 text-xs font-medium text-[var(--color-text-muted)] hover:border-[var(--color-border)] hover:text-[var(--color-text)] cursor-pointer transition-colors"
        >
          {flowPaused ? 'Play pulse' : 'Pause pulse'}
        </button>
      </figcaption>
    </figure>
  );
};
