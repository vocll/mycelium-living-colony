# MYCELIUM — The Living Colony

**Build a network that survives the cut.**

MYCELIUM is a daily network-resilience puzzle built for Reddit Interactive Posts (Devvit Web). Connect a source to critical destinations within a limited construction budget so that every destination remains reachable after any single active connection fails, then propose one verified reinforcement to your subreddit's shared weekly colony.

## How to Play

See the full illustrated rules, shortcuts, walkthrough, and strategy tips in [docs/HOW_TO_PLAY.md](./docs/HOW_TO_PLAY.md). Quick summary:

1. Open the daily challenge directly inside the Reddit feed (**Inline View**) or expand into **Full Colony** mode.
2. Connect the colony hub (`S`) to every critical destination (`T1`–`T5`) by clicking/tapping or dragging between endpoints (or navigating with keyboard shortcuts).
3. Stay within the published **construction budget** (aiming for or beating daily **par**).
4. Press **Test the Network** (shortcut `t`): the server reconstructs the official graph and removes every active connection one at a time.
5. If a destination loses its path, the board highlights the exact single-point failure so you can add a redundant link and re-test.
6. Sign in with Reddit and click **Submit Verified Solution** to lock in your verified rank on today's leaderboard.
7. Once your daily solution is verified, cast **one weekly reinforcement vote** to help harden your subreddit's shared 7-day colony.

## Game Rules

- **Undirected Weighted Graph:** Players combine mandatory zero-cost seed links with candidate edges under the individual construction budget.
- **Authoritative Server Validation:** Client submissions send only `[challengeId, selectedEdgeIds]`. The server reconstructs allowed edges, enforces budget and baseline connectivity, checks single-edge removal across every active edge (`seedEdges` + `selectedEdgeIds`), and persists only server-verified solves.
- **Tie-Break Ranking:** Verified daily solves are ranked by lowest construction cost, fewest selected edges, and earliest server-recorded completion time.

## Weekly Subreddit Colony

- **Community Isolation (`DEP-02`):** Each subreddit installation runs in its own installation-isolated Devvit Redis namespace (`mycelium:v2:...`) with zero cross-subreddit state.
- **Atomic One-Vote Limit:** An authenticated player with a verified daily solve can vote once per week using client UUID idempotency (`requestId`), atomic watched transactions, and out-of-transaction deterministic optimization (`<= 12` eligible candidates / `<= 4,096` subsets).
- **Honest Outcomes:** The UI separates accepted vote recording, selected graph changes, and actual measured vulnerability reductions (`Compare V(G)` before vs. after + matching stress-test report version).

## Vulnerability Metric `V(G)`

`V(G)` counts `(active edge, critical target)` pairs where removing that single edge disconnects the target from the source. `V(G)` is an abstract graph-puzzle measure — **not** a certification of real-world physical, utility, or telecommunications infrastructure.

## Verified Stack

- **Platform:** Reddit Devvit Web (`@devvit/web@0.15.6`, `@devvit/start@0.15.6`) Interactive Posts (`splash.html` inline + `game.html` expanded; zero Direct Launch dependency)
- **Frontend:** React 19, TypeScript (`strict`, zero non-const type casts), Vite 8, custom CSS design tokens & SVG board (`WCAG AA` contrast, `prefers-reduced-motion`, `forced-colors`)
- **Backend:** Hono 4 (`@hono/node-server`), Devvit Redis (per-installation namespace), deterministic BFS/DFS resilience engine & bounded subset optimiser
- **Testing:** Vitest 4, `@devvit/test` (`RedisMock`), React Testing Library + jsdom
- **Zero Runtime AI / External Databases:** All 17 daily boards (Dec 4–20, 2026 UTC) and 3 weekly universes (`src/challenges/`) are author-curated and verified offline with `reference-solver.ts`, with deterministic Monday-anchored rotation past `2026-12-20` UTC so daily puzzles and weekly colonies stay live continuously during late judging.

## Project Structure

