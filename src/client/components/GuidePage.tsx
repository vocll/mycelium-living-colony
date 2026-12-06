import {
  exitExpandedMode,
  navigateTo,
  requestExpandedMode,
  showToast,
} from '@devvit/web/client';
import type { MouseEvent } from 'react';
import { SIMULATION_DISCLOSURE } from '../../shared/graph-utils';
import { useColorScheme } from '../hooks/useColorScheme';
import {
  BookOpenIcon,
  ExternalLinkIcon,
  MoonIcon,
  MyceliumLogoIcon,
  ShieldCheckIcon,
  SunIcon,
} from './ui/Icons';
import { Button, Card, StatusBadge } from './ui/Primitives';

const GITHUB_REPO_URL = 'https://github.com/vocll/mycelium-living-colony';
const GITHUB_PLAYER_DOC_URL = `${GITHUB_REPO_URL}/blob/main/docs/HOW_TO_PLAY.md`;
const GITHUB_DEV_DOC_URL = `${GITHUB_REPO_URL}/blob/main/docs/DEVELOPER_GUIDE.md`;

type GuideNavLink = {
  href: string;
  label: string;
};

const GUIDE_SECTIONS: readonly GuideNavLink[] = [
  { href: '#overview', label: 'Overview' },
  { href: '#board-legend', label: 'Board Legend' },
  { href: '#controls', label: 'Drag & Controls' },
  { href: '#cut-rules', label: 'Cut Rules & Par' },
  { href: '#leaderboard', label: 'Leaderboard' },
  { href: '#weekly-colony', label: 'Weekly Colony' },
  { href: '#stress-report', label: 'Stress Report' },
  { href: '#shortcuts-faq', label: 'Shortcuts & FAQ' },
  { href: '#developers', label: 'For Developers' },
];

type LegendRow = {
  visual: string;
  element: string;
  meaning: string;
};

const BOARD_LEGEND_ROWS: readonly LegendRow[] = [
  {
    visual: 'Hexagon (S)',
    element: 'Source Hub',
    meaning: 'Origin of every signal path (Colony Hub, Spore Core, or Heartwood).',
  },
  {
    visual: 'Circle (A, B, C)',
    element: 'Relay Node',
    meaning: 'Intermediate junction routing paths between Hub and Targets.',
  },
  {
    visual: 'Diamond (T1–T5)',
    element: 'Critical Target',
    meaning: 'Essential colony site (Clinic, Library, Workshop, Garden, Shelter). All 5 must survive.',
  },
  {
    visual: 'Dashed Diamond (!)',
    element: 'Disconnected Target',
    meaning: 'Highlighted after a failed cut test to show exactly which target lost reachability.',
  },
  {
    visual: 'Solid Base Line',
    element: 'Mandatory Seed Link',
    meaning: 'Pre-built cost 0 seed connection. Included in every single-edge cut test.',
  },
  {
    visual: 'Dashed Line (1 / 2)',
    element: 'Available Candidate Link',
    meaning: 'Optional link you can add or remove for 1 or 2 construction budget.',
  },
  {
    visual: 'Highlighted Line (1 · Nv)',
    element: 'Active Weekly Reinforcement',
    meaning: 'Selected link on the Weekly Subreddit Colony showing community vote count (Nv).',
  },
];

type ShortcutRow = {
  keyName: string;
  action: string;
  where: string;
};

const SHORTCUT_ROWS: readonly ShortcutRow[] = [
  { keyName: 'U', action: 'Undo last link change', where: 'Daily Challenge board' },
  { keyName: 'R', action: 'Reset all selected links', where: 'Daily Challenge board' },
  { keyName: 'T', action: 'Run Test the Network', where: 'Daily Challenge board' },
  { keyName: 'H', action: 'Toggle How it works video', where: 'Inline & Expanded views' },
  { keyName: 'Space', action: 'Play or pause tutorial loop', where: 'How it works player' },
  { keyName: 'Left / Right', action: 'Jump backward or forward one step', where: 'How it works player' },
  { keyName: 'Esc', action: 'Close How it works modal', where: 'Inline & Expanded views' },
];

