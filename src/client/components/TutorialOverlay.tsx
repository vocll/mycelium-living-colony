import { Button, Card } from './ui/Primitives';

type TutorialOverlayProps = {
  visible: boolean;
  onDismiss?: () => void;
};

/**
 * Non-blocking 3-step quick guide that introduces daily resilience rules
 * without blocking pointer or keyboard interaction on the network board.
 */
export const TutorialOverlay = ({ visible, onDismiss }: TutorialOverlayProps) => {
  if (!visible) {
    return null;
  }

  return (
    <Card className="border-[var(--color-secondary)] bg-[var(--color-surface-raised)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex-1 min-w-[220px]">
          <h2 className="text-sm font-semibold text-[var(--color-secondary)]">
            How Today’s Colony Works
          </h2>
          <ol className="mt-2 grid gap-2 text-xs text-[var(--color-text)] sm:grid-cols-3">
            <li className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
              <strong className="text-[var(--color-primary)]">1. Connect all targets:</strong>{' '}
              Tap or drag between two nodes (or press Enter) to add/remove candidate links.
            </li>
            <li className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
              <strong className="text-[var(--color-accent)]">2. Stay within budget:</strong>{' '}
              Existing seed links count toward cost; build redundant paths without overspending.
            </li>
            <li className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
              <strong className="text-[var(--color-secondary)]">3. Survive any cut:</strong>{' '}
              Test the network—every destination must stay reachable if any one link breaks.
            </li>
          </ol>
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
            Hexagon = Hub · Circles = Relays · Diamonds = Targets · Keys: U undo, R reset, T test, Esc dismiss
          </p>
        </div>
        {onDismiss && (
          <Button variant="ghost" onClick={onDismiss} aria-label="Dismiss quick guide">
            Hide guide
          </Button>
        )}
      </div>
    </Card>
  );
};
