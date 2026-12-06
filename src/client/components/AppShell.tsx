import type { ReactNode, RefObject } from 'react';
import { requestExpandedMode } from '@devvit/web/client';
import { useColorScheme } from '../hooks/useColorScheme';
import { BookOpenIcon, MoonIcon, MyceliumLogoIcon, SunIcon } from './ui/Icons';
import { Button, StatusBadge } from './ui/Primitives';

export type AppViewMode = 'inline' | 'expanded';

type AppShellProps = {
  view: AppViewMode;
  showGuideToggle?: boolean;
  guideOpen?: boolean;
  onToggleGuide?: () => void;
  guideTriggerRef?: RefObject<HTMLButtonElement | null>;
  guideSlot?: ReactNode;
  statusAnnouncement: string;
  children: ReactNode;
};

/**
 * Semantic layout shell providing single <header>, optional <nav>, single <main>,
 * skip-to-content link, and centralized polite live region announcements.
 */
export const AppShell = ({
  view,
  showGuideToggle = false,
  guideOpen = false,
  onToggleGuide,
  guideTriggerRef,
  guideSlot,
  statusAnnouncement,
  children,
}: AppShellProps) => {
  const { colorScheme, toggleTheme } = useColorScheme();
  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] p-3 sm:p-6">
      {view === 'expanded' && (
        <a href="#main-content" className="skip-link visually-hidden">
          Skip to daily puzzle
        </a>
      )}

      <div className="mycelium-container flex flex-col gap-4">
        <div className="mycelium-tutorial-anchor relative" data-view={view}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
            <div className="flex items-center gap-3">
              <MyceliumLogoIcon size={30} className="text-[var(--color-primary)] shrink-0" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-primary)]">
                  MYCELIUM — The Living Colony
                </p>
                <h1 className="font-bold tracking-tight text-[var(--color-text)]">
                  Build a network that survives the cut.
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tone="info"
                label={view === 'inline' ? 'Inline Feed View' : 'Expanded Colony'}
              />
              <Button
                variant="ghost"
                aria-label={
                  colorScheme === 'dark'
                    ? 'Switch to light theme'
                    : 'Switch to dark theme'
                }
                onClick={toggleTheme}
              >
                {colorScheme === 'dark' ? (
                  <SunIcon size={15} />
                ) : (
                  <MoonIcon size={15} />
                )}
                <span>{colorScheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </Button>
              {showGuideToggle && onToggleGuide && (
                <Button
                  ref={guideTriggerRef}
                  variant="ghost"
                  aria-expanded={guideOpen}
                  onClick={onToggleGuide}
                >
                  <span className="mycelium-live-dot" aria-hidden="true" />
                  <span>How it works</span>
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={(event) => {
                  void requestExpandedMode(event.nativeEvent, 'guide');
                }}
              >
                <BookOpenIcon size={15} />
                <span>Full Guide</span>
              </Button>
              {view === 'inline' && (
                <Button
                  variant="primary"
                  onClick={(event) => {
                    void requestExpandedMode(event.nativeEvent, 'game');
                  }}
                >
                  Open Full Colony
                </Button>
              )}
            </div>
          </header>
          {guideSlot}
        </div>

        {view === 'expanded' && (
          <nav
            aria-label="Colony workspace"
            className="flex flex-wrap items-center gap-2"
          >
            <a href="#daily-puzzle" className="mycelium-nav-link">
              Daily Puzzle
            </a>
            <a href="#community-colony" className="mycelium-nav-link">
              Weekly Colony
            </a>
            <a href="#leaderboard" className="mycelium-nav-link">
              Leaderboard
            </a>
            <a href="#stress-report" className="mycelium-nav-link">
              Stress Report
            </a>
          </nav>
        )}

        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          {children}
        </main>

        <footer className="border-t border-[var(--color-border-subtle)] pt-3 text-xs text-[var(--color-text-muted)] flex flex-wrap items-center justify-between gap-2">
          <span>
            Subreddit-local deterministic resilience graph · Keyboard shortcuts: U Undo, R Reset, T Test, H Guide
          </span>
          <span>Zero runtime AI · Zero external trackers</span>
        </footer>

        <p role="status" aria-live="polite" className="visually-hidden">
          {statusAnnouncement}
        </p>
      </div>
    </div>
  );
};