/**
 * Full-screen Devvit Guide & Reference page (`guide.html`) explaining every
 * MYCELIUM mechanic cleanly inside Reddit with native Back to Game and GitHub navigation.
 */
export const GuidePage = () => {
  const { colorScheme, toggleTheme } = useColorScheme();

  const handleBackToGame = (event: MouseEvent<HTMLButtonElement>) => {
    try {
      void requestExpandedMode(event.nativeEvent, 'game');
    } catch {
      showToast('Open from the Reddit post to switch directly to the game.');
    }
  };

  const handleExitToFeed = (event: MouseEvent<HTMLButtonElement>) => {
    try {
      void exitExpandedMode(event.nativeEvent);
    } catch {
      showToast('Already viewing outside an expanded Reddit overlay.');
    }
  };

  const handleOpenExternalDoc = (url: string) => {
    try {
      navigateTo(url);
    } catch {
      showToast('Open this link inside Reddit to launch documentation.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] p-3 sm:p-6">
      <a href="#guide-main" className="skip-link visually-hidden">
        Skip to game guide
      </a>

      <div className="mycelium-container flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
          <div className="flex items-center gap-3">
            <MyceliumLogoIcon size={30} className="text-[var(--color-primary)] shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-primary)]">
                MYCELIUM — FIELD MANUAL
              </p>
              <h1 className="font-bold tracking-tight text-[var(--color-text)]">
                Complete Game Guide &amp; Reference
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info" label="Reference v1" />
            <Button
              variant="ghost"
              aria-label={
                colorScheme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              onClick={toggleTheme}
            >
              {colorScheme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
              <span>{colorScheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </Button>
            <Button
              variant="ghost"
              onClick={handleExitToFeed}
            >
              Exit to Feed
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleOpenExternalDoc(GITHUB_PLAYER_DOC_URL)}
            >
              <ExternalLinkIcon size={14} />
              <span>GitHub Docs</span>
            </Button>
            <Button
              variant="primary"
              onClick={handleBackToGame}
            >
              <BookOpenIcon size={15} />
              <span>Back to Game</span>
            </Button>
          </div>
        </header>

        <nav aria-label="Guide sections" className="flex flex-wrap items-center gap-2">
          {GUIDE_SECTIONS.map((item) => (
            <a key={item.href} href={item.href} className="mycelium-nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <main id="guide-main" tabIndex={-1} className="flex flex-col gap-4 focus:outline-none">
          <Card id="overview" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="success" label="Zero Runtime AI" />
              <StatusBadge tone="info" label="Two Connected Modes" />
            </div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              What Is MYCELIUM? (The Core Idea in 30 Seconds)
            </h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              MYCELIUM is a daily network-resilience puzzle paired with a weekly cooperative
              subreddit colony. Connecting every target once is not enough: your network must
              stay 100% connected from the Hub (<strong>S</strong>) to all five Critical Targets
              (<strong>T1–T5</strong>) even if <strong>any single active connection breaks</strong>.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="mycelium-panel-raised p-3">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  1. Daily Network Challenge (Solo &amp; Ranked)
                </h3>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Wire a single-cut-safe network within <strong>Max Budget</strong>, aim for{' '}
                  <strong>Par Cost</strong>, and save your solve to rank on today&apos;s subreddit
                  leaderboard (unlocking 1 weekly community vote).
                </p>
              </div>
              <div className="mycelium-panel-raised p-3">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  2. Weekly Subreddit Colony (Cooperative)
                </h3>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Spend your weekly vote on one shared reinforcement link. A deterministic server
                  optimizer picks the best affordable upgrade to drop{' '}
                  <strong>Vulnerability V(G)</strong> for your entire subreddit.
                </p>
              </div>
            </div>
          </Card>

          <Card id="board-legend" className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Reading the Network Board
            </h2>
            <svg
              viewBox="0 0 640 120"
              role="img"
              aria-label="Visual legend showing Source Hub hexagon S, Relay circle A, Safe target diamond T1, Disconnected dashed red diamond !, and single-edge cut break indicator X."
              className="w-full h-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg)]"
            >
              <g transform="translate(80, 52)">
                <polygon
                  points="0,-16 14,-8 14,8 0,16 -14,8 -14,-8"
                  fill="var(--color-surface-raised)"
                  stroke="var(--node-source)"
                  strokeWidth="2.5"
                />
                <text x="0" y="4" textAnchor="middle" fill="var(--node-source)" fontSize="11" fontWeight="700">S</text>
                <text x="0" y="34" textAnchor="middle" fill="var(--color-text)" fontSize="11" fontWeight="600">Hub (Origin)</text>
              </g>

              <g transform="translate(215, 52)">
                <circle
                  r="15"
                  fill="var(--color-surface-raised)"
                  stroke="var(--node-relay)"
                  strokeWidth="2.4"
                />
                <text x="0" y="4" textAnchor="middle" fill="var(--node-relay)" fontSize="11" fontWeight="700">A</text>
                <text x="0" y="34" textAnchor="middle" fill="var(--color-text)" fontSize="11" fontWeight="600">Relay</text>
              </g>

              <g transform="translate(350, 52)">
                <polygon
                  points="0,-16 16,0 0,16 -16,0"
                  fill="var(--color-surface-raised)"
                  stroke="var(--node-target)"
                  strokeWidth="2.4"
                />
                <text x="0" y="4" textAnchor="middle" fill="var(--node-target)" fontSize="11" fontWeight="700">T1</text>
                <text x="0" y="34" textAnchor="middle" fill="var(--color-text)" fontSize="11" fontWeight="600">Protected Target</text>
              </g>

              <g transform="translate(515, 52)">
                <line x1="-58" y1="0" x2="-22" y2="0" stroke="var(--edge-failed)" strokeWidth="3" strokeDasharray="6 4" />
                <text x="-40" y="-10" textAnchor="middle" fill="var(--color-error)" fontSize="11" fontWeight="700">X Cut</text>
                <polygon
                  points="0,-16 16,0 0,16 -16,0"
                  fill="var(--color-surface-raised)"
                  stroke="var(--color-error)"
                  strokeWidth="2.5"
                  strokeDasharray="4 3"
                />
                <text x="0" y="4" textAnchor="middle" fill="var(--color-error)" fontSize="12" fontWeight="700">!</text>
                <text x="0" y="34" textAnchor="middle" fill="var(--color-error)" fontSize="11" fontWeight="600">Cut Off (!)</text>
              </g>
            </svg>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <caption className="visually-hidden">
                  Board shapes, link styles, and colony indicators
                </caption>
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-muted)]">
                    <th scope="col" className="py-2 pr-3 font-medium">Visual</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Element</th>
                    <th scope="col" className="py-2 font-medium">Role &amp; Behavior</th>
                  </tr>
                </thead>
                <tbody>
                  {BOARD_LEGEND_ROWS.map((row) => (
                    <tr key={row.element} className="border-b border-[var(--color-border-subtle)]">
                      <td className="py-2 pr-3 font-semibold text-[var(--color-text)]">
                        {row.visual}
                      </td>
                      <td className="py-2 pr-3 font-medium text-[var(--color-primary)]">
                        {row.element}
                      </td>
                      <td className="py-2 text-[var(--color-text-muted)]">{row.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card id="controls" className="flex flex-col gap-3">
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                3 Ways to Add or Remove Links
              </h2>
              <ol className="list-decimal pl-5 flex flex-col gap-2 text-xs sm:text-sm text-[var(--color-text-muted)]">
                <li>
                  <strong className="text-[var(--color-text)]">Drag Node-to-Node:</strong> Press on
                  a node, drag toward a neighbor until the magnetic snap ring locks on (within 44
                  board units) and previews <code>+1</code> / <code>+2</code> / <code>Remove</code>,
                  then release to toggle with a crisp flash ripple.
                </li>
                <li>
                  <strong className="text-[var(--color-text)]">Direct Link Click / Tap:</strong>{' '}
                  Click any dashed candidate edge or its cost badge directly to toggle it on or off.
                </li>
                <li>
                  <strong className="text-[var(--color-text)]">Two-Node Tap:</strong> Click a start
                  node (dashed focus halo appears), then click a valid partner node to toggle that
                  link. Click the same node again to cancel selection.
                </li>
              </ol>
            </Card>

            <Card id="cut-rules" className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheckIcon size={17} className="text-[var(--color-primary)] shrink-0" />
                <h2 className="text-base font-semibold text-[var(--color-text)]">
                  Single-Edge Cut Rule &amp; Winning Par Strategy
                </h2>
              </div>
              <ul className="list-disc pl-5 flex flex-col gap-2 text-xs sm:text-sm text-[var(--color-text-muted)]">
                <li>
                  Clicking <strong>Test the Network</strong> runs server-side BFS reachability after
                  removing <strong>every active link one at a time</strong> — including free{' '}
                  <code>Base</code> edges.
                </li>
                <li>
                  Every target needs <strong>at least two independent paths</strong> back to{' '}
                  <strong>S</strong>. If <code>S — A</code> and <code>S — B</code> have no free{' '}
                  <code>A — B</code> seed bridge, make sure loops cross between relays!
                </li>
                <li>
                  <strong className="text-[var(--color-primary)]">Par Cost Tip:</strong> Look for
                  cost-1 target-to-target bridges (e.g. <code>A — T1 (1) + T1 — T2 (1) + B — T2 (1)</code>{' '}
                  = cost 3) instead of wiring two expensive cost-2 direct relay backups.
                </li>
              </ul>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card id="leaderboard" className="flex flex-col gap-3">
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                Daily Leaderboard &amp; Tie-Breakers
              </h2>
              <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
                When <strong>Test the Network</strong> returns green{' '}
                <strong>Resilient Network Verified</strong>, click{' '}
                <strong>Submit Verified Solution</strong> to record your score in your subreddit&apos;s
                daily Redis leaderboard (guests keep their graph cleanly if signed out).
              </p>
              <ol className="list-decimal pl-5 flex flex-col gap-1.5 text-xs sm:text-sm text-[var(--color-text-muted)]">
                <li>
                  <strong className="text-[var(--color-text)]">1st — Lowest Total Cost</strong>{' '}
                  (hitting or beating Par earns the Par badge)
                </li>
                <li>
                  <strong className="text-[var(--color-text)]">2nd — Fewest Active Links</strong>{' '}
                  (mandatory seed links + your selected links)
                </li>
                <li>
                  <strong className="text-[var(--color-text)]">3rd — Earliest Submission Time</strong>{' '}
                  (re-submitting equal cost &amp; links preserves your earlier timestamp!)
                </li>
              </ol>
              <p className="text-xs text-[var(--color-text-muted)]">
                Public rows display only <code>You</code> and anonymized labels (<code>Builder #N</code>) —
                raw Reddit usernames are never published.
              </p>
            </Card>

            <Card id="weekly-colony" className="flex flex-col gap-3">
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                Weekly Subreddit Colony Explained
              </h2>
              <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
                Saving any verified daily puzzle unlocks <strong>1 weekly vote</strong> for your
                subreddit&apos;s shared colony graph during the current UTC week (Monday 00:00 UTC
                reset).
              </p>
              <ul className="list-disc pl-5 flex flex-col gap-1.5 text-xs sm:text-sm text-[var(--color-text-muted)]">
                <li>
                  <strong className="text-[var(--color-text)]">Shared Budget:</strong> The colony has
                  a fixed <code>communityBudget</code> (e.g., budget <code>9</code> when seed links
                  cost <code>8</code> leaves 1 active reinforcement slot).
                </li>
                <li>
                  <strong className="text-[var(--color-text)]">Deterministic Optimizer:</strong> Picks
                  the valid subset minimizing <strong>Vulnerability V(G)</strong> first, then
                  highest total votes, then lowest cost, then lexical edge ID.
                </li>
                <li>
                  <strong className="text-[var(--color-text)]">Honest Feedback:</strong> After voting,
                  MYCELIUM tells you whether your vote dropped <code>V(G)</code>, swapped active
                  links at equal <code>V(G)</code>, or recorded support (<code>+1</code> vote) under
                  fixed budget.
                </li>
              </ul>
            </Card>
          </div>

          <Card id="stress-report" className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Weekly Stress-Test Report &amp; Vulnerability V(G)
            </h2>
            <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
              <strong>Vulnerability V(G)</strong> counts how many{' '}
              <code>(single active link cut, disconnected critical target)</code> pairs remain in
              the active weekly colony. <strong>V = 0</strong> means zero single-edge weaknesses.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs text-[var(--color-text-muted)]">
              <div className="mycelium-panel-raised p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text)]">
                  Failure Table &amp; Inspect
                </h3>
                <p className="mt-1">
                  Lists every <code>Removed Edge</code> and which targets break, plus an{' '}
                  <strong>Inspect</strong> view showing surviving vs vulnerable sites.
                </p>
              </div>
              <div className="mycelium-panel-raised p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text)]">
                  Version Sync (Report vN)
                </h3>
                <p className="mt-1">
                  Matches the live colony version (e.g. <code>Colony v2</code> /{' '}
                  <code>Report v2</code>). Shows <strong>Sync Latest Version</strong> whenever
                  another Redditor&apos;s vote updates the colony.
                </p>
              </div>
              <div className="mycelium-panel-raised p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text)]">
                  Colony Diagnostics
                </h3>
                <p className="mt-1">
                  Read-only drawer displaying subreddit namespace isolation (<code>mycelium:v2</code>),
                  data retention windows (14d weekly / 30d daily), and sync state.
                </p>
              </div>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">{SIMULATION_DISCLOSURE}</p>
          </Card>

          <Card id="shortcuts-faq" className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Keyboard Shortcuts, Schedule &amp; Fair Play FAQ
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <caption className="visually-hidden">
                  Keyboard shortcuts across MYCELIUM board and tutorial player
                </caption>
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-muted)]">
                    <th scope="col" className="py-2 pr-3 font-medium">Key</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Action</th>
                    <th scope="col" className="py-2 font-medium">Scope</th>
                  </tr>
                </thead>
                <tbody>
                  {SHORTCUT_ROWS.map((shortcut) => (
                    <tr
                      key={shortcut.keyName}
                      className="border-b border-[var(--color-border-subtle)]"
                    >
                      <td className="py-2 pr-3 font-mono font-semibold text-[var(--color-primary)]">
                        {shortcut.keyName}
                      </td>
                      <td className="py-2 pr-3 text-[var(--color-text)]">{shortcut.action}</td>
                      <td className="py-2 text-[var(--color-text-muted)]">{shortcut.where}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">
              <strong>UTC Rollover:</strong> New daily challenges activate at <strong>00:00 UTC</strong>;
              weekly colonies reset each <strong>Monday 00:00 UTC</strong>. Past{' '}
              <code>2026-12-20 UTC</code>, daily and weekly boards rotate deterministically across
              the Week 2 (<code>2026-12-07</code>) and Week 3 (<code>2026-12-14</code>) curated packs.
            </p>
          </Card>

          <Card id="developers" className="flex flex-wrap items-center justify-between gap-3">
            <div className="max-w-2xl">
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                For Developers &amp; Technical Judges
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[var(--color-text-muted)]">
                Inspect the full Hono + React 19 + Devvit Redis architecture, deterministic BFS cut
                validator, bounded <code>&lt;= 4,096</code> subset optimizer, optimistic{' '}
                <code>WATCH/MULTI/EXEC</code> voting, and Redis key/TTL layout in{' '}
                <code>docs/DEVELOPER_GUIDE.md</code>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => handleOpenExternalDoc(GITHUB_DEV_DOC_URL)}
              >
                <ExternalLinkIcon size={14} />
                <span>Open DEVELOPER_GUIDE.md</span>
              </Button>
              <Button variant="primary" onClick={handleBackToGame}>
                Back to Game
              </Button>
            </div>
          </Card>
        </main>

        <footer className="border-t border-[var(--color-border-subtle)] pt-3 text-xs text-[var(--color-text-muted)] flex flex-wrap items-center justify-between gap-2">
          <span>MYCELIUM — Build a network that survives the cut.</span>
          <span>100% deterministic server simulation · Subreddit-local Redis</span>
        </footer>
      </div>
    </div>
  );
};
