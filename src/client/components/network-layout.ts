import type { NetworkEdge, NetworkNode } from '../../shared/types';

export type Point = {
  x: number;
  y: number;
};

export const BOARD_VIEWBOX_WIDTH = 1000;
export const BOARD_VIEWBOX_HEIGHT = 560;

const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value));
};

/**
 * Deterministic presentation layout placing source at top-center, relays in the
 * middle tier, and targets along a gentle lower arc. Presentation only; never
 * determines graph validity.
 */
export const calculateNodePositions = (
  nodes: NetworkNode[]
): Record<string, Point> => {
  const positions: Record<string, Point> = {};
  const source = nodes.find((node) => node.kind === 'source');
  if (source) {
    positions[source.id] = { x: 500, y: 86 };
  }

  const remaining = nodes.filter((node) => node.id !== source?.id);
  const relays = remaining.filter((node) => node.kind === 'relay');
  const targets = remaining.filter((node) => node.kind === 'target');

  relays.forEach((node, index) => {
    let x = 500;
    if (relays.length === 2) {
      x = index === 0 ? 300 : 700;
    } else if (relays.length > 2) {
      const span = 560;
      const ratio = index / (relays.length - 1);
      x = 220 + span * ratio;
    }
    positions[node.id] = { x, y: 248 };
  });

  targets.forEach((node, index) => {
    const ratio = index / Math.max(1, targets.length - 1);
    const angle = Math.PI * (0.1 + 0.8 * ratio);
    const x =
      targets.length === 1
        ? 500
        : clamp(500 + 390 * Math.cos(angle), 96, BOARD_VIEWBOX_WIDTH - 96);
    const y =
      targets.length === 1
        ? 440
        : clamp(404 + 102 * Math.sin(angle), 330, BOARD_VIEWBOX_HEIGHT - 64);
    positions[node.id] = { x: Math.round(x), y: Math.round(y) };
  });

  return positions;
};

const distanceSq = (a: Point, b: Point): number => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
};

/**
 * Places each edge label near its segment midpoint with perpendicular offsets
 * so cost labels never overlap node silhouettes or neighboring labels.
 */
export const calculateEdgeLabelPositions = (
  edges: NetworkEdge[],
  nodePositions: Record<string, Point>
): Record<string, Point> => {
  const labelPositions: Record<string, Point> = {};
  const occupiedNodes = Object.values(nodePositions);
  const placedLabels: Point[] = [];
  const candidateOffsets = [0, 18, -18, 32, -32, 46, -46];

  for (const edge of edges) {
    const fromPt = nodePositions[edge.from];
    const toPt = nodePositions[edge.to];
    if (!fromPt || !toPt) {
      continue;
    }

    const dx = toPt.x - fromPt.x;
    const dy = toPt.y - fromPt.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    // Slight stagger away from exact 0.5 avoids stacked parallel crossings
    const baseRatio = edge.from < edge.to ? 0.48 : 0.52;
    const baseX = fromPt.x + dx * baseRatio;
    const baseY = fromPt.y + dy * baseRatio;

    let chosen: Point = { x: Math.round(baseX), y: Math.round(baseY) };
    let bestScore = -Infinity;

    for (const offset of candidateOffsets) {
      const cand: Point = {
        x: clamp(Math.round(baseX + nx * offset), 36, BOARD_VIEWBOX_WIDTH - 36),
        y: clamp(Math.round(baseY + ny * offset), 28, BOARD_VIEWBOX_HEIGHT - 24),
      };

      const minNodeDistSq = occupiedNodes.reduce(
        (min, nodePt) => Math.min(min, distanceSq(cand, nodePt)),
        Infinity
      );
      const minLabelDistSq = placedLabels.reduce(
        (min, labelPt) => Math.min(min, distanceSq(cand, labelPt)),
        Infinity
      );

      // Prefer points clear of nodes (>= 46px) and other labels (>= 28px)
      const clearNodes = minNodeDistSq >= 46 * 46;
      const clearLabels = minLabelDistSq >= 28 * 28;
      if (clearNodes && clearLabels) {
        chosen = cand;
        break;
      }

      const score = Math.min(minNodeDistSq, minLabelDistSq * 1.4) - Math.abs(offset);
      if (score > bestScore) {
        bestScore = score;
        chosen = cand;
      }
    }

    placedLabels.push(chosen);
    labelPositions[edge.id] = chosen;
  }

  return labelPositions;
};
