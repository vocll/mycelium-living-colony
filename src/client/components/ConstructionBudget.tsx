import { ResetIcon, UndoIcon } from './ui/Icons';
import { Button, Card, StatusBadge } from './ui/Primitives';

type ConstructionBudgetProps = {
  usedBudget: number;
  individualBudget: number;
  parCost: number;
  remainingBudget: number;
  selectedCount: number;
  canUndo: boolean;
  canReset: boolean;
  disabled?: boolean;
  onUndo: () => void;
  onReset: () => void;
};

export const ConstructionBudget = ({
  usedBudget,
  individualBudget,
  parCost,
  remainingBudget,
  selectedCount,
  canUndo,
  canReset,
  disabled = false,
  onUndo,
  onReset,
}: ConstructionBudgetProps) => {
  const nearLimit = remainingBudget <= 1;
  const overBudget = remainingBudget < 0;

  return (
    <Card className="bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-[var(--color-text)]">
            Budget Used: {usedBudget} / {individualBudget}
          </span>
          <StatusBadge
            tone={overBudget ? 'error' : nearLimit ? 'warning' : 'info'}
            label={
              overBudget
                ? 'Over budget'
                : `${remainingBudget} remaining`
            }
          />
          <StatusBadge tone="neutral" label={`${selectedCount} chosen · Par ${parCost}`} />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            disabled={disabled || !canUndo}
            onClick={onUndo}
          >
            <UndoIcon size={15} />
            <span>Undo</span>
          </Button>
          <Button
            variant="ghost"
            disabled={disabled || !canReset}
            onClick={onReset}
          >
            <ResetIcon size={15} />
            <span>Reset</span>
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-1.5">
        <label
          htmlFor="construction-budget-progress"
          className="visually-hidden"
        >
          Construction budget usage
        </label>
        <progress
          id="construction-budget-progress"
          value={Math.max(0, Math.min(usedBudget, individualBudget))}
          max={Math.max(1, individualBudget)}
          className="h-2.5 w-full overflow-hidden rounded-[var(--radius-pill)]"
        />
        {nearLimit && (
          <p className="text-xs text-[var(--color-warning)]">
            Near budget ceiling — toggle off higher-cost links if another backup path is needed.
          </p>
        )}
      </div>
    </Card>
  );
};
