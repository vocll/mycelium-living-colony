import { compareResultAgainstTargets } from '../../shared/graph-utils';
import type {
  NetworkChallenge,
  PublicValidatedResult,
  ValidationResult,
} from '../../shared/types';
import { Button, Card, MetricCard, StatusBadge } from './ui/Primitives';
import { formatCount, formatRankBadge } from './ui/formatters';

type ResultPanelProps = {
  challenge: NetworkChallenge;
  validationResult: ValidationResult | null;
  savedResult: PublicValidatedResult | null;
  savedRank: number | null;
  bestCost: number | null;
  submitting: boolean;
  authNotice: string | null;
  lastSavedMessage: string | null;
  onSubmitSolution: () => void;
};

export const ResultPanel = ({
  challenge,
  validationResult,
  savedResult,
  savedRank,
  bestCost,
  submitting,
  authNotice,
  lastSavedMessage,
  onSubmitSolution,
}: ResultPanelProps) => {
  const canSubmit = validationResult?.valid === true;
  if (!canSubmit && !savedResult && !authNotice && !lastSavedMessage) {
    return null;
  }

  const comparison = compareResultAgainstTargets({
    savedResult,
    currentValidation: validationResult,
    parCost: challenge.parCost,
    bestCost: bestCost ?? savedResult?.totalCost ?? null,
  });

  return (
    <Card className="bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--color-text)]">
            Verified Result & Score Save
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            Saving a verified daily puzzle unlocks your weekly colony contribution.
          </p>
        </div>

        {canSubmit && (
          <Button
            variant="primary"
            disabled={submitting}
            onClick={onSubmitSolution}
          >
            {submitting ? 'Saving solution…' : 'Submit Verified Solution'}
          </Button>
        )}
      </div>

      {lastSavedMessage && (
        <p className="mt-2 text-sm text-[var(--color-primary)]">
          {lastSavedMessage}
        </p>
      )}

      {authNotice && (
        <div
          role="status"
          className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text)]"
        >
          {authNotice}
        </div>
      )}

      {savedResult && (
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 m-0">
          <MetricCard
            label="Saved Cost"
            value={formatCount(savedResult.totalCost)}
            tone="primary"
          />
          <MetricCard
            label="Par Target"
            value={formatCount(challenge.parCost)}
            tone="neutral"
          />
          <MetricCard
            label="Your Rank"
            value={savedRank !== null ? formatRankBadge(savedRank) : 'Top 25+'}
            tone="secondary"
          />
          <MetricCard
            label="Daily Best"
            value={formatCount(bestCost ?? savedResult.totalCost)}
            tone="accent"
          />
        </dl>
      )}

      {savedResult && savedResult.totalCost <= challenge.parCost && (
        <div className="mt-3">
          <StatusBadge tone="success" label="At or better than daily par" />
        </div>
      )}

      {comparison && (
        <div className="mycelium-panel-raised mt-3 p-3 text-xs">
          <p className="font-semibold text-[var(--color-text)]">
            {comparison.headline}
          </p>
          <p className="mt-0.5 text-[var(--color-text-muted)]">
            {comparison.detail}
          </p>
        </div>
      )}
    </Card>
  );
};
