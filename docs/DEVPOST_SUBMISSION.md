# MYCELIUM Devpost & Hackathon Submission Package (`Stage 8`)

Use this verified package alongside [README.md](../README.md), [SMOKE_AND_DEMO_GUIDE.md](./SMOKE_AND_DEMO_GUIDE.md), and [EVIDENCE_LOG.md](./EVIDENCE_LOG.md) when submitting on Devpost after live Playtest verification.

---

## 1. Project Title & Tagline (`SUB-08`)

- **Project Name:** `MYCELIUM — The Living Colony`
- **Tagline / Elevator Pitch:** `Build a network that survives the cut.`
- **One-Line Summary:** A daily network-resilience puzzle built for Reddit Interactive Posts where players design single-failure-tolerant graphs and unite once per week to harden their subreddit's shared living colony.

---

## 2. Ready-to-Use Devpost Description (`SUB-09`)

### Inspiration & Problem
Networks often look healthy right up until a single link breaks. **MYCELIUM — The Living Colony** turns graph resilience into a fast daily puzzle native to Reddit feeds, then bridges solo problem-solving into collective subreddit strategy.

### What It Does
1. **Inline Feed & Expanded Play:** Players open today's challenge directly in a Reddit Interactive Post (`splash.html`), connect the colony hub (`S`) to all five critical targets (`T1`–`T5`) within a construction budget, and expand into Full Colony view (`game.html`) for full-width editing, leaderboard comparison, and diagnostics.
2. **Every-Edge Cut Validation:** Pressing **Test the Network** runs an authoritative Hono/TypeScript BFS reachability audit that removes every active edge (seed + player selections) one at a time. When a route breaks, MYCELIUM identifies the exact severed connection and isolated target so the player can add redundancy and re-test.
3. **Server-Verified Ranking:** Verified daily solves are persisted per installation in Devvit Redis and ranked by lowest construction cost, fewest added links, and earliest server timestamp.
4. **Shared Weekly Subreddit Colony:** Once a player solves today's puzzle, they unlock **one authenticated reinforcement vote** per 7-day cycle for their subreddit's own shared colony. A bounded deterministic optimiser (`<= 12` eligible candidates / `<= 4,096` subsets) recomputes the colony configuration under budget and updates the synced **Weekly Stress-Test Report**.
5. **Honest Outcome Reporting:** Accepted contributions clearly distinguish vote tally changes, active graph changes, and real changes in measured vulnerability `V(G)`.

### How We Built It
- **Frontend:** React 19, TypeScript, Vite 8, bespoke adaptive Light & Dark mycology SVG board (`1000x560` viewBox, `light-dark()` + `Light Mode / Dark Mode` header toggle, magnetic node-to-node drag-and-connect beam + snap ring + connection flash, active-edge flow pulses with accessible `Pause pulse` toggle, verified-win spore halo micro-animations, an interactive calm `32s` 6-step animated **How it works** beginner walkthrough player with `0.75x / 1x` speed toggle, plus a dedicated **`guide.html`** Field Manual entrypoint covering every mechanic and linking via `@devvit/web/client` `navigateTo()` to repo docs), WCAG AA contrast tokens across both themes, keyboard navigation (`u`/`r`/`t`/`h`/`Space`/`Escape`), `prefers-reduced-motion`, and `forced-colors` support.
- **Backend:** Hono 4 on `@devvit/web@0.15.6`, installation-namespaced Devvit Redis, strict request validation, UUID idempotency, watched optimistic transactions (optimiser runs cleanly outside Redis transactions), and zero-username privacy isolation (`You` / `Builder #N`).
- **Deterministic Design:** Zero runtime AI/LLM calls and zero external databases; curated challenges (`Dec 4–20, 2026` UTC) plus deterministic post-`2026-12-20` Monday-anchored schedule rotation are verified offline (`reference-solver.ts`).
- **Metric Disclaimer:** `V(G)` measures `(active edge, critical target)` cut vulnerability for gameplay only and is not a real-world infrastructure reliability certification.

---

## 3. Storyboard & Screenshot Capture Checklist (`SUB-04` / `SUB-10`)

Record **real Playtest footage (`< 60` seconds, target `56s`, 1080p H.264 MP4, public visibility)** from a qualifying `< 200`-subscriber public subreddit:
1. `0–8s`: Post in feed + tagline (*"Can your network survive the cut?"*).
2. `8–18s`: Source, 5 critical targets, and budget/par overview.
3. `18–32s`: Fragile solve fails on `e-b-t5` (`Shelter`) -> add redundant `e-a-t5` -> green verified pass.
4. `32–46s`: Propose 1 real weekly vote on `e-a-t5`; show live colony advancing version and lowering measured `V(G)` (keep `"Seeded test starting state"` badge visible if starting from seeded test state).
5. `46–56s`: Synced Weekly Stress-Test Report & closing callout.

Required real screenshots (`SUB-10`):
- Inline post in Reddit feed
- Fragile network failing `e-b-t5` / `Shelter`
- Repaired valid daily solve & leaderboard rank
- Community colony before & after real vote
- Synced Weekly Stress-Test Report

---

## 4. License & Asset Rights Audit (`SUB-11`)

- **Code License:** `BSD-3-Clause` in root [`LICENSE`](../LICENSE) (compatible with hackathon rules and starter copyright notice).
- **Static & Vector Assets:** Verified in [`public/assets/README.md`](../public/assets/README.md) — only original project SVG (`public/favicon.svg`) and inline React icons (`src/client/components/ui/Icons.tsx`). Starter `public/snoo.png` was removed; zero third-party or unlicensed assets present.
- **Dependencies:** `@devvit/web`, `@devvit/start`, `hono`, `react`, `react-dom` plus standard TypeScript/Vite/Tailwind/Vitest dev tooling.

---

## 5. Manual Release, Playtest & Devpost Execution Steps (`DEP-06`–`DEP-12`, `SUB-03`, `SUB-05`–`SUB-07`, `SUB-12`–`SUB-16`)

1. Authenticate CLI & confirm identity (if uploading further code edits; **`mycelium-living-clny@0.0.10`** is already live on **`r/mycelium_living_c_dev`**):
   ```bash
   npx devvit login
   npx devvit whoami
   ```
2. Verify clean release build on Node `>= 24`:
   ```bash
   npm run test:types && npm run lint && npm test && npm run build
   ```
3. Commit release candidate (`git add ... && git commit -m "release: MYCELIUM hackathon candidate"`) and optionally tag (`git tag v1.0.0-rc1`).
4. Upload to Reddit Devvit (**do not run `npx devvit publish`** unless rules explicitly request public review):
   - **Deployed App Listing:** https://developers.reddit.com/apps/mycelium-living-clny (`mycelium-living-clny@0.0.10`)
   - **Deployed Playtest Subreddit:** https://www.reddit.com/r/mycelium_living_c_dev *(ensure Community Type is set to **Public** under Mod Tools before judging)*
   - **Live Interactive Post:** https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/
5. Open the live post from a non-team / logged-out browser (`mobile app`, `mobile web`, `desktop web`) to verify unrestricted judge access (`TEST-09`, `DEP-12`).
6. Capture `< 60s` footage + screenshots (see [TEAMMATE_GUIDE_AND_DEMO_SCRIPT.md](./TEAMMATE_GUIDE_AND_DEMO_SCRIPT.md)), confirm [EVIDENCE_LOG.md](./EVIDENCE_LOG.md) and [README.md](../README.md) URLs/team names, and complete Devpost + optional Developer Feedback submission (`SUB-12`–`SUB-16`).
