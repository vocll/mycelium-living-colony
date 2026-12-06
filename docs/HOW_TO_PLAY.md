# MYCELIUM — Detailed Step-by-Step How to Play Guide

> **Tagline:** *Build a network that survives the cut.*  
> **Play Live on Reddit:** https://www.reddit.com/r/mycelium_living_c_dev/comments/1yd0mcu/mycelium_build_a_network_that_survives_the_cut/  
> **In-Game Reference:** Click **`Full Guide`** in the game header (or inside **`How it works`**) to open the built-in Field Manual right inside Reddit.  
> **Related Docs:** [`DEVELOPER_GUIDE.md`](DEVELOPER_GUIDE.md) · [`TEAMMATE_GUIDE_AND_DEMO_SCRIPT.md`](TEAMMATE_GUIDE_AND_DEMO_SCRIPT.md) · [`DEVPOST_SUBMISSION.md`](DEVPOST_SUBMISSION.md) · [`README.md`](../README.md)

---

## What Is MYCELIUM?

**MYCELIUM — The Living Colony** is a daily network-resilience puzzle built inside Reddit Interactive Posts, paired with a weekly cooperative subreddit colony.

Most graph puzzles only ask: *"Can you connect every point?"*  
MYCELIUM asks a harder question: ***"If any single link in your network snaps, can every critical destination still stay connected to the Hub?"***

You can play and test networks in **Inline Feed View** (right inside your Reddit feed, even while signed out) and open **Expanded Colony** view to save ranked daily solves, vote once per week on your subreddit’s shared living colony, and inspect the weekly cut-failure report.

---

## Step 1: Read the Board (Shapes, Lines & Badges)

When the post loads, you see the **Daily Network Challenge** board (`UTC YYYY-MM-DD`, `Week`, `Par Cost`, and `Max Budget`).

### Node Shapes (What Each Building Does)
| Visual Shape | Node Role | Meaning |
|---|---|---|
| **Hexagon** (`S`) | **Source Hub** | Origin of the network (e.g., *Colony Hub*, *Spore Core*, or *Heartwood*). Every path starts here. |
| **Circle** (`A`, `B`, `C`) | **Relay Node** | Intermediate junction connecting the hub toward targets (e.g., *North Relay*, *South Relay*, *Moss Bridge*). |
| **Diamond** (`T1`–`T5`) | **Critical Target** | Essential colony sites (e.g., *Clinic*, *Library*, *Workshop*, *Garden*, *Shelter*). **All 5 must survive!** |
| **Dashed Diamond with `!`** | **Disconnected Target** | Shown after a failed test to highlight exactly which target lost reachability. |

### Line Styles & Cost Badges
- **Solid base line (`Base`):** Mandatory pre-built seed connections (`cost 0` on daily puzzles). They are already active and cannot be toggled off — **and yes, `Base` links are also cut-tested!**
- **Dashed muted line (`1` or `2`):** Available candidate connection you can add for that cost (`1` or `2` budget points).
- **Solid primary-highlighted line:** Active link you selected in your current network.
- **Dashed red line (`X 1` / `X 2`):** The exact single-edge cut that broke the network when you ran **Test the Network**.
- **Secondary-highlighted colony line (`1 · Nv`):** Active community reinforcement in the **Weekly Subreddit Colony** graph, showing vote support (`Nv`).

---

## Step 2: Master the 3 Core Rules

1. **Connect All 5 Critical Targets (`T1–T5`):**  
   Every diamond target must be reachable from the **Source Hub (`S`)** through active links.
2. **Stay Within `Max Budget` (and Aim for `Par Cost`):**  
   Every candidate link shows a cost (`1` or `2`). Look at the **`Budget Used: X / Max`** bar:
   - Your total cost equals `Base` seed costs (`0` on daily puzzles) plus all selected candidate links.
   - If clicking a link would push you above `Max Budget`, MYCELIUM blocks the addition with a notice (`exceeds your budget... Remove an existing link first`) so you never accidentally go over budget locally.
   - Reaching or beating **`Par Cost`** earns the badge **`At or better than daily par`** once submitted.
