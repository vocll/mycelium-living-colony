import type { StressTestResponse, WeeklyColony } from '../../shared/types';
import { SEEDED_STATE_LABEL } from '../../shared/graph-utils';
import { Card, StatusBadge } from './ui/Primitives';
import { formatCount } from './ui/formatters';

type ModeratorStatusProps = {
  weekId: string | null;
  colony: WeeklyColony | null;
  seededState: boolean;
  supportCounts: Record<string, number>;
  stressReport: StressTestResponse | null;
};

/**
 * Read-only moderator & installation status overview (EN-06).
 * Reports subreddit-isolated namespace health and report synchronization
 * without inventing privileged override mutations or leaking user IDs.
 */
export const ModeratorStatus = ({
  weekId,
  colony,
  seededState,
  supportCounts,
  stressReport,
}: ModeratorStatusProps) => {
  const totalVotes = Object.values(supportCounts).reduce(
    (sum, count) => sum + count,
    0
  );
  const synced =
    colony !== null &&
    stressReport !== null &&
    colony.version === stressReport.colonyVersion;

  return (
    <Card id="moderator-status" className="bg-[var(--color-surface)]">
      <details>
        <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[var(--color-text)] list-none">
          <span>Colony Diagnostics (Read-Only)</span>
          <StatusBadge
            tone={synced ? 'success' : 'neutral'}
            label={synced ? 'Report Synced' : 'Namespace Ready'}
          />
        </summary>

        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs m-0 sm:grid-cols-3">
          <div className="mycelium-panel-raised p-2.5">
            <dt className="text-[11px] uppercase text-[var(--color-text-muted)]">
              Storage Scope
            </dt>
            <dd className="mt-0.5 font-mono text-[var(--color-text)]">
              mycelium:v2 ({weekId ?? '—'})
            </dd>
          </div>
          <div className="mycelium-panel-raised p-2.5">
            <dt className="text-[11px] uppercase text-[var(--color-text-muted)]">
              Colony Origin
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--color-text)]">
              {seededState ? SEEDED_STATE_LABEL : 'Live subreddit state'}
            </dd>
          </div>
          <div className="mycelium-panel-raised p-2.5">
            <dt className="text-[11px] uppercase text-[var(--color-text-muted)]">
              Votes / Retention
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--color-text)]">
              {formatCount(totalVotes)} votes · 14d/30d TTL
            </dd>
          </div>
        </dl>

        <p className="mt-2.5 text-xs text-[var(--color-text-muted)]">
          Strict read-only summary: all scores and colony graph selections are computed deterministically server-side with no moderator manual overrides and no raw Reddit user IDs exposed.
        </p>
      </details>
    </Card>
  );
};