- `src/client/` — React UI, SVG network board, design-system CSS tokens (`src/client/styles/`), entrypoints (`splash.html`, `game.html`, `guide.html`)
- `src/server/` — Hono routes (`/api/challenge/*`, `/api/game/*`, `/api/community/*`, `/api/leaderboard`), validation, Redis repository, resilience engine, optimiser, privacy service
- `src/shared/` — Shared TypeScript types, API contracts, constants, and Redis key builders
- `src/challenges/` — Solver-verified curated daily/weekly datasets and demo fixture (`src/challenges/fixtures/demo-fixture.ts`)
- `tests/` — Full-stack UI + Hono + RedisMock integration tests (`tests/full-stack.integration.test.tsx`)
- `docs/` — [HOW_TO_PLAY.md](./docs/HOW_TO_PLAY.md), [DEVELOPER_GUIDE.md](./docs/DEVELOPER_GUIDE.md), [TEAMMATE_GUIDE_AND_DEMO_SCRIPT.md](./docs/TEAMMATE_GUIDE_AND_DEMO_SCRIPT.md), [SMOKE_AND_DEMO_GUIDE.md](./docs/SMOKE_AND_DEMO_GUIDE.md), [EVIDENCE_LOG.md](./docs/EVIDENCE_LOG.md), and [DEVPOST_SUBMISSION.md](./docs/DEVPOST_SUBMISSION.md)
- `public/` — Original `favicon.svg` and asset rights register ([public/assets/README.md](./public/assets/README.md))

## Local Setup & Verification

- **Node.js:** `>=24.0.0` (`.nvmrc` specifies `24.18.0`; verified cleanly under Node v24 via `package.json` `engines`)
- **Branches:** `dev` (active development) and `main` (starter baseline)

```bash
npm ci
npm run test:types
npm run lint
npm test
npm run build
```

Upload and Playtest on a qualifying public test subreddit (`< 200` subscribers):

```bash
npx devvit login
npx devvit whoami
npx devvit upload
npx devvit playtest <YOUR_TEST_SUBREDDIT>
```

> Use `npx devvit upload` and `npx devvit playtest` during hackathon judging; do not run `npx devvit publish` to public App Directory review unless official competition rules require it.

## Privacy, Community Isolation & Deletion Handling

- **Data Stored:** Only the minimum Reddit identifier (`context.userId`) required for daily saved solves (`daily:{date}:player:{userId}`, leaderboard sorted set members) and per-week vote uniqueness (`weekly:{weekId}:user-contributions`), never storing usernames, emails, avatars, IPs, or session tokens. Public responses display only `You` or `Builder #N`.
- **Automatic Retention:** Daily player/leaderboard keys expire after **30 days**; weekly colony, support counters, idempotency records, and stress reports expire after **14 days**.
- **Account Deletion Handling:** `@devvit/web@0.15.6` / `config-file.v1.json` does not expose an `onAccountDelete` config trigger. Explicit user data removal is implemented in [`src/server/services/privacy-service.ts`](./src/server/services/privacy-service.ts) (`purgeUserData`), deleting all user-keyed daily results, leaderboard memberships, and weekly contribution lock fields while keeping anonymous aggregate colony totals intact; unclaimed data also expires within 14–30 days.
- **Anonymous Play:** Signed-out Redditors and judges can open posts, solve puzzles, run server validation, and inspect the shared colony/leaderboard without signing in.

## Playtest Verification & Fallback Disclosure

- **Seeded Starting State:** Controlled test baselines initialized via [`src/server/services/demo-seed-service.ts`](./src/server/services/demo-seed-service.ts) compute vulnerability through the real optimiser/stress-report engine (`confirmedTestEnvironment: true`), contain zero fake players/votes, and visibly show `"Seeded test starting state"`.
- **Recorded Demo Fallback:** If a live walkthrough encounters network/platform issues, fallback video uses a real pre-captured test-subreddit run clearly labeled `"Recorded test demonstration"`, backed by unedited entries in [docs/EVIDENCE_LOG.md](./docs/EVIDENCE_LOG.md).

## Links (Populate Upon Upload & Publication)

- **Devvit App Listing:** https://developers.reddit.com/apps/mycelium-living-clny
- **Test / Playtest Subreddit:** https://www.reddit.com/r/mycelium_living_c_dev *(switch to Public in Mod Tools before final judging)*
- **Live Interactive Game Post:** https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/
- **Demo Video (< 60s):** `[OPTIONAL VIDEO URL]`
- **Source Repository:** https://github.com/vocll/mycelium-living-colony

## Team & License

- **Team Members & Authorized Submission Representative:** `[NAMES]`
- **Software License:** [BSD-3-Clause](./LICENSE)
- **Visual Assets:** 100% original project SVG assets documented in [public/assets/README.md](./public/assets/README.md) (starter `snoo.png` removed).
