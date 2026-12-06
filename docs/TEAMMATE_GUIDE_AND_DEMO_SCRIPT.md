# MYCELIUM — Complete Teammate Onboarding, Playtest, Video & Devpost Submission Guide

> **Start Here If You Have Never Seen Devvit, MYCELIUM, or This Repo Before.**
>
> - **Ready-to-Record Live Demo (Recommended — Zero Redeploy Needed):** The `v0.0.10` build is already uploaded and live on Reddit at https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/. **You can use this live post directly for your demo recording, Devpost screenshots, and Interactive Post link** without installing Devvit CLI or deploying a new app first *(just switch `r/mycelium_living_c_dev` from **Private** to **Public** under Mod Tools — see **Section 5**, and follow the 1st-Place Recording Playbook in **Section 6**)*.
> - **Live Devvit App Listing (`v0.0.10`):** https://developers.reddit.com/apps/mycelium-living-clny
> - **Playtest Subreddit (`< 200` members):** https://www.reddit.com/r/mycelium_living_c_dev *(verify it is switched to **Public** before recording/judging — see **Section 5**!)*
> - **Live Interactive Game Post:** https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/
> - **Related Docs:** [`HOW_TO_PLAY.md`](HOW_TO_PLAY.md) · [`DEVPOST_SUBMISSION.md`](DEVPOST_SUBMISSION.md) · [`SMOKE_AND_DEMO_GUIDE.md`](SMOKE_AND_DEMO_GUIDE.md) · [`EVIDENCE_LOG.md`](EVIDENCE_LOG.md) · [`README.md`](../README.md)

---

## 0. Glossary: What Are All These Tools? (From Zero)

If you have never built a Reddit Devvit app before, read this quick lookup first:

| Term | What It Actually Is | How MYCELIUM Uses It |
|---|---|---|
| **Reddit Devvit Web** (`@devvit/web`) | Reddit's developer platform for running full React + Node/Hono web apps directly inside Reddit posts as **Interactive Posts**. | Renders our inline feed view (`splash.html`) directly in Reddit posts and opens our expanded modal (`game.html`). |
| **`devvit.json`** | The root Devvit manifest defining app name (`mycelium-living-clny`), Redis permissions, entrypoints (`splash.html`, `game.html`), moderator menus, and `dev.subreddit`. | Registers `permissions.redis: true` and binds our moderator menu item (`Create MYCELIUM daily post`) + auto-post install trigger. |
| **Hono** | Fast, lightweight TypeScript web API router (like Express/FastAPI) running serverless inside Devvit (`src/server/`). | Handles `/api/challenge/*`, `/api/game/*`, `/api/community/*`, and `/api/leaderboard` with strict schema validation. |
| **Devvit Redis** | Per-installation isolated key-value/hash/sorted-set store built into Reddit's backend (`mycelium:v2:...`). | Stores daily best solves, tie-broken leaderboards, 1-per-week user contribution locks, aggregate edge vote counts, colony state, and stress reports — strictly isolated per subreddit. |
| **`V(G)` (Vulnerability Metric)** | Our graph-puzzle metric counting how many `(active edge, critical target)` pairs fail reachability when that edge is removed. | Measures colony resilience honestly (`V = 2 -> V = 1` when `e-a-t5` backs up `Shelter`). It is a game metric, not real-world infrastructure certification. |
| **Playtest (`r/mycelium_living_c_dev`)** | A `< 200`-subscriber test subreddit hosted by Devvit where unpublished/hackathon apps are installed and run live on Reddit. | Hosts `v0.0.10` of `mycelium-living-clny` with `Devvit Admin Helper App` installed alongside it. |
| **Vitest + `@devvit/test`** | Automated test runner + official Reddit `RedisMock` test harness (`tests/` & `src/**/*.test.ts(x)`). | Runs **39 test files / 121 tests** end-to-end across graph math, Hono routes, React UI, drag-and-connect board physics, animated tutorial timeline, in-game `GuidePage`, WCAG contrast, post-`Dec 20` date rotation, and Redis concurrency. |

