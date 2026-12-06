# MYCELIUM — Developer & Architecture Guide

> **Tagline:** *Build a network that survives the cut.*  
> **Platform:** Reddit Devvit Web (`@devvit/web@0.15.6`, `@devvit/start@0.15.6`) Interactive Posts  
> **Related Docs:** [`HOW_TO_PLAY.md`](HOW_TO_PLAY.md) · [`TEAMMATE_GUIDE_AND_DEMO_SCRIPT.md`](TEAMMATE_GUIDE_AND_DEMO_SCRIPT.md) · [`EVIDENCE_LOG.md`](EVIDENCE_LOG.md) · [`README.md`](../README.md)

This technical reference is designed for engineers, contributors, and hackathon judges reviewing **MYCELIUM — The Living Colony**. Every algorithm, endpoint, Redis key, schema bound, and Devvit constraint documented here maps directly to the checked-in codebase.

---

## 1. System Architecture & Devvit Entrypoints

MYCELIUM runs as a **Devvit Web** full-stack app: a Vite-bundled React 19 client embedded in sandboxed Reddit Interactive Post webviews backed by a Hono serverless API running on Node.js v22+ with installation-isolated Devvit Redis.

```text
Reddit Client / Iframe (*.webview.devvit.net)
 ├── splash.html   ("default" inline entrypoint)   --> Daily challenge + animated 32s How it works
 ├── game.html     ("game" expanded entrypoint)     --> Daily board + Leaderboard + Weekly Colony + Stress Report
 └── guide.html    ("guide" expanded entrypoint)    --> Complete Field Guide (navigation via requestExpandedMode / navigateTo)
         │
         ▼  HTTPS JSON (/api/*)
Hono Backend (src/server/index.ts -> app.ts)
 ├── /api/health
 ├── /api/challenge/today         --> challenge-service.ts + community-optimizer.ts
 ├── /api/game/{validate,submit,result} --> graph-validator.ts + resilience-engine.ts + scoring-service.ts
 ├── /api/leaderboard             --> scoring-service.ts (tie-broken ZSET/hash read)
 └── /api/community/{colony,contribute,stress-test}
         │                          --> contribution-service.ts (UUID idempotency + WATCH/MULTI/EXEC)
         ▼                          --> stress-report-service.ts
Devvit Redis (Installation-Scoped Namespace: mycelium:v2:...)
```

### Multi-Entrypoint Configuration (`devvit.json`)
- **Inline Feed View (`default` -> `src/client/splash.html`):** Fast-loading inline challenge card; includes a collapsed **`How it works`** `32s` tutorial toggle and **`Full Guide`** / **`Open Full Colony`** buttons using `requestExpandedMode()`.
- **Expanded Colony View (`game` -> `src/client/game.html`):** Full two-column desktop workspace (`Daily Puzzle`, `Weekly Colony`, `Daily Leaderboard`, `Weekly Stress-Test Report`, `Colony Diagnostics`).
- **In-Game Field Manual (`guide` -> `src/client/guide.html`):** Semantic documentation page inside Reddit (single `<h1>`, `<nav>` section pills, Light/Dark theme, `Back to Game` via `requestExpandedMode(event, 'game')`, `Exit to Feed` via `exitExpandedMode`, and external GitHub links via `navigateTo` from `@devvit/web/client`).

> **Why `guide.html` + `navigateTo` instead of `<a target="_blank">` or `window.open`?**  
> Devvit webviews execute inside sandboxed cross-origin iframes on `reddit.com`. Following `AGENTS.md`, `navigateTo` from `@devvit/web/client` is used for external links, while dedicated `devvit.json` entrypoints keep navigation fast and functional across Reddit web, iOS, and Android apps without triggering pop-up blocks.

---

## 2. Deterministic Graph & Single-Edge Cut Engine

All graph verification runs authoritatively on the server in `src/server/services/resilience-engine.ts` and `src/server/services/graph-validator.ts`:

