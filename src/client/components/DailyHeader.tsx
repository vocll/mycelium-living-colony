import { CHALLENGE_PROVENANCE_NOTICE } from '../../shared/graph-utils';
import type { NetworkChallenge, PublicValidatedResult } from '../../shared/types';
import { Card, MetricCard, StatusBadge } from './ui/Primitives';
import { formatCount, formatRankBadge } from './ui/formatters';

type DailyHeaderProps = {
  challenge: NetworkChallenge;
  savedResult: PublicValidatedResult | null;
  savedRank: number | null;
  compact?: boolean;
};

export const DailyHeader = ({
  challenge,
  savedResult,
  savedRank,
  compact = false,
}: DailyHeaderProps) => {
  return (
    <Card className="bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info" label={`UTC ${challenge.date}`} />
            <StatusBadge tone="neutral" label={`Week ${challenge.weekId}`} />
            {savedResult && (
              <StatusBadge
                tone="success"
                label={
                  savedRank !== null
                    ? `Saved Best: ${formatCount(savedResult.totalCost)} (${formatRankBadge(savedRank)})`
                    : `Saved Best: ${formatCount(savedResult.totalCost)}`
                }
              />
            )}
          </div>
          <h2 className="mt-2 font-bold text-[var(--color-text)]">
            Daily Network Challenge
          </h2>
          {!compact && (
            <>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                Connect all {challenge.criticalTargets.length} critical targets to the hub
                within budget {challenge.individualBudget} (par {challenge.parCost}) so every
                target stays reachable when any single active connection fails.
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                {CHALLENGE_PROVENANCE_NOTICE}
              </p>
            </>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-2 text-center sm:min-w-[180px] m-0">
          <MetricCard
            label="Par Cost"
            value={formatCount(challenge.parCost)}
            tone="primary"
          />
          <MetricCard
            label="Max Budget"
            value={formatCount(challenge.individualBudget)}
            tone="accent"
          />
        </dl>
      </div>
    </Card>
  );
};
