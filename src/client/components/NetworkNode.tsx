import type { KeyboardEvent, PointerEvent } from 'react';
import type { NetworkNode as NetworkNodeModel } from '../../shared/types';
import type { Point } from './network-layout';

type NetworkNodeProps = {
  node: NetworkNodeModel;
  position: Point;
  isSelectedSource: boolean;
  isDraggingSource?: boolean;
  isValidDropTarget?: boolean;
  isHoveredDropTarget?: boolean;
  isDisconnected: boolean;
  isVerified?: boolean;
  interactive: boolean;
  onActivate: (nodeId: string) => void;
  onPointerStart?: (nodeId: string, event: PointerEvent<SVGGElement>) => void;
  onPointerEnd?: (nodeId: string, event: PointerEvent<SVGGElement>) => void;
  onArrowNavigate?: (nodeId: string, direction: 'prev' | 'next') => void;
};

const hexagonPoints = (radius: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    pts.push(
      `${(radius * Math.cos(angle)).toFixed(1)},${(radius * Math.sin(angle)).toFixed(1)}`
    );
  }
  return pts.join(' ');
};

export const NetworkNode = ({
  node,
  position,
  isSelectedSource,
  isDraggingSource = false,
  isValidDropTarget = false,
  isHoveredDropTarget = false,
  isDisconnected,
  isVerified = false,
  interactive,
  onActivate,
  onPointerStart,
  onPointerEnd,
  onArrowNavigate,
}: NetworkNodeProps) => {
  const roleDesc =
    node.kind === 'source'
      ? 'Source hub'
      : node.kind === 'target'
        ? isDisconnected
          ? 'Critical target, disconnected on failure'
          : 'Critical target'
        : 'Relay node';

  const strokeColor = isDisconnected
    ? 'var(--color-error)'
    : isSelectedSource || isDraggingSource || isHoveredDropTarget
      ? 'var(--color-focus)'
      : node.kind === 'source'
        ? 'var(--node-source)'
        : node.kind === 'target'
          ? 'var(--node-target)'
          : 'var(--node-relay)';

  const handleKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (!interactive) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      onActivate(node.id);
    } else if (event.key === ' ') {
      event.preventDefault();
    } else if (
      event.key === 'ArrowRight' ||
      event.key === 'ArrowDown'
    ) {
      event.preventDefault();
      onArrowNavigate?.(node.id, 'next');
    } else if (
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowUp'
    ) {
      event.preventDefault();
      onArrowNavigate?.(node.id, 'prev');
    }
  };

  const handleKeyUp = (event: KeyboardEvent<SVGGElement>) => {
    if (!interactive) return;
    if (event.key === ' ') {
      event.preventDefault();
      onActivate(node.id);
    }
  };

  return (
    <g
      transform={`translate(${position.x}, ${position.y})`}
      data-node-id={node.id}
      data-node-kind={node.kind}
      data-disconnected={isDisconnected ? 'true' : 'false'}
      data-drag-source={isDraggingSource ? 'true' : undefined}
      data-valid-drop={isValidDropTarget ? 'true' : undefined}
      data-drop-hover={isHoveredDropTarget ? 'true' : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={`${node.label} (${node.id}), ${roleDesc}`}
      aria-pressed={interactive && node.kind !== 'source' ? isSelectedSource : isSelectedSource ? true : undefined}
      className={interactive ? 'cursor-pointer focus-visible:outline-none' : undefined}
      onClick={
        interactive
          ? (event) => {
              event.stopPropagation();
              onActivate(node.id);
            }
          : undefined
      }
      onPointerDown={
        interactive
          ? (event) => onPointerStart?.(node.id, event)
          : undefined
      }
      onPointerUp={
        interactive
          ? (event) => onPointerEnd?.(node.id, event)
          : undefined
      }
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
    >
      {/* Minimum >= 44px touch/click target hit surface */}
      <circle r={26} fill="transparent" />

      {isVerified && !isDisconnected && node.kind !== 'relay' && (
        <circle
          r={24}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={1.75}
          data-node-verified-ring="true"
          className="node-verified-ring"
          pointerEvents="none"
        />
      )}

      {isValidDropTarget && !isHoveredDropTarget && (
        <circle
          r={24}
          fill="none"
          stroke="var(--color-secondary)"
          strokeWidth={1.75}
          strokeDasharray="4 4"
          opacity={0.78}
          pointerEvents="none"
        />
      )}

      {isHoveredDropTarget && (
        <circle
          r={27}
          fill="var(--color-primary)"
          fillOpacity={0.14}
          stroke="var(--color-focus)"
          strokeWidth={2.5}
          className="drag-snap-ring"
          pointerEvents="none"
        />
      )}

      {(isSelectedSource || isDraggingSource) && !isHoveredDropTarget && (
        <circle
          r={24}
          fill="none"
          stroke="var(--color-focus)"
          strokeWidth={2.5}
          strokeDasharray="4 3"
          pointerEvents="none"
        />
      )}

      {node.kind === 'source' && (
        <>
          <polygon
            points={hexagonPoints(21)}
            fill="var(--color-surface-raised)"
            stroke={strokeColor}
            strokeWidth={3}
          />
          <circle r={6} fill={strokeColor} />
        </>
      )}

      {node.kind === 'target' && (
        <>
          <polygon
            points="0,-20 20,0 0,20 -20,0"
            fill="var(--color-surface-raised)"
            stroke={strokeColor}
            strokeWidth={isDisconnected ? 3.5 : 2.5}
            strokeDasharray={isDisconnected ? '4 2' : undefined}
          />
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fill={strokeColor}
            fontSize={11}
            fontWeight={700}
          >
            {isDisconnected ? '!' : node.id}
          </text>
        </>
      )}

      {node.kind === 'relay' && (
        <>
          <circle
            r={16}
            fill="var(--color-surface-raised)"
            stroke={strokeColor}
            strokeWidth={2.5}
          />
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fill={strokeColor}
            fontSize={11}
            fontWeight={700}
          >
            {node.id}
          </text>
        </>
      )}

      {/* Node readable text pill below node shape */}
      <rect
        x={-48}
        y={24}
        width={96}
        height={20}
        rx={6}
        fill="var(--color-surface)"
        fillOpacity={0.92}
        stroke="var(--color-border)"
        strokeWidth={1}
      />
      <text
        x={0}
        y={37}
        textAnchor="middle"
        fill="var(--color-text)"
        fontSize={11}
        fontWeight={600}
      >
        {node.label}
      </text>
    </g>
  );
};