1. **Canonical Reconstruction:** Clients submit only `[challengeId, selectedEdgeIds]`. The server rejects unknown edge IDs, duplicate selections, selections exceeding `MAX_SELECTED_EDGE_IDS` (`64`), or total cost exceeding `challenge.individualBudget` (sum of `seedEdges` costs + chosen `candidateEdges` costs).
2. **Baseline Reachability:** `buildGraph` builds an undirected adjacency map rejecting duplicate nodes, duplicate edge IDs, unknown endpoints, or self-loops. `allTargetsReachable` confirms every node in `criticalTargets` is reachable from `sourceNode` via BFS (`bfsReachable`).
3. **Single-Edge Removal Check (`analyzeEdgeFailures` & `calculateVulnerability`):**
   - For every active edge $e \in (\text{seedEdges} \cup \text{selectedEdges})$ (note: free `Base` seed edges **are** cut-tested too), the engine builds a graph $G \setminus \{e\}$ and tests BFS reachability to every critical target $t$.
   - **Vulnerability Metric $V(G)$:**
     $$V(G) = \left| \{(e, t) \mid t \text{ is unreachable from } S \text{ in } G \setminus \{e\}\} \right|$$
   - A daily solve is valid if and only if baseline targets are reachable **and** $V(G) = 0$.
   - Complexity per graph check: $O(|E| \cdot (|V| + |E|))$ across compact puzzles ($|V| \le 12$, $|E| \le 24$).
   - **Puzzle Validation Guarantee:** All `17` curated daily boards (Dec 4–20, 2026 UTC) and post-`Dec 20` rotated boards are pre-verified by `src/server/services/reference-solver.ts` so every board has an exact achievable `parCost`.

---

## 3. Daily Scoring & Leaderboard Comparator

Implemented in `src/server/services/scoring-service.ts`:

- **Authoritative Edge Count:** `seedEdges.length + selectedEdgeIds.length` (mandatory base links + selected candidate links).
- **Strict Comparator (`compareValidatedResults`):**
  1. Lower `totalCost`
  2. Fewer active links (`edgeCount`)
  3. Earlier server-recorded `submittedAt` timestamp
  4. Deterministic `userId.localeCompare` tie-break
- **Fair Re-Submission Rule (`isBetterThanExisting`):** Submitting a duplicate solution with identical `totalCost` and `edgeCount` preserves the player's **earlier persisted submission** so their timestamp tie-break is never overwritten.
- **Privacy Output:** Public `/api/leaderboard` responses never expose raw Reddit usernames or IDs — rows render `You` (for the caller) and anonymized labels (`Builder #1`, `Builder #2`, ...).

---

## 4. Shared Weekly Colony, Optimistic Locking & Bounded Optimizer

Implemented across `src/server/services/contribution-service.ts`, `src/server/services/community-optimizer.ts`, and `src/server/services/stress-report-service.ts`:

1. **Vote Gating (`validateContributionPrerequisites`):**
   - Requires authenticated Reddit context (`requireAuth`), valid UUID `requestId`, `eligibleForCommunity === true` candidate edge in the active `WeeklyUniverse`, and an existing server-verified valid daily solve (`saved.challengeId === challenge.id`).
   - Enforces **one contribution per `userId` per UTC week** (`mycelium:v2:weekly:{weekId}:user-contributions`).
2. **UUID Idempotency & Watched Transactions (`runWatchedTransaction`):**
   - Idempotency record (`contributionRequest`) protects against network retries or double clicks (`pending` -> `completed` storing the exact final response payload).
   - Multi-key Redis writes (`WATCH` / `MULTI` / `EXEC` up to `REDIS_TX_MAX_RETRIES = 5` retries) ensure atomic vote counter increments without silent overwrites under concurrent voting.
