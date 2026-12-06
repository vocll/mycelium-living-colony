import { useCallback, useEffect, useRef, useState } from 'react';
import { requestExpandedMode } from '@devvit/web/client';
import { AppShell, type AppViewMode } from '../components/AppShell';
import { CommunityColony } from '../components/CommunityColony';
import { ConstructionBudget } from '../components/ConstructionBudget';
import { DailyHeader } from '../components/DailyHeader';
import { ErrorState } from '../components/ErrorState';
import { FailureSimulation } from '../components/FailureSimulation';
import { Leaderboard } from '../components/Leaderboard';
import { LoadingState } from '../components/LoadingState';
import { ModeratorStatus } from '../components/ModeratorStatus';
import { NetworkBoard } from '../components/NetworkBoard';
import { ResilienceReport } from '../components/ResilienceReport';
import { ResultPanel } from '../components/ResultPanel';
import { TutorialOverlay } from '../components/TutorialOverlay';
import { Button, Card, StatusBadge } from '../components/ui/Primitives';
import { formatVulnerabilityMetric } from '../components/ui/formatters';
import { GameProvider } from '../hooks/GameProvider';
import { ToastProvider } from '../hooks/ToastProvider';
import { useChallenge } from '../hooks/useChallenge';
import { useColony } from '../hooks/useColony';
import { useGameStore } from '../hooks/useGameStore';
import { useNetworkBuilder } from '../hooks/useNetworkBuilder';
import { useSubmission } from '../hooks/useSubmission';
import { useValidation } from '../hooks/useValidation';
import { createJourneyTracker } from '../services/journeys';

export type { AppViewMode } from '../components/AppShell';

type WorkspaceProps = {
  view: AppViewMode;
};

