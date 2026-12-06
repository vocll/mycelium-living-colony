import type { NetworkEdge } from '../../shared/types';
import type { Point } from './network-layout';

export type EdgeVisualState =
  | 'seed'
  | 'available'
  | 'selected'
  | 'failed'
  | 'reinforcement';

type ConnectionEdgeProps = {
  edge: NetworkEdge;
  from: Point;
  to: Point;
  labelPos: Point;
  state: EdgeVisualState;
  interactive: boolean;
  supportCount?: number;
  animateFailure?: boolean;
  networkVerified?: boolean;
  flowPaused?: boolean;
  justConnected?: boolean;
  onToggle?: (edgeId: string) => void;
};

const edgeAppearance = (
  state: EdgeVisualState
): {
  stroke: string;
  strokeWidth: number;
  dashArray?: string;
  badgeFill: string;
  badgeStroke: string;
  badgeTextColor: string;
} => {
  switch (state) {
    case 'seed':
      return {
        stroke: 'var(--edge-seed)',
        strokeWidth: 4,
        badgeFill: 'var(--color-surface)',
        badgeStroke: 'var(--edge-seed)',
        badgeTextColor: 'var(--color-text)',
      };
    case 'selected':
      return {
        stroke: 'var(--edge-selected)',
        strokeWidth: 4.5,
        badgeFill: 'var(--color-surface-raised)',
        badgeStroke: 'var(--edge-selected)',
        badgeTextColor: 'var(--color-primary)',
      };
    case 'failed':
      return {
        stroke: 'var(--edge-failed)',
        strokeWidth: 4,
        dashArray: '8 6',
        badgeFill: 'var(--color-surface-raised)',
        badgeStroke: 'var(--edge-failed)',
        badgeTextColor: 'var(--color-error)',
      };
    case 'reinforcement':
      return {
        stroke: 'var(--edge-reinforcement)',
        strokeWidth: 5,
        badgeFill: 'var(--color-surface-raised)',
        badgeStroke: 'var(--edge-reinforcement)',
        badgeTextColor: 'var(--color-secondary)',
      };
    case 'available':
      return {
        stroke: 'var(--edge-available)',
        strokeWidth: 2.25,
        dashArray: '6 5',
        badgeFill: 'var(--color-surface)',
        badgeStroke: 'var(--color-border)',
        badgeTextColor: 'var(--color-text-muted)',
      };
  }
};

export const ConnectionEdge = ({
  edge,
  from,
  to,
  labelPos,
  state,
  interactive,
  supportCount,
  animateFailure = false,
  networkVerified = false,
  flowPaused = false,
  justConnected = false,
  onToggle,
}: ConnectionEdgeProps) => {
  const style = edgeAppearance(state);
  const canClick = interactive && state !== 'seed' && onToggle !== undefined;
  const hasActiveFlow =
    (state === 'seed' || state === 'selected' || state === 'reinforcement') &&
    !flowPaused;
  const flowClassName = networkVerified
    ? 'edge-flow-pulse-verified'
    : state === 'seed'
      ? 'edge-flow-pulse-seed'
      : 'edge-flow-pulse';
  const labelText =
    supportCount !== undefined && supportCount > 0
      ? `${edge.cost} · ${supportCount}v`
      : state === 'seed' && edge.cost === 0
        ? 'Base'
        : String(edge.cost);

  return (
    <g
      data-edge-id={edge.id}
      data-edge-state={state}
      data-just-connected={justConnected ? 'true' : undefined}
      className={animateFailure && state === 'failed' ? 'edge-failure-animated' : undefined}
    >
      {justConnected && (state === 'selected' || state === 'reinforcement') && (
        <line
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          stroke="var(--edge-flow)"
          strokeWidth={11}
          strokeLinecap="round"
          pointerEvents="none"
          className="edge-connect-flash"
        />
      )}

      {(state === 'selected' || state === 'reinforcement') && (
        <line
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          stroke={style.stroke}
          strokeOpacity={networkVerified ? 0.38 : 0.28}
          strokeWidth={networkVerified ? 12 : 10}
          strokeLinecap="round"
        />
      )}

      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke={style.stroke}
        strokeWidth={style.strokeWidth}
        strokeDasharray={style.dashArray}
        strokeLinecap="round"
      />

      {hasActiveFlow && (
        <line
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          data-edge-flow="true"
          stroke="var(--edge-flow)"
          strokeOpacity={
            state === 'seed' ? 0.56 : networkVerified ? 0.94 : 0.8
          }
          strokeWidth={state === 'seed' ? 1.5 : 2.1}
          strokeDasharray={networkVerified ? '6 14' : state === 'seed' ? '3 19' : '5 17'}
          strokeLinecap="round"
          pointerEvents="none"
          className={flowClassName}
        />
      )}

      {canClick && (
        <line
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          stroke="transparent"
          strokeWidth={22}
          className="cursor-pointer"
          onClick={() => onToggle(edge.id)}
        />
      )}

      <g
        transform={`translate(${labelPos.x}, ${labelPos.y})`}
        onClick={canClick ? () => onToggle(edge.id) : undefined}
        className={canClick ? 'cursor-pointer' : undefined}
      >
        <rect
          x={-18}
          y={-11}
          width={36}
          height={22}
          rx={6}
          fill={style.badgeFill}
          stroke={style.badgeStroke}
          strokeWidth={1.5}
        />
        <text
          x={0}
          y={4}
          textAnchor="middle"
          fill={style.badgeTextColor}
          fontSize={11}
          fontWeight={600}
        >
          {state === 'failed' ? `X ${labelText}` : labelText}
        </text>
      </g>
    </g>
  );
};
