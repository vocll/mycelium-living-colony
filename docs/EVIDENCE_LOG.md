# MYCELIUM Actual-State Evidence Log (`DEMO-11`)

## Verified Deterministic Engine & Full-Stack Run (`RedisMock` + Hono + React 19)
- **Test Date (UTC):** `2026-12-05`
- **Challenge ID:** `daily-2026-12-05` (`parCost: 10`, `individualBudget: 10`)
- **Weekly Universe:** `universe-2026-11-30-demo-01` (`weekId: 2026-11-30`, `communityBudget: 9`)
- **Pre-Vote Colony State:** `version: 1`, `selectedEdgeIds: []`, `vulnerability: 2` (`e-b-t4` -> `T4`, `e-b-t5` -> `T5`), `seededState: true` (`"Seeded test starting state"`), `fakePlayersSeeded: 0`
- **Action Executed:** Authentic verified solution (`totalCost: 10`, `selectedEdgeIds: [...DEMO_VALID_SELECTION]`), followed by 1 authenticated vote on `e-a-t5`
- **Post-Vote Colony State:** `version: 2`, `selectedEdgeIds: ["e-a-t5"]`, `supportCounts["e-a-t5"]: 1`, `vulnerability: 1` (single remaining cut: `e-b-t4` -> `T4`), `stressReport.colonyVersion: 2` (`Report Synced`)
- **Verification Files:** `tests/full-stack.integration.test.tsx`, `src/server/services/demo-seed-service.test.ts`
- **Automated Gate (`v0.0.5` Release):** `37` test files / `114` tests passing (`vitest run`), `npm run test:types` (`0` errors), `npm run lint` (`0` errors), `npm run build` (`209ms`)

## Live Reddit Playtest Run Log (`DEV-04` / `DEMO-07`)
- **App Slug / Version:** `mycelium-living-clny` (`0.0.5` live on Playtest subreddit — https://developers.reddit.com/apps/mycelium-living-clny)
- **Playtest Subreddit:** https://www.reddit.com/r/mycelium_living_c_dev (`r/mycelium_living_c_dev` — currently `Private`; switch to `Public` before external judging)
- **Live Interactive Post URL:** https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/
- **Authorized Test Account Reference:** `u/Dependent_Book_9354` *(credentials stored outside repo in user CLI token store)*
- **Playtest Observations:**
  - `v0.0.1` caught `2026-12-04` UTC offset -> added `daily-2026-12-04` in `v0.0.2`; `v0.0.3` collapsed inline guide by default and removed duplicate inner `Hide guide` button.
  - **TEST-01–TEST-05 (Daily Flow & Persistence, `2026-12-05` UTC):** `9 / 10` fragile selection caught `e-b-t5 -> Shelter (T5)` (`4` HTTP `200`s cleanly); `10 / 10` with `e-a-t5` passed `Resilient Network Verified`; submitted `Saved Best: 10 (#1)` & `Daily Leaderboard` row `#1 | You | 10 | 13`; hard reload restored saved result & selections in both Inline and Expanded views.
  - **TEST-06–TEST-08 & TEST-11 (Live Weekly Colony Vote):** Pre-vote `Colony v1` (`selectedEdgeIds: []`, `0` votes, `Vulnerability V = 2`, `Report v1`) -> voted `e-a-t5` (`North Relay ↔ Shelter`) -> Post-vote **`Colony v2`**, `selectedEdgeIds: ["e-a-t5"]`, `supportCounts["e-a-t5"]: 1`, **`Vulnerability V = 1`** (`e-b-t4 -> T4` remaining), **`Report v2` (`Report Synced`)**, duplicate vote inputs locked cleanly.
  - **TEST-12 & v0.0.4 Polish Verification (`390x844` + Light/Dark Theme Switch):** Confirmed adaptive Light/Dark toggle (`light-dark()` + `<meta name="color-scheme">`) switches Inline (`splash.html`), Expanded (`game.html`), buttons, and SVG network colors and persists across view transitions; reloaded Inline View benchmark detail now displays `"Matches today’s best cost (10)."`; `390x844` Stress-Test Report table & Leaderboard cells render with clean padding and zero clipping; `0` failed requests and `0` runtime JS errors.
  - **`v0.0.5` Live Verification (`2026-12-06` UTC — Date Rotation Fallback + Flow Pulses & Win Rings):** Uploaded `v0.0.5` and upgraded `r/mycelium_living_c_dev`. Verified `0-0-5-webview.devvit.net` live on `daily-2026-12-06` (`Par Cost: 8`, `Max Budget: 10`), `Pause pulse` / `Play pulse` toggle, `8 / 10` solved graph (`d06-a-t1`, `d06-t1-t2`, `d06-b-t2`, `d06-a-t3`, `d06-t3-t4`, `d06-b-t4`, `d06-a-t5`, `d06-b-t5`) passing `POST /api/game/validate` (`200 OK`, `"Resilient Network Verified"`, `"Matches daily par (8)"` without submitting to keep `2026-12-06` leaderboard clean for demo capture), pulsing flow filaments across active edges + outer verified rings on Hub & Targets in both Dark and Light Modes, `0` failed MYCELIUM network requests, and `0` runtime JS errors. Remaining external action: switch `r/mycelium_living_c_dev` from `Private` to `Public` before judging (`DEP-10`/`DEP-12`).