3. **Bounded Deterministic Optimizer (`enumerateFeasibleColonySubsets`):**
   - Evaluates subsets strictly **outside** Redis transactions over at most `MAX_COMMUNITY_CANDIDATES = 12` eligible candidates (`MAX_OPTIMIZER_SUBSETS = 4,096` max bitmasks).
   - Filters out subsets exceeding `universe.communityBudget` or failing baseline reachability.
   - Ranks surviving subsets by `compareOptimizerResults`:
     1. Lowest $V(G)$
     2. Highest total community votes across selected eligible edges
     3. Lowest total cost
     4. Lexicographically smallest sorted `selectedEdgeIds`
4. **Synced Stress-Test Report:**
   - Recomputes `analyzeEdgeFailures` for the winning weekly colony configuration and stores `colonyVersion` alongside the failures table so the UI detects stale reports (`colonyVersion !== colony.version`) and prompts a one-click sync.

---

## 5. Redis Key Schema & Privacy Retention (`src/shared/constants.ts`, `privacy-service.ts`)

All keys use versioned prefix `mycelium:v2` scoped automatically to the subreddit's Devvit installation, preventing cross-subreddit leakage and Redis key injection (`:` disallowed inside key segments).

| Key Pattern | Type / Contents | Retention TTL |
|---|---|---|
| `mycelium:v2:daily:{date}:challenge` | Daily challenge snapshot JSON | None / immutable catalog cache |
| `mycelium:v2:daily:{date}:player:{userId}` | Validated daily best JSON | `30 days` (`2,592,000s`) |
| `mycelium:v2:daily:{date}:leaderboard` | Leaderboard ranked entries | `30 days` (`2,592,000s`) |
| `mycelium:v2:weekly:{weekId}:colony` | Hash (`version`, `selectedEdgeIds`, `communityBudget`, `seededState`) | `14 days` (`1,209,600s`) |
| `mycelium:v2:weekly:{weekId}:edge-support` | Hash mapping `edgeId -> voteCount` | `14 days` |
| `mycelium:v2:weekly:{weekId}:user-contributions` | Hash mapping `userId -> { edgeId, requestId }` | `14 days` |
| `mycelium:v2:weekly:{weekId}:stress-report` | Cached `StressTestResponse` JSON (`colonyVersion`, `vulnerability`, `tests`) | `14 days` |
| `mycelium:v2:weekly:{weekId}:request:{requestId}` | Contribution UUID idempotency state | `14 days` |

- **Privacy Design (`privacy-service.ts`):** Only `context.userId` is persisted (zero usernames, emails, avatars, or IPs). Because `@devvit/web@0.15.6` does not expose an `onAccountDelete` hook in `config-file.v1.json`, `purgeUserData(client, { userId })` provides deterministic deletion across bounded dates/weeks while keeping anonymous aggregate colony totals intact; unclaimed keys expire automatically in 14–30 days.

---

## 6. HTTP & Internal Endpoints (`src/server/app.ts`)

| Method & Path | Auth | Request / Query | Response Summary |
|---|---|---|---|
| `GET /api/health` | Public | — | `{ ok: true, service: "mycelium" }` |
| `GET /api/challenge/today` | Public | — | Today's `challenge`, `weeklyUniverseId`, `colonySummary` |
| `POST /api/game/validate` | Public | `{ challengeId, selectedEdgeIds }` | Server BFS single-edge cut `result` (no persistence) |
| `POST /api/game/submit` | Required (`401` if guest) | `{ challengeId, selectedEdgeIds }` | Persists best score, returns `result`, `rank`, `parCost`, `bestCost` |
| `GET /api/game/result` | Required (`401` if guest) | `?challengeId=...` | Caller's saved best result + current rank (`null` if none) |
| `GET /api/leaderboard` | Optional | `?limit=25&date=YYYY-MM-DD` | Ranked entries (`You` / `Builder #N`), `bestCost`, `currentUserRank` |
| `GET /api/community/colony` | Optional | — | Current `colony`, `universe`, `vulnerability`, `supportCounts`, `hasContributedThisWeek` |
| `POST /api/community/contribute` | Required (`401` if guest) | `{ edgeId, requestId (UUID) }` | Optimistic-locked vote commit + optimizer recompute + `vulnerabilityBefore`/`After` |
| `GET /api/community/stress-test` | Public | — | Cached/fresh `StressReportApiResponse` matching live colony |
| `POST /internal/menu/post-create` | Mod Menu | Devvit UI menu payload | Creates a new Interactive Post in the active subreddit |
| `POST /internal/triggers/on-app-install` | Trigger | Devvit install payload | Auto-creates initial MYCELIUM post on app installation |