---

## 1. Quick Understanding (Plain English, 60 Seconds)

**One-liner:**  
**MYCELIUM — The Living Colony.** *"Build a network that survives the cut."*

### Why does this exist?
A network can look completely connected on paper and still be fragile: if a single wire or link snaps, critical destinations get stranded. **MYCELIUM** turns graph redundancy into a 60-second daily puzzle native to Reddit feeds, then connects every player's daily solve into a shared weekly subreddit colony.

### What does MYCELIUM do?
```text
  [ Redditor Opens Interactive Post in Feed (splash.html) ]
        │
        ├──► 1. Connects Hub (S) to Targets (T1–T5) within budget (10)
        ├──► 2. Clicks "Test the Network" -> POST /api/game/validate
        │         └── Server removes EVERY active edge one at a time via BFS
        │             • Fragile (cost 9): fails e-b-t5 -> "Shelter can no longer be reached"
        │             • Repaired (+A–T5, cost 10): passes all single-edge cuts!
        └──► 3. Clicks "Submit Verified Solution" -> POST /api/game/submit
                  └── Unlocks 1 authenticated vote per week in Expanded View (game.html)
                        │
                        ▼
  [ Shared Weekly Subreddit Colony (POST /api/community/contribute) ]
        └── Recomputes bounded subset optimiser (<= 4,096 subsets outside Redis tx)
            • Support count changes (+1) != Selected graph changes != Real V(G) drop
            • Live verified run on Reddit: Colony v1 -> v2, edge e-a-t5 picked,
              Vulnerability V dropped 2 -> 1, Stress Report synced v1 -> v2!
```

---

## 2. Walkthrough of Screens & Controls (What You Will Show on Screen)

### A. Inline Feed View (`splash.html` — directly inside the Reddit Post)
1. **Header Bar:** App brand (`MYCELIUM — THE LIVING COLONY`), `Inline Feed View` badge, **`Light Mode / Dark Mode`** theme switch, **`How it works`** animated tutorial toggle (starts collapsed cleanly; opens a calm `32s` 6-step visual beginner walkthrough with `0.75x / 1x` speed control, scrubber & step controls), **`Full Guide`** (`guide.html` full-screen Field Manual explaining every system + link to `docs/DEVELOPER_GUIDE.md`), and green **`Open Full Colony`** CTA button.
2. **Challenge Card (`Daily Network Challenge`):** UTC date badge (`UTC YYYY-MM-DD`), `Week`, **`PAR COST`** (`10`), **`MAX BUDGET`** (`10`), `Budget Used: X / 10` progress bar, SVG network graph (Hexagon = Source Hub `S`, Circles = Relays `A/B`, Diamonds = Targets `T1–T5`), **Undo** (`U`), **Reset** (`R`), and **`Test the Network`** (`T`).
3. **Failure / Verification Banners:**
   - **Fragile fail:** Red **`Cut Vulnerability Found`** panel naming the exact failed edge (`e-b-t5`) and stranded target (`Shelter`), while marking `e-b-t5` in dashed red (`X 1`) and `T5` with `!` on the graph.
   - **Verified pass:** Green **`Resilient Network Verified`** banner unlocking **`Submit Verified Solution`**.
   - **Anonymous users (`401`):** Can still play, test networks, and view colony/leaderboard freely; clicking Save prompts Reddit sign-in without losing their graph draft.

