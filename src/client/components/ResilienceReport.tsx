import { useState } from 'react';
import {
  SIMULATION_DISCLOSURE,
  summarizeStressReport,
} from '../../shared/graph-utils';
import type {
  StressTestResponse,
  WeeklyColony,
  WeeklyUniverse,
} from '../../shared/types';
import { RefreshIcon } from './ui/Icons';
import { Button, Card, EmptyState, StatusBadge } from './ui/Primitives';
import { formatVulnerabilityMetric } from './ui/formatters';

type ResilienceReportProps = {
  report: StressTestResponse | null;
  colony: WeeklyColony | null;
  universe: WeeklyUniverse | null;
  refreshing?: boolean;
  onRefresh: () => void;
};

export const ResilienceReport = ({
  report,
  colony,
  universe,
  refreshing = false,
  onRefresh,
}: ResilienceReportProps) => {
  const [inspectedEdgeId, setInspectedEdgeId] = useState<string | null>(null);

  if (!report) {
    return (
      <Card id="stress-report">
        <h3 className="text-base font-semibold text-[var(--color-text)]">
          Weekly Colony Stress Report
        </h3>
        <div className="mt-3">
          <EmptyState
            title="Stress-test report not loaded"
            description="Run or load the weekly cut-failure summary for the active colony version."
            action={
              <Button variant="secondary" onClick={onRefresh} disabled={refreshing}>
                {refreshing ? 'Generating…' : 'Load Stress Report'}
              </Button>
            }
          />
        </div>
      </Card>
    );
  }

  const isStale = colony !== null && report.colonyVersion !== colony.version;
  const computedSummary = universe ? summarizeStressReport(universe, report) : null;
  const summaryText = computedSummary
    ? computedSummary.summaryText
    : `${report.tests.length} single-edge failure(s) recorded in colony version ${report.colonyVersion} (V = ${report.vulnerability}).`;
  const inspectedFailure =
    report.tests.find((item) => item.removedEdgeId === inspectedEdgeId) ??
    report.tests[0] ??
    null;

  return (
    <Card id="stress-report" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={report.vulnerability === 0 ? 'success' : 'warning'}
              label={formatVulnerabilityMetric(report.vulnerability)}
            />
            <StatusBadge
              tone={isStale ? 'warning' : 'info'}
              label={
                isStale
                  ? `Stale v${report.colonyVersion} (Live v${colony.version})`
                  : `Report v${report.colonyVersion}`
              }
            />
          </div>
          <h3 className="mt-2 text-base font-semibold text-[var(--color-text)]">
            Weekly Stress-Test Report
          </h3>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            {summaryText}
          </p>
        </div>

        <Button
          variant={isStale ? 'primary' : 'ghost'}
          disabled={refreshing}
          onClick={onRefresh}
        >
          <RefreshIcon size={14} />
          <span>
            {refreshing
              ? 'Refreshing…'
              : isStale
                ? 'Sync Latest Version'
                : 'Refresh'}
          </span>
        </Button>
      </div>

      {report.tests.length === 0 ? (
        <EmptyState
          title="Zero single-edge cut vulnerabilities"
          description="Every critical target stayed reachable across all single-edge failures in this colony version."
        />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <caption className="visually-hidden">
                Single-edge failure scenarios for weekly colony version {report.colonyVersion}
              </caption>
              <thead>
                <tr className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-muted)]">
                  <th scope="col" className="py-2 pl-2.5 pr-3 font-medium">
                    Removed Edge
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Disconnected Targets
                  </th>
                  <th scope="col" className="py-2 pl-2 pr-2.5 font-medium">
                    Inspect
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.tests.map((failure) => {
                  const isActive =
                    inspectedFailure?.removedEdgeId === failure.removedEdgeId;
                  return (
                    <tr
                      key={failure.removedEdgeId}
                      className={`border-b border-[var(--color-border)] ${
                        isActive ? 'bg-[var(--color-surface-raised)]' : ''
                      }`}
                    >
                      <td className="py-2 pl-2.5 pr-3 font-mono text-[var(--color-error)]">
                        {failure.removedEdgeId}
                      </td>
                      <td className="py-2 pr-3 text-[var(--color-text)]">
                        {failure.disconnectedTargets.join(', ')}
                      </td>
                      <td className="py-2 pl-2 pr-2.5">
                        <Button
                          variant="ghost"
                          aria-pressed={isActive}
                          onClick={() => setInspectedEdgeId(failure.removedEdgeId)}
                        >
                          {isActive ? 'Inspecting' : 'Inspect'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {inspectedFailure && (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-error)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text)]">
              <strong>Cut Scenario:</strong> Removing{' '}
              <code className="font-mono text-[var(--color-error)]">
                {inspectedFailure.removedEdgeId}
              </code>{' '}
              disconnects {inspectedFailure.disconnectedTargets.length}{' '}
              {inspectedFailure.disconnectedTargets.length === 1
                ? 'target'
                : 'targets'}
              : {inspectedFailure.disconnectedTargets.join(', ')}. Supporting a
              backup link touching those targets lowers colony vulnerability V(G).
            </div>
          )}

          {computedSummary && (
            <p className="text-xs text-[var(--color-text-muted)]">
              Protected targets: {computedSummary.survivingTargets.length} (
              {computedSummary.survivingTargets.join(', ') || 'none'}) ·
              Vulnerable: {computedSummary.vulnerableTargets.length} (
              {computedSummary.vulnerableTargets.join(', ') || 'none'})
            </p>
          )}
        </div>
      )}

      <p className="text-[11px] text-[var(--color-text-muted)]">
        {SIMULATION_DISCLOSURE}
      </p>
    </Card>
  );
};
