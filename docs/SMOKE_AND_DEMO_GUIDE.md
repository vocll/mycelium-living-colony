# MYCELIUM Smoke Verification & Demo Guide (`Stage 7`)

## 1. Two-Minute Playtest Smoke Procedure (`TEST-13`)
1. Run pre-upload checks locally:
   `npm run test:types && npm run lint && npm test && npm run build`
2. Open the test post in your qualifying test subreddit (`< 200` members) via `npx devvit playtest <SUBREDDIT>`.
3. Verify **Inline Feed View (`TEST-01`)**: hub (`S`), 5 targets (`T1`–`T5`), budget `0 / 10`, par `10`, and `"Open Full Colony"` button render cleanly without horizontal overflow.
4. Click `"Open Full Colony"` to enter **Expanded View**.
5. Build the fragile 9-edge selection (`A/B` to `T1`–`T4` plus `B–T5`, cost `9`) and trigger **"Test the Network"** (`TEST-02`): verify server highlights `e-b-t5` and `Shelter (T5)`.
6. Add backup link `A–T5` (cost `10`) and re-run **"Test the Network"** (`TEST-03`): verify green resilient banner (`V = 0` for personal solve).
7. Click **"Submit Verified Solution"** while signed in (`TEST-04`): verify saved score `10`, rank `#1`, and `Leaderboard` `"You"` row; refresh browser to verify `GET /api/game/result` reload persistence (`TEST-05`).
8. Propose one weekly reinforcement (`A–T5` / `e-a-t5`) (`TEST-06`–`TEST-08`): verify `Colony v1 -> v2`, `Vulnerability V = 2 -> 1`, `Report v2` sync, and duplicate attempt (`409` notice / locked vote badge).
9. Open an incognito / logged-out session (`TEST-09`): verify solving & validation work freely while save/contribute prompt sign-in without losing selections.

## 2. Five-Minute Judge Script
- **0:00–0:20:** Show live post in feed (`"Build a network that survives the cut."`). Highlight source, targets, and par `10`.
- **0:20–1:10:** Connect all 5 targets at cost `9` -> run `"Test the Network"` -> show server catching single-point failure (`e-b-t5` severing Shelter `T5`).
- **1:10–2:00:** Add `e-a-t5` redundant backup -> re-test -> server verifies all single-edge failures survive within budget `10`.
- **2:00–3:00:** Submit verified daily solution (`Rank #1`), reload to show persistence, then unlock weekly colony vote.
- **3:00–4:00:** Submit 1 genuine vote for `e-a-t5`; show colony advancing version cleanly and dropping measured vulnerability `V(G)`.
- **4:00–5:00:** Inspect Weekly Stress-Test Report (`Report v2` synced with live colony) and Read-Only Colony Diagnostics (`mycelium:v2` subreddit namespace).

## 3. Under-60s Video Storyboard (`56s`)
- `0–8s`: MYCELIUM hook + tagline.
- `8–18s`: Source, 5 critical targets, par `10` budget.
- `18–32s`: Cut failure on `e-b-t5` disconnecting `T5` -> add `e-a-t5` -> server pass.
- `32–46s`: Weekly colony proposal on `e-a-t5`, before/after version & `V(G)` change (keep `"Seeded test starting state"` visible if seeded).
- `46–56s`: Synced stress-test report & closing callout.

## 4. Fallback Rule
- Never simulate fake users or fake leaderboard data. If Playtest footage uses a pre-captured real test run, prominently label it **`"Recorded test demonstration"`** and keep the matching unedited evidence entry in `docs/EVIDENCE_LOG.md`.