*(Note: JSON body parsing enforces `MAX_REQUEST_BODY_BYTES = 16,384` bytes via `readBoundedJsonBody`.)*

---

## 7. Challenge Catalog & Post-`2026-12-20` Rotation (`src/challenges/`)

- **Daily Rollover (`00:00 UTC`):** Explicit boards exist for `2026-12-04` through `2026-12-20` (`CURATED_DAILY_CHALLENGES`). Starting `ROTATION_START_DATE = '2026-12-21'`, `buildRotatedChallengeForDate` deterministically rotates across the Week 2 (`2026-12-07..2026-12-13`, Spore Core) and Week 3 (`2026-12-14..2026-12-20`, Heartwood) 7-day templates indefinitely so the puzzle never expires during late judging.
- **Weekly Rollover (`Monday 00:00 UTC`):** `weekly-universes.ts` anchors Monday week IDs via `getMondayWeekIdForUtcDate`, alternating between Week 2 & Week 3 templates past `2026-12-20`.

---

## 8. Frontend Architecture & Design System (`src/client/`)

- **Board & Pointer Physics (`NetworkBoard.tsx`, `NetworkNode.tsx`, `ConnectionEdge.tsx`):**
  - Adaptive SVG `1000x560` board supporting direct edge toggles, two-node click pairs, and pointer drag-and-connect with `DRAG_SNAP_RADIUS = 44`, candidate neighbor rings, animated dashed drag beams, floating `+cost`/`Remove` preview pill, and `edge-connect-flash` ripple (`650ms`).
- **Animated Tutorial Player (`TutorialOverlay.tsx`, `tutorial-timeline.ts`):**
  - Pure deterministic frame synthesizer (`TUTORIAL_DURATION_SECONDS = 32`, 6 beginner steps) driving pointer coordinates, grab/drag/snap/flash states, Step 3 link-by-link test sweep, Step 4 cut-blocked signal dot, Step 5 `S -> A -> T5` reroute flow proof, and Step 6 Leaderboard + Weekly Colony card, paired with `0.75x / 1x` speed control and `prefers-reduced-motion` default-paused accessibility.
- **Design Tokens (`src/client/styles/`):**
  - Built on CSS `color-scheme: light dark`, `light-dark()` semantic tokens (`colors.css`), `@media (forced-colors: active)`, and strict WCAG AA contrast (`>= 4.5:1` text, `>= 3.0:1` UI/graph indicators) verified automatically by `src/server/design-system-audit.test.ts`.
- **Code Style (`AGENTS.md`):** TypeScript `type` aliases (no `interface`), named exports, **zero non-const type casts (`as`)**, and `@devvit/web/client` navigation helpers (`requestExpandedMode`, `exitExpandedMode`, `navigateTo`).

---

## 9. Local Development, Testing & Deployment Commands

- **Prerequisites:** Node.js `>= 24.0.0` (`.nvmrc` = `24.18.0`), `npm ci`.

```bash
# Type-check, lint, test (38+ suites across engine, optimizer, RedisMock & React UI), and build
npm run test:types
npm run lint
npm run test:unit
npm run build
```

```bash
# Isolated test run
npm run test -- NetworkBoard

# Devvit upload & test-subreddit installation (use Node 24)
npx devvit login
npx devvit whoami
npx devvit upload
npx devvit install <YOUR_TEST_SUBREDDIT> mycelium-living-clny@latest
```