### B. Expanded View (`game.html` — Full Colony Modal after Clicking `Open Full Colony`)
Includes everything above plus section nav pills (`Daily Puzzle`, `Weekly Colony`, `Leaderboard`, `Stress Report`), adaptive top-right **`How MYCELIUM Works`** animated tutorial popover (triggered by `How it works` or `H`), and the collective panels:
1. **`Daily Leaderboard`:** Ranked by lowest cost, fewest links, earliest completion time (`#1 | You | 10 | 13`). Raw Reddit `userId`s are never shown publicly (`You` or `Builder #N` only).
2. **`Weekly Subreddit Colony` (`Week 2026-11-30`):** Displays `Colony v2`, `Vulnerability V = 1`, total community votes, active reinforcements (`e-a-t5`), and **`Propose Weekly Reinforcement`** radio selector (once-per-week vote per verified user).
3. **`Weekly Stress-Test Report`:** Shows every remaining single-edge failure scenario (`e-b-t4 -> T4`) alongside protected targets (`T1, T2, T3, T5`), live version sync badge (**`Report v2` / `Report Synced`**), and an interactive **Inspect** toggle highlighting any failure.
4. **`Colony Diagnostics (Read-Only)`:** Expandable read-only footer confirming `STORAGE SCOPE: mycelium:v2`, `COLONY ORIGIN: Live subreddit state`, and `14d/30d TTL` retention.

---

## 3. Important Engineering & Compliance Notes (Read Before Recording / Submitting)

1. **Why `u/Dependent_Book_9354` Shows `"Weekly vote recorded"` Already:**
   - During live verification of `v0.0.4` on `2026-12-05` UTC, `u/Dependent_Book_9354` genuinely submitted its 1-per-week vote for `e-a-t5` on week `2026-11-30` (advancing `Colony v1 -> v2` and dropping `V = 2 -> 1`).
   - Because our backend strictly enforces **one vote per user per week (`409 ALREADY_CONTRIBUTED`)**, `u/Dependent_Book_9354`'s vote controls for week `2026-11-30` are now locked cleanly.
   - **How to record a fresh live vote on camera if desired:**
     - **Easiest:** Once `r/mycelium_living_c_dev` is switched to **Public**, open the post using a **2nd teammate's real Reddit account**, solve today's puzzle, and submit a genuine vote cleanly (e.g. supporting `e-a-t4` or on UTC Monday **`2026-12-07`** when Week 2 unlocks!).
     - **Alternative:** Record on week `2026-12-05`/`2026-12-06` showing the live solved leaderboard, `"Weekly vote recorded"` (`Colony v2`, `V = 1`, `Report Synced`), and explain honestly that `e-a-t5` already lowered `V` from `2` to `1` — **never** invent fake users or alter logs!
2. **Do NOT run `npx devvit publish`:** Hackathon rules use **`devvit upload` + Playtest (`< 200` subscribers public subreddit or `devvit-dev-bot` admin path)** — keep the app uploaded (private directory visibility, unrestricted Playtest access) rather than submitting to public App Directory review unless competition staff explicitly ask for it.
3. **Zero AI & Honest Metric Rule:** MYCELIUM uses 100% deterministic TypeScript graph algorithms and offline-verified curated puzzles (`src/challenges/`) — do not describe `V(G)` as AI-generated or real-world infrastructure uptime.

---

## 4. From-Scratch Local Setup & Verification (Windows + macOS)

If you just cloned/received this repository and want to verify everything locally (or make small copy/docs tweaks):

### Prerequisites
- **Git**
- **Node.js `>= 24.0.0`** (`.nvmrc` pins `24.18.0`; **important:** verify `node -v` prints `v24.x` before running scripts).
- **npm** (included with Node.js)

### Part A — Windows Setup (PowerShell)
```powershell
git clone https://github.com/vocll/mycelium-living-colony.git mycelium
cd mycelium
node -v   # Confirm v24.x
npm ci

npm run test:types
npm run lint
npm test
npm run build
```

### Part B — macOS / Linux Setup (`zsh` / `bash`)
```zsh
git clone https://github.com/vocll/mycelium-living-colony.git mycelium
cd mycelium
# If Node 20 is default and Node 24 is via Homebrew/nvm:
# nvm use 24   OR   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
node -v   # Confirm v24.x
npm ci

npm run test:types
npm run lint
npm test
npm run build
```