3. **Survive Every Single-Edge Cut:**  
   When you click **`Test the Network`**, our server runs a BFS reachability check after removing **each active link (`Base` + your selected links), one at a time**.
   - **Rule of thumb:** A single path to a target is *always* fragile. Every target needs **at least two independent paths** back to the Hub so that losing any one cable, bridge, or relay link leaves an alternate route intact.

---

## Step 3: Controls (Mouse, Touch & Keyboard Shortcuts)

You can build and edit your network using whichever input feels fastest:

### 3 Ways to Add or Remove a Candidate Link
1. **Direct Link Click / Tap:** Click or tap directly on any dashed candidate line or its cost badge (`1` / `2`) to toggle it on or off.
2. **Two-Node Tap / Click:**
   - Click or tap the first node (a dashed focus ring appears around it).
   - Click or tap the second node to toggle the link between them (clicking the same node twice cancels selection; clicking an invalid pair announces `"That connection is not available in today's challenge."`).
3. **Pointer Drag-to-Connect:** Press down on a node (a dashed grab halo highlights it and candidate neighbors show subtle dashed drop rings), drag smoothly toward a neighboring node (an animated glowing beam tracks your cursor, snaps magnetically onto the nearest valid target with a pulsing snap ring, and previews **`+1`** / **`+2`** / **`Remove`**), and release to toggle the link cleanly with a connection flash.

### Toolbar Buttons & Global Keyboard Shortcuts
*(Global shortcuts activate whenever focus is outside text inputs.)*

| Key | Button Equivalent | Action |
|---|---|---|
| **`Arrow` keys** | — | Move focus from node to node on the board |
| **`Enter` / `Space`** | Click node | Select focused node; press again on a second node to toggle connection |
| **`Esc`** | Close guide / Cancel | Clear selected node, cancel drag, or close **`How MYCELIUM Works`** |
| **`U`** | **`Undo`** | Step backward one edge toggle |
| **`R`** | **`Reset`** | Clear all your selected candidate links back to `Base` links |
| **`T`** | **`Test the Network`** | Send your current graph to the server for single-edge cut verification |
| **`H`** | **`How it works`** | Open or close the animated **`How MYCELIUM Works`** walkthrough player *(supports `Space` play/pause, timeline scrubber, step dots, and `Arrow` step navigation)* |

You can also click **`Light Mode` / `Dark Mode`** in the top header at any time; your theme choice persists across both Inline Feed View and Expanded Colony view. Below the graph legend, **`Pause pulse`** / **`Play pulse`** lets you pause or resume the animated edge-flow pulses anytime.

---

## Step 4: Guided Walkthrough Example (`2026-12-05` Board)

Try this exact sequence to see how a "looks connected" network fails — and how one backup edge fixes it:

1. **Inspect the `Base` links (`cost 0`):**  
   `Colony Hub (S) — North Relay (A)`, `Colony Hub (S) — South Relay (B)`, and `North Relay (A) — South Relay (B)` are already solid (`0 / 10` used).
2. **Build a Fragile Network (`9 / 10`):**  
   Toggle on these 9 edges (each costs `1`):
   - `A — T1` (`Clinic`) and `B — T1`
   - `A — T2` (`Library`) and `B — T2`
   - `A — T3` (`Workshop`) and `B — T3`
   - `A — T4` (`Garden`) and `B — T4`
   - `B — T5` (`Shelter`, edge `e-b-t5`)
   
   Notice all 5 targets are connected to the Hub! Now press **`T`** or click **`Test the Network`**.
3. **See the Cut Failure (`Cut Vulnerability Found`):**  
   The status panel turns red with **`Cut Vulnerability Found`** (`Server Cost: 9 / 10`):
   > *"Connection `e-b-t5` was removed. Shelter can no longer be reached."*
   
   On the board, `e-b-t5` turns dashed red (`X 1`) and the **`Shelter (T5)`** diamond switches to **`!`**. Even though `T1–T4` had dual routes, `Shelter` depended completely on one link.