const MyceliumWorkspace = ({ view }: WorkspaceProps) => {
  const isExpanded = view === 'expanded';
  const { store } = useGameStore();
  const {
    loadStatus,
    challenge,
    selectedEdgeIds,
    validationResult,
    savedResult,
    savedRank,
    leaderboard,
    leaderboardBestCost,
    currentUserRank,
    colony,
    weeklyUniverse,
    colonyVulnerability,
    supportCounts,
    colonySeededState,
    hasContributedThisWeek,
    stressReport,
    errorMessage,
    statusAnnouncement,
  } = store.present;

  const { reloadChallenge } = useChallenge(isExpanded);
  const builder = useNetworkBuilder();
  const validation = useValidation();
  const submission = useSubmission();
  const colonyActions = useColony();
  const [tutorialVisible, setTutorialVisible] = useState(false);
  const guideTriggerRef = useRef<HTMLButtonElement | null>(null);
  const journeyTrackerRef = useRef(createJourneyTracker());

  const closeTutorial = useCallback(() => {
    setTutorialVisible(false);
    window.setTimeout(() => guideTriggerRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    const tracker = journeyTrackerRef.current;
    if (loadStatus === 'ready' && tutorialVisible) {
      tracker.trackOnce('tutorial_start');
    }
    if (selectedEdgeIds.length > 0) {
      tracker.trackOnce('first_move');
    }
    if (validationResult?.valid === true) {
      tracker.trackOnce('valid_solve');
    }
    if (colonyActions.lastContribution?.accepted === true) {
      tracker.trackOnce('contribution');
    }
    if (isExpanded && stressReport !== null) {
      tracker.trackOnce('stress_report_view');
    }
  }, [
    colonyActions.lastContribution,
    isExpanded,
    loadStatus,
    selectedEdgeIds.length,
    stressReport,
    tutorialVisible,
    validationResult,
  ]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!challenge) {
      document.title =
        view === 'inline'
          ? 'MYCELIUM — The Living Colony'
          : 'MYCELIUM — Daily Colony Puzzle';
      return;
    }
    document.title = savedResult
      ? `MYCELIUM — Verified Cost ${savedResult.totalCost} (${challenge.date})`
      : `MYCELIUM — ${challenge.date} Colony Puzzle`;
  }, [challenge, savedResult, view]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'u' && builder.canUndo && !submission.submitting) {
        event.preventDefault();
        builder.undo();
      } else if (key === 'r' && builder.canReset && !submission.submitting) {
        event.preventDefault();
        builder.reset();
      } else if (key === 't' && challenge && !validation.testing && !submission.submitting) {
        event.preventDefault();
        void validation.runValidation();
      } else if (key === 'h') {
        event.preventDefault();
        if (tutorialVisible) {
          closeTutorial();
        } else {
          setTutorialVisible(true);
        }
      } else if (event.key === 'Escape' && tutorialVisible) {
        closeTutorial();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    builder,
    challenge,
    closeTutorial,
    submission.submitting,
    tutorialVisible,
    validation,
  ]);

  if (loadStatus === 'idle' || loadStatus === 'loading') {
    return (
      <AppShell view={view} statusAnnouncement={statusAnnouncement}>
        <LoadingState compact={!isExpanded} />
      </AppShell>
    );
  }

  if (loadStatus === 'error' || !challenge) {
    return (
      <AppShell view={view} statusAnnouncement={statusAnnouncement}>
        <ErrorState
          title="Unable to load today’s puzzle"
          message={
            errorMessage ??
            'The MYCELIUM challenge could not be retrieved right now.'
          }
          onRetry={() => {
            void reloadChallenge();
          }}
          retryLabel="Reload Challenge"
        />
      </AppShell>
    );
  }

  const failedEdgeId =
    validationResult && !validationResult.valid
      ? (validationResult.failedEdgeId ?? null)
      : null;
  const disconnectedTargetId =
    validationResult && !validationResult.valid
      ? (validationResult.disconnectedTarget ?? null)
      : null;

  return (
    <AppShell
      view={view}
      showGuideToggle={true}
      guideOpen={tutorialVisible}
      guideTriggerRef={guideTriggerRef}
      onToggleGuide={() => {
        if (tutorialVisible) {
          closeTutorial();
        } else {
          setTutorialVisible(true);
        }
      }}
      guideSlot={
        <TutorialOverlay
          visible={tutorialVisible}
          onDismiss={closeTutorial}
        />
      }
      statusAnnouncement={statusAnnouncement}
    >
      <div className="flex flex-col gap-4">

        {errorMessage && (
          <ErrorState
            title="Action Notice"
            message={errorMessage}
            onRetry={() => {
              void validation.runValidation();
            }}
            retryLabel="Re-test Network"
          />
        )}

        <div className="mycelium-shell-grid" data-view={view}>
          <div id="daily-puzzle" className="flex flex-col gap-4">
            <DailyHeader
              challenge={challenge}
              savedResult={savedResult}
              savedRank={savedRank}
              compact={!isExpanded}
            />

            <ConstructionBudget
              usedBudget={builder.usedBudget}
              individualBudget={challenge.individualBudget}
              parCost={challenge.parCost}
              remainingBudget={builder.remainingBudget}
              selectedCount={selectedEdgeIds.length}
              canUndo={builder.canUndo}
              canReset={builder.canReset}
              disabled={submission.submitting || validation.testing}
              onUndo={builder.undo}
              onReset={builder.reset}
            />

            <NetworkBoard
              nodes={challenge.nodes}
              seedEdges={challenge.seedEdges}
              candidateEdges={challenge.candidateEdges}
              selectedEdgeIds={selectedEdgeIds}
              failedEdgeId={failedEdgeId}
              disconnectedTargetId={disconnectedTargetId}
              animateFailure={failedEdgeId !== null}
              networkVerified={validationResult?.valid === true}
              disabled={submission.submitting}
              title={`Daily Challenge Graph (${challenge.date})`}
              onToggleEdge={builder.tryToggleEdge}
              onAnnounce={builder.announce}
            />

            <FailureSimulation
              challenge={challenge}
              validationResult={validationResult}
              testing={validation.testing}
              delayedLoading={validation.delayedLoading}
              disabled={submission.submitting}
              onTestNetwork={() => {
                void validation.runValidation();
              }}
            />

            <ResultPanel
              challenge={challenge}
              validationResult={validationResult}
              savedResult={savedResult}
              savedRank={savedRank}
              bestCost={leaderboardBestCost}
              submitting={submission.submitting}
              authNotice={submission.authNotice}
              lastSavedMessage={submission.lastSavedMessage}
              onSubmitSolution={() => {
                void submission.submitCurrentSolution();
              }}
            />

            {!isExpanded && colony && (
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={colonyVulnerability === 0 ? 'success' : 'info'}
                        label={`Weekly Colony ${formatVulnerabilityMetric(colonyVulnerability)}`}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      Expand to inspect the subreddit colony graph, vote a weekly link, and view the stress report.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={(event) => {
                      void requestExpandedMode(event.nativeEvent, 'game');
                    }}
                  >
                    Expand Colony & Leaderboard
                  </Button>
                </div>
              </Card>
            )}
          </div>

          {isExpanded && (
            <div className="flex flex-col gap-4">
              <CommunityColony
                colony={colony}
                universe={weeklyUniverse}
                vulnerability={colonyVulnerability}
                supportCounts={supportCounts}
                seededState={colonySeededState}
                hasVerifiedSolve={savedResult !== null}
                hasContributedThisWeek={hasContributedThisWeek}
                contributing={colonyActions.contributing}
                refreshing={colonyActions.refreshing}
                outcomeSummary={colonyActions.outcomeSummary}
                contributionError={colonyActions.contributionError}
                pendingRetryEdgeId={colonyActions.pendingRetryEdgeId}
                onRefresh={() => {
                  void colonyActions.refreshColonyAndReport();
                }}
                onContribute={(edgeId) => {
                  void colonyActions.submitContribution(edgeId);
                }}
              />

              <Leaderboard
                entries={leaderboard}
                bestCost={leaderboardBestCost}
                currentUserRank={currentUserRank}
              />

              <ResilienceReport
                report={stressReport}
                colony={colony}
                universe={weeklyUniverse}
                refreshing={colonyActions.refreshing}
                onRefresh={() => {
                  void colonyActions.refreshColonyAndReport();
                }}
              />

              <ModeratorStatus
                weekId={colony?.weekId ?? challenge.weekId}
                colony={colony}
                seededState={colonySeededState}
                supportCounts={supportCounts}
                stressReport={stressReport}
              />
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};

type AppProps = {
  view: AppViewMode;
};

/**
 * MYCELIUM application root rendered in inline (feed) and expanded (full game)
 * Devvit webview entrypoints.
 */
export const App = ({ view }: AppProps) => {
  return (
    <ToastProvider>
      <GameProvider>
        <MyceliumWorkspace view={view} />
      </GameProvider>
    </ToastProvider>
  );
};
