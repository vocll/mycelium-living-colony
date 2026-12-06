import {
  type ContributionOutcomeSummary,
  SEEDED_STATE_LABEL,
} from '../../shared/graph-utils';
import type { WeeklyColony, WeeklyUniverse } from '../../shared/types';
import { ContributionForm } from './ContributionForm';
import { NetworkBoard } from './NetworkBoard';
import { RefreshIcon } from './ui/Icons';
import { Button, Card, EmptyState, StatusBadge } from './ui/Primitives';
import { formatCount, formatVulnerabilityMetric } from './ui/formatters';

type CommunityColonyProps = {
  colony: WeeklyColony | null;
  universe: WeeklyUniverse | null;
  vulnerability: number | null;
  supportCounts: Record<string, number>;
  seededState: boolean;
  hasVerifiedSolve: boolean;
  hasContributedThisWeek: boolean;
  contributing: boolean;
  refreshing: boolean;
  outcomeSummary: ContributionOutcomeSummary | null;
  contributionError: string | null;
  pendingRetryEdgeId: string | null;
  onRefresh: () => void;
  onContribute: (edgeId: string) => void;
};

export const CommunityColony = ({
  colony,
  universe,
  vulnerability,
  supportCounts,
  seededState,
  hasVerifiedSolve,
  hasContributedThisWeek,
  contributing,
  refreshing,
  outcomeSummary,
  contributionError,
  pendingRetryEdgeId,
  onRefresh,
  onContribute,
}: CommunityColonyProps) => {
  if (!colony || !universe) {
    return (
      <Card id="community-colony">
        <h3 className="text-base font-semibold text-[var(--color-text)]">
          Weekly Subreddit Colony
        </h3>
        <div className="mt-3">
          <EmptyState
            title="Colony data unavailable"
            description="Your daily puzzle still works independently. Reload colony status when connected."
            action={
              <Button variant="secondary" onClick={onRefresh} disabled={refreshing}>
                {refreshing ? 'Refreshing…' : 'Load Weekly Colony'}
              </Button>
            }
          />
        </div>
      </Card>
    );
  }

  const eligibleEdges = universe.candidateEdges.filter(
    (edge) => edge.eligibleForCommunity === true
  );
  const totalVotes = Object.values(supportCounts).reduce((a, b) => a + b, 0);

  return (
    <Card id="community-colony" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info" label={`Colony v${colony.version}`} />
            <StatusBadge
              tone={vulnerability === 0 ? 'success' : 'warning'}
              label={`Vulnerability ${formatVulnerabilityMetric(vulnerability)}`}
            />
            {seededState && (
              <StatusBadge tone="neutral" label={SEEDED_STATE_LABEL} />
            )}
          </div>
          <h3 className="mt-2 text-base font-semibold text-[var(--color-text)]">
            Weekly Subreddit Colony ({universe.weekId})
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            Shared colony network (budget {formatCount(colony.communityBudget)},{' '}
            {formatCount(totalVotes)} total community votes).
            Active reinforcements chosen deterministically:{' '}
            {colony.selectedEdgeIds.length === 0
              ? 'none selected yet'
              : colony.selectedEdgeIds.join(', ')}.
          </p>
        </div>

        <Button variant="ghost" onClick={onRefresh} disabled={refreshing}>
          <RefreshIcon size={14} />
          <span>{refreshing ? 'Syncing…' : 'Refresh'}</span>
        </Button>
      </div>

      {outcomeSummary && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--color-primary)] bg-[var(--color-surface-raised)] p-3"
        >
          <p className="text-sm font-semibold text-[var(--color-primary)]">
            {outcomeSummary.headline}
          </p>
          <p className="mt-1 text-xs text-[var(--color-text)]">
            {outcomeSummary.detail}
          </p>
        </div>
      )}

      <NetworkBoard
        nodes={universe.nodes}
        seedEdges={universe.seedEdges}
        candidateEdges={universe.candidateEdges}
        selectedEdgeIds={colony.selectedEdgeIds}
        reinforcementEdgeIds={colony.selectedEdgeIds}
        supportCounts={supportCounts}
        networkVerified={vulnerability === 0}
        readOnly={true}
        title={`Weekly Colony Network (${universe.weekId})`}
        description={`Read-only shared subreddit colony graph at version ${colony.version} with ${colony.selectedEdgeIds.length} active community reinforcements and vulnerability ${vulnerability ?? 0}.`}
      />

      <ContributionForm
        eligibleEdges={eligibleEdges}
        nodes={universe.nodes}
        supportCounts={supportCounts}
        hasVerifiedSolve={hasVerifiedSolve}
        hasContributedThisWeek={hasContributedThisWeek}
        contributing={contributing}
        contributionError={contributionError}
        pendingRetryEdgeId={pendingRetryEdgeId}
        onSubmitContribution={onContribute}
      />
    </Card>
  );
};