4. **Repair with Redundancy (`10 / 10`):**  
   Connect **`North Relay (A) — Shelter (T5)`** (`e-a-t5`, cost `1`). Your bar now reads **`Budget Used: 10 / 10 · 0 remaining · 10 chosen · Par 10`**.
5. **Re-Test & Verify (`Resilient Network Verified`):**  
   Click **`Test the Network`** (`T`). Every active link passes single-edge removal! The banner turns green (**`Resilient Network Verified`**):
   > *"Network verified. Every critical destination remained reachable during every tested single-connection failure."*

---

## Step 5: Pro Strategy Tips (How to Hit or Beat `Par Cost`)

On several daily boards (`2026-12-04`, `2026-12-06`, and Week 2/Week 3 boards), **`Par Cost` is lower than `Max Budget`** (`8` vs `10`, or `9` vs `11`)! Here is how top players minimize cost:

1. **Use Target-to-Target Bridges Instead of Expensive Direct Relay Links:**  
   Look at **`2026-12-06`** (`Par Cost: 8`, `Max Budget: 10`):
   - `A — T1` costs `1`, while `B — T1` costs `2`.
   - `B — T2` costs `1`, while `A — T2` costs `2`.
   - Wiring `T1` and `T2` separately to both relays costs `1 + 2 + 2 + 1 = 6`.
   - Instead, wire **`A — T1` (`1`) + `T1 — T2` (`1`) + `B — T2` (`1`) = cost `3`**!
   - Why does that survive every cut?
     - Cut `A — T1`: `T1` reaches `S` via `T1 -> T2 -> B -> S`.
     - Cut `T1 — T2`: `T1` reaches `S` via `A`, and `T2` reaches `S` via `B`.
     - Cut `B — T2`: `T2` reaches `S` via `T2 -> T1 -> A -> S`.
     - Cut `Base S — A` (when `A — B` isn't a seed link!): `T1` still reaches `S` via `T1 -> T2 -> B -> S`!
2. **Never Depend Solely on One Base Relay (`S—A` or `S—B`):**  
   Some days (like Dec 4 & Dec 6) only give `S—A` and `S—B` as `Base` edges with **no free `A—B` link**. Remember the server tests cutting `S—A` too! If `T1` and `T2` only connect to `A`, cutting `S—A` drops both of them at once. Always ensure loops cross between **distinct upstream relays** (`A`, `B`, `C`).
3. **Check Cost `2` Edges Before Placing:**  
   Look closely at cost badges on each dashed edge. Swapping one cost-`2` backup for a cost-`1` bridge edge (`T1—T2` or `T3—T4`) often saves 2–3 budget points cleanly.

---

## Step 6: Save Your Score & Climb the Daily Leaderboard

Once **`Resilient Network Verified`** is green:

1. Click **`Submit Verified Solution`** in the **`Verified Result & Score Save`** panel.
   - **Signed-in Redditors:** Saves your verified solution to the subreddit’s Redis store, flashes a confirmation toast, shows your `Saved Cost`, `Par Target`, `Your Rank`, `Daily Best`, and updates **`Daily Leaderboard`**.
   - **Signed-out / Anonymous Guests (`401`):** MYCELIUM displays a non-blocking prompt (`Sign in to Reddit to save your verified daily score...`) and **keeps your verified graph intact** so you don't lose work.
2. **How Leaderboard Ranking Works (`Cost` -> `Links` -> `Time`):**
   - **1st:** Lowest **Total Cost**
   - **2nd:** Fewest **Links** (seed edges + selected edges)
   - **3rd:** Earliest **Server Submission Timestamp**
   - *Resubmitting the exact same cost and link count keeps your earlier timestamp* so you never hurt your tie-breaker; only strictly lower cost or fewer links replaces your saved score.
   - Public rows display only `You` and anonymized labels (`Builder #N`) — raw Reddit usernames/IDs are never published on the board.

---

## Step 7: Open Full Colony, Cast Your Weekly Vote & Inspect the Stress Report

Click **`Open Full Colony`** (in the top header) or **`Expand Colony & Leaderboard`** (bottom of Inline Feed View) to unlock the full cooperative workspace. Use the top jump links (`Daily Puzzle`, `Weekly Colony`, `Leaderboard`, `Stress Report`) to navigate smoothly.

### A. Weekly Subreddit Colony (Cooperative Mode)
Every subreddit running MYCELIUM maintains its own isolated shared weekly colony:

1. **Unlock Your Vote:** Saving at least one verified daily solve during the week changes your status badge from **`Verify daily puzzle first`** to **`1 vote unlocked`**.
2. **Review Candidate Links:** Inspect the read-only **Weekly Colony Network** graph (`Colony vN`, **`Vulnerability V(G)`**, total community votes, and currently active reinforcements).
3. **Propose a Reinforcement:** Under **`Propose Weekly Reinforcement`**, select one radio option (for example, `North Relay <-> Shelter (e-a-t5, cost 1)`) and click **`Contribute Weekly Vote`**.
4. **Understand Honest Outcome Feedback:**
   Because the subreddit colony shares a fixed **`communityBudget` (`9`)**, a bounded deterministic optimizer on the server evaluates candidate combinations against community votes to minimize `V(G)`:
   - **`Colony vulnerability decreased`:** Adding your backed link entered the active colony and genuinely lowered `V(G)` (for example `V = 2 -> 1`).
   - **`Active colony graph updated`:** Changed the active edge configuration while keeping `V(G)` constant.
   - **`Support count recorded`:** Incremented votes (`+1`) for that edge, while the active graph and `V(G)` stayed unchanged.
5. **One Vote Per User Per Week:** Once recorded (`Weekly vote recorded`), duplicate votes are locked until the next UTC week begins (**Monday 00:00 UTC**).

### B. Weekly Stress-Test Report & Diagnostics
Scroll to **`Weekly Stress-Test Report`** right below the leaderboard:
- **`V(G)` Badge & Summary:** Shows how many `(single-edge cut, disconnected target)` failures remain (for example, `V = 1` if `e-b-t4` still isolates `T4`).
- **Failure Table (`Removed Edge` / `Disconnected Targets`):** Click **`Inspect`** on any row to display the exact failure scenario box explaining which targets break and which targets stay protected—helping your subreddit coordinate next week's votes!
- **Version Sync (`Report vN` vs `Stale`):** After voting in the Weekly Colony, verify the report badge matches the live colony version (`Report vN`). If you ever see **`Stale v...`**, click **`Sync Latest Version`** to re-fetch fresh results.
- **`Colony Diagnostics (Read-Only)`:** Expandable footer drawer confirming `mycelium:v2` subreddit namespace isolation, `Live subreddit state` origin, vote count, TTL retention (`14d/30d TTL`), and `Report Synced` status.

> *Note on `V(G)`:* As disclosed below the simulation and stress report, `V(G)` is a single-edge reachability puzzle metric for this game — not a real-world infrastructure engineering rating.

---

## Daily & Weekly Schedule (`2026-12-04` – `2026-12-20` UTC)

| UTC Dates | Weekly Universe (`Week ID`) | Hub / Targets Theme | Daily Budget (`Par`) |
|---|---|---|---|
| **Dec 4 – Dec 6, 2026** | `2026-11-30` | Colony Hub / North & South Relays -> Clinic, Library, Workshop, Garden, Shelter | Budget `10` (Par `8` on Dec 4 & Dec 6; Par `10` on Dec 5) |
| **Dec 7 – Dec 13, 2026** | `2026-12-07` | Spore Core / Canopy, Root, Moss Bridge -> Seed Vault, Water Well, Greenhouse, Archive, Beacon | Budget `10–11` (Par `8–9`) |
| **Dec 14 – Dec 20, 2026** | `2026-12-14` | Heartwood / West & East Trunks -> Infirmary, Foundry, Granary, Observatory, Sanctuary | Budget `11` (Par `8` or `10`) |

All dates switch automatically at **00:00 UTC**, giving every builder a clean daily board each UTC day and a fresh cooperative weekly vote each Monday UTC. Past **`2026-12-20` UTC**, boards and Monday-anchored weekly colonies rotate deterministically across the Week 2 and Week 3 curated templates indefinitely.