### Expected Passing Output (`Stage 8 Verified Baseline`)
- `npm run test:types` -> `0` TypeScript errors
- `npm run lint` -> `0` ESLint errors
- `npm test` -> **`39` test files / `121` tests passed** (includes UI + Hono + `RedisMock` full-stack tests, magnetic drag-and-connect board tests, solver verification for all `17` curated daily boards Dec 4–20 + rotated post-`Dec 20` 14-day cycle, edge-flow & `32s` 6-step animated tutorial tests, `GuidePage` / `guide.html` tests, and WCAG AA contrast audits for both Light and Dark themes)
- `npm run build` -> Vite builds `dist/client/` and `dist/server/index.cjs` (`~205ms`)

### Optional: Only If You Need to Upload Changes to Devvit
*(Not required if `v0.0.10` already works as-is and only docs/`README.md` are edited!)*
```zsh
npx devvit login
npx devvit whoami
npx devvit upload
npx devvit install r/mycelium_living_c_dev mycelium-living-clny@latest
```
*(Mac note: if you are behind an HTTP proxy and `npx devvit` throws `TypeError: fetch failed`, run with Node 24's `--use-env-proxy` flag: `node --use-env-proxy ./node_modules/.bin/devvit whoami`.)*

---

## 5. Pre-Flight Checklist BEFORE Hitting Record (`5 Minutes`)

> **Already Deployed:** You can use the live `v0.0.10` Reddit post directly for your demo recording and screenshots (`https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/`). No local Devvit build or redeploy is needed unless you edit app code.

Complete these 4 steps first so zero issues block judging later:

1. **Switch `r/mycelium_living_c_dev` to Public (`CRITICAL` for judge access):**
   - Sign in as `u/Dependent_Book_9354` -> open **https://www.reddit.com/r/mycelium_living_c_dev**.
   - Open **Mod Tools -> Community Type** (or Privacy settings) -> set to **Public** (keep 18+/NSFW unchecked).
2. **Test Logged-Out Judge Access (`DEP-12` / `TEST-09`):**
   - Open Chrome **Incognito (signed out)** -> go to:
     `https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/`
   - Confirm the post loads with zero login gate, you can connect edges (`Budget Used`), click **Test the Network**, toggle **Light Mode / Dark Mode**, open **Open Full Colony**, and see clean sign-in guidance if clicking **Submit Verified Solution**.
3. **Update Root `README.md` & Commit/Push Repo (`SUB-01`, `SUB-03`):**
   - Open [`README.md`](../README.md) -> replace `[NAMES]` with your team members & authorized representative, and replace `[OPTIONAL VIDEO URL]` after uploading video (`https://github.com/vocll/mycelium-living-colony` is already populated).
   - Check `git status` — confirm **no `.env` or secret files** exist — then commit & push to `https://github.com/vocll/mycelium-living-colony`.
4. **Pick a Date Window for Recording:**
   - Curated puzzles cover **`2026-12-04` through `2026-12-20` (UTC)**, and dates from **`2026-12-21` onward** automatically rotate cleanly across Monday-anchored weekly templates! Today (`Dec 6`) uses `individualBudget: 10`, `Par Cost: 8`, and starting `Dec 7` rotates into Week 2 (`universe-2026-12-07-01`). Notice each day after `Dec 6` resets daily personal state cleanly for fresh solves!

---

## 6. First-Prize Demo Production Playbook (`Target: 55s`, Strict Limit `< 60s`)

> **Already Deployed — Record Directly on the Live Reddit Post:** Unless you made new code edits that need a fresh upload, do **not** waste time redeploying. Record directly on the live `v0.0.10` Interactive Post:
> `https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/`
> Just confirm `r/mycelium_living_c_dev` is switched to **Public** first (Section 5).

Our goal is **1st Place**. Hackathon judges watch dozens of videos back-to-back—a winning sub-60-second demo hooks them in the first 10 seconds, stays **100% inside the real Reddit product**, and proves technical depth without a single wasted second.

### 0% Dead-Air Production Rules
1. **Start Directly Inside Reddit (Zero Fluff):** Open recording already on the live post inside Reddit's feed. Zero desktop icons, zero terminal windows, zero login prompts, zero README scrolling, zero intro title cards eating 5 seconds.
2. **Pre-Stage 2 Clean Browser Views Before Hitting Record:**
   - **Tab 1 (`1920 × 1080`, `110%` browser zoom):** Live post at the **Inline Feed View** (`splash.html`), bookmarks bar hidden (`Cmd+Shift+B` / `Ctrl+Shift+B`), OS **Do Not Disturb** enabled, clean mic (no room echo).
   - **Tab 2 (Optional 3-Second Responsive Proof Cutaway):** Same live post open in Chrome DevTools responsive mode (`390 × 844`) scrolled to the leaderboard/report so you can flash mobile readiness cleanly in `2–3s` without scrolling awkwardly on desktop.
3. **Pause 1 Full Second on the Red `"Aha!"` Moment:** Right after clicking **`Test the Network`** with 9 fragile edges, hold the cursor steady for **1 full second** on the red dashed `e-b-t5` cut highlight severing `Shelter (T5)`. Let judges visually register *why* normal connectivity fails before clicking the backup edge.
4. **Crisp ~130 WPM Delivery & Authentic Actions Only (`SIM-01`–`SIM-05`):** Rehearse the voiceover 3× with a stopwatch so you hit **54–56 seconds** (never risk `0:60` platform rounding). Only show real live clicks and read exact numbers/labels visible on screen.
5. **Fresh Weekly Vote Tip (`Colony v1 -> v2`, `V = 2 -> 1`):** `u/Dependent_Book_9354` already cast a `2026-11-30` weekly vote during QA. To capture the live `Colony v1 -> v2` and `Vulnerability V = 2 -> 1` transition live on camera, either:
   - Record with a **2nd Reddit account** or after Monday **`2026-12-07` 00:00 UTC** rollover when the new week starts at `v1`, **or**
   - Install `mycelium-living-clny` onto a **2nd `< 200`-member Public test subreddit** for a clean `v1 -> v2` recording take.

### The 3 Winning Judge Takeaways (Every Cut Must Land One)
1. **Instant Resilience Hook in `< 15s`:** Connecting all 5 targets looks complete (`9 / 10`), yet our deterministic cut engine exposes the exact single-edge point of failure (`e-b-t5` -> `Shelter`)—and adding one redundant link (`A -> T5`) proves true robustness within budget (`10 / 10`).
2. **Authentic Reddit-Native Multi-Player Loop (`v1 -> v2`):** Not a shallow client widget—solves are server-validated against canonical daily challenges in Devvit Redis, unlock one subreddit-wide weekly vote per verified player, lower subreddit colony vulnerability (`V = 2 -> 1`), and sync the `Weekly Stress-Test Report`.
3. **Production Craft & Honest Engineering:** Bounded subset optimizer (`<= 4,096` subsets outside Redis transactions) with deterministic single-edge BFS cut checks, indefinite post-`2026-12-20` daily/weekly rotation, zero runtime AI hallucinations, read-only `Colony Diagnostics`, bio-flow pulses + verified win rings (`Pause pulse` WCAG control + `prefers-reduced-motion`), responsive `390×844` mobile layout, and instant **Light Mode / Dark Mode** persistence across Inline and Expanded Reddit views.

### Recording Settings (`SUB-05`–`SUB-07`)
- **Format:** `1920 × 1080` (16:9), `30 FPS` (or `60 FPS`), H.264 `.mp4`, via OBS Studio or OS screen recorder (QuickTime / macOS `Cmd+Shift+5` / Windows Game Bar).
- **Duration:** Strictly **under `60 seconds`** (`54–56s` sweet spot).
- **Fallback Labeling Rule (`SIM-05`):** Only if a take is pre-recorded rather than live-narrated over live execution, label it `"Recorded test demonstration"`.

### Second-by-Second Shot List & Voiceover (`55s` Target)

| Time | On-Screen Action | Spoken Narration (`~130 wpm`, punchy & confident) |
|---|---|---|
| **0:00–0:07** | Show live Reddit post on `r/mycelium_living_c_dev` (**Inline Feed View**): briefly trace `"Build a network that survives the cut."`, `PAR COST 10`, and SVG Hub/Targets. | *"A network can look completely connected—and collapse when one link snaps. **MYCELIUM** is a daily resilience puzzle built natively inside Reddit Interactive Posts."* |
| **0:07–0:20** | Click **`Open Full Colony`** -> connect 9 fragile links (`A/B -> T1..T4` + `B-T5`, `9 / 10`) -> click **`Test the Network`** -> **hold 1s** on dashed-red **`Cut Vulnerability Found`** (`e-b-t5` severing `Shelter`). | *"Connect five targets to the colony hub within budget. Watch: wiring all five isn't enough—when our server tests every single-edge cut, losing `e-b-t5` isolates Shelter."* |
| **0:20–0:33** | Click **`A -> T5`** (`10 / 10`) -> click **`Test the Network`** (green **`Resilient Network Verified`**) -> click **`Submit Verified Solution`** (`Saved Best: 10`, `#1`). Flash header **`Light Mode` -> `Dark Mode`** toggle once (`1s`). | *"Add one redundant backup from North Relay to Shelter, re-verify within budget, and lock your solve onto the subreddit's daily leaderboard—adaptive across light and dark mode."* |
| **0:33–0:47** | Scroll to **Weekly Subreddit Colony** -> cast vote for `e-a-t5` (`Colony v1 -> v2`, `Vulnerability V = 2 -> 1`) -> scroll to **Weekly Stress-Test Report** (`Report v2` / `Report Synced`, remaining `e-b-t4` gap highlighted). *(Optional `2s` cutaway to Tab 2 `390×844` mobile layout.)* | *"Every verified solve unlocks one vote for your subreddit's shared living colony. Backing `e-a-t5` advances the colony to `v2`, cuts graph vulnerability from `2` to `1`, and syncs the stress-test report."* |
| **0:47–0:55** | Open `Colony Diagnostics (Read-Only)` (`2s` glance: `mycelium:v2`, zero runtime AI) -> return cleanly to hero banner `"Build a network that survives the cut."` | *"Powered deterministically by Devvit Redis per subreddit with zero runtime AI. **MYCELIUM — Build a network that survives the cut.**"* |

### Required Screenshots (`SUB-10` — Capture `1920x1080` PNG/JPG)
Take 5 clean screenshots from your live Reddit post (`r/mycelium_living_c_dev`) for the Devpost gallery:
1. **Inline Feed View (`splash.html`):** Post embedded in Reddit feed showing `Daily Network Challenge`, budget, and SVG graph.
2. **Fragile Failure State (`e-b-t5`):** Dashed red cut edge + `"Cut Vulnerability Found"` isolating `Shelter`.
3. **Verified Solve & Leaderboard:** `"Resilient Network Verified"`, `Saved Best`, and `#1 You` leaderboard row (can also capture one crisp **Light Mode** screenshot!).
4. **Weekly Subreddit Colony:** Showing live `Colony v2`, `Vulnerability V = 1`, active edge `e-a-t5`, and support vote count.
5. **Synced Stress-Test Report & Mobile Check:** Showing `Report v2` / `Report Synced`, failure table (`e-b-t4`), and mobile responsive layout.

---

## 7. Final Devpost Submission Field Map (`SUB-12`–`SUB-16`)

Verify **every** item before clicking **Submit Project** on Devpost:

1. **Eligibility & Team Check (`SUB-12`):** Confirm whoever submits on Devpost is the authorized team representative and every teammate matches Devpost registration.
2. **Devpost Form Fields (`SUB-08`, `SUB-09`):**
   - **Project Title:** `MYCELIUM — The Living Colony`
   - **Tagline / Elevator Pitch:** `Build a network that survives the cut.`
   - **Project Description:** Copy-paste directly from Section 2 of [`docs/DEVPOST_SUBMISSION.md`](DEVPOST_SUBMISSION.md) (already includes honest `V(G)` disclaimer and adaptive Light/Dark + deterministic specs).
   - **Built With:** `reddit`, `devvit`, `typescript`, `react`, `hono`, `redis`, `tailwindcss`, `vite`, `vitest`
   - **"Try it out" / Project Links:**
     - **Live Reddit Post:** `https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/`
     - **Devvit App Listing:** `https://developers.reddit.com/apps/mycelium-living-clny`
     - **Public Test Subreddit:** `https://www.reddit.com/r/mycelium_living_c_dev`
     - **GitHub Source Repository:** `https://github.com/vocll/mycelium-living-colony`
   - **Demo Video Link:** Upload your `< 60s` MP4 to YouTube (Public or Unlisted) / Vimeo / Loom -> test opening the link in **Incognito** -> paste into Devpost!
   - **Gallery Images:** Upload the 5 clean screenshots from Section 6.
3. **Optional Feedback Award (`SUB-13`):** If the hackathon includes the optional Devvit Developer Feedback survey, share concise, constructive feedback from our real build/Playtest findings (e.g., `devvit upload` proxy env behavior, portal `/new` `%3Fstate=` double-encoding quirk, `onAppInstall` UTC date alignment).
4. **Final Logged-Out Audit (`SUB-16`):**
   - Open your **submitted Devpost page**, your **Devvit app URL**, your **Reddit Interactive Post**, and your **demo video** inside a **logged-out Incognito Chrome window**!
   - Verify every single link opens without 404s, paywalls, or private-subreddit errors, and confirm in [`docs/EVIDENCE_LOG.md`](EVIDENCE_LOG.md) and [`README.md`](../README.md) that all URLs match.

---

## 8. Quick Troubleshooting FAQ

| Symptom | Cause | Fix |
|---|---|---|
| Reddit shows **"This community is private"** when testing Incognito | Devvit auto-created `r/mycelium_living_c_dev` as `Private` | Sign in as `u/Dependent_Book_9354` -> open `r/mycelium_living_c_dev` -> **Mod Tools -> Community Type -> Public** |
| **`Weekly vote recorded` (radio buttons disabled)** on `u/Dependent_Book_9354` | Intentional anti-gaming rule: `u/Dependent_Book_9354` already voted once this week (`2026-11-30`) | Sign in with a second real Reddit account (once subreddit is Public) or test on week `2026-12-07` UTC to demonstrate a fresh live vote |
| `Unable to load today's puzzle` (`Daily challenge unavailable for YYYY-MM-DD`) | System UTC date is outside `2026-12-04`..`2026-12-20` | Curated boards are scheduled for `2026-12-04` through `2026-12-20` UTC |
| Theme stays stuck after switching | Check header toggle | Click **`Light Mode` / `Dark Mode`** directly in the MYCELIUM header (`theme.ts` syncs both Inline & Expanded views via `<meta name="color-scheme">` and `localStorage`) |
| `npx devvit ...` prints `TypeError: fetch failed` | Node 20 ignored local HTTP proxy | Run with Node `24.x` and `--use-env-proxy`: `node --use-env-proxy ./node_modules/.bin/devvit <command>` |
| Reddit portal `/new` redirects to `localhost:.../%3Fstate=...?code=...` (`HTTP 401`) | Devvit portal double-encoded `?state=` before `?code=` | In the Chrome address bar, change `/%3Fstate=` to `/?state=` and `?code=` to `&code=`, then press Enter (or read slug via `devvit list apps`) |
| Want to watch live backend API logs during recording | Need live server visibility | Run `devvit logs r/mycelium_living_c_dev -s 15m` in your terminal (`200 OK` traces stream cleanly) |
