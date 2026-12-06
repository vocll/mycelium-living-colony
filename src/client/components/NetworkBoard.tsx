import { type PointerEvent, useId, useMemo, useRef, useState } from 'react';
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

type DragState = {
  sourceId: string;
  cursor: Point;
  movedFar: boolean;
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
  const suppressClickNodeRef = useRef<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const titleId = useId();
  const descId = useId();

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

  const connectNodePair = (a: string, b: string) => {
    if (!interactive || !onToggleEdge) return;
    if (a === b) return;
    const matched = findCandidateEdgeBetween(candidateEdges, a, b);
    if (matched) {
      onToggleEdge(matched.id);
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
    });
  };

  const handleSvgPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const point = clientToViewBox(event.clientX, event.clientY);
    if (!point) return;
    const origin = nodePositions[dragState.sourceId];
    const movedFar =
      origin !== undefined &&
      Math.hypot(point.x - origin.x, point.y - origin.y) >= 14;
    setDragState((prev) =>
      prev
        ? {
            sourceId: prev.sourceId,
            cursor: point,
            movedFar: prev.movedFar || movedFar,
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
          data-verified={networkVerified ? 'true' : 'false'}
          data-flow-paused={flowPaused ? 'true' : 'false'}
          className="network-board-svg"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={clearDrag}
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
                  {...(onToggleEdge ? { onToggle: onToggleEdge } : {})}
                />
              );
            })}

            {dragState && dragState.movedFar && activeOrigin && (
              <line
                x1={activeOrigin.x}
                y1={activeOrigin.y}
                x2={dragState.cursor.x}
                y2={dragState.cursor.y}
                stroke="var(--color-focus)"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                pointerEvents="none"
              />
            )}
          </g>

          <g>
            {nodes.map((node) => {
              const pos = nodePositions[node.id];
              if (!pos) return null;
              return (
                <NetworkNode
                  key={node.id}
                  node={node}
                  position={pos}
                  isSelectedSource={selectedSourceNodeId === node.id}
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
