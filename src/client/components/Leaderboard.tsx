import type { LeaderboardEntry } from '../../shared/api';
import { Card, EmptyState, StatusBadge } from './ui/Primitives';

type LeaderboardProps = {
  entries: LeaderboardEntry[];
  bestCost: number | null;
  currentUserRank: number | null;
};

export const Leaderboard = ({
  entries,
  bestCost,
  currentUserRank,
}: LeaderboardProps) => {
  return (
    <Card id="leaderboard" className="bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[var(--color-text)]">
          Daily Leaderboard
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {bestCost !== null && (
            <StatusBadge tone="info" label={`Best Cost: ${bestCost}`} />
          )}
          {currentUserRank !== null && (
            <StatusBadge tone="success" label={`Your Rank: #${currentUserRank}`} />
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title="No verified solves recorded yet today"
            description="Submit a verified resilient network to claim the top rank on this board."
          />
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="visually-hidden">
              Today’s verified daily puzzle leaderboard ranked by lowest cost, fewest links, and earliest submission
            </caption>
            <thead>
              <tr className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-muted)]">
                <th scope="col" className="py-2 pl-2.5 pr-3 font-medium">
                  Rank
                </th>
                <th scope="col" className="py-2 pr-3 font-medium">
                  Builder
                </th>
                <th scope="col" className="py-2 pr-3 font-medium">
                  Cost
                </th>
                <th scope="col" className="py-2 pr-2.5 font-medium">
                  Links
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr
                  key={`${entry.rank}-${entry.playerLabel}-${entry.submittedAt}`}
                  className={`border-b border-[var(--color-border)] ${
                    entry.isCurrentUser
                      ? 'bg-[var(--color-surface-raised)] font-semibold text-[var(--color-primary)]'
                      : 'text-[var(--color-text)]'
                  }`}
                >
                  <td className="py-2 pl-2.5 pr-3">#{entry.rank}</td>
                  <td className="py-2 pr-3">{entry.playerLabel}</td>
                  <td className="py-2 pr-3">{entry.totalCost}</td>
                  <td className="py-2 pr-2.5">{entry.edgeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};
