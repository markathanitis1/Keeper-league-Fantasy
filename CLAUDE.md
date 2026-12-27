# Sippy Cup HQ (formerly Howes It Going HQ): project notes

Read this first in any new session. It holds everything agreed with Mark (the owner) so work can pick up where it left off.

## What this is

A draft and keeper helper for **The Sippy Cup**, a 12-team AFL Fantasy keeper league. Mark coaches **"Hugo Boss"** (renamed from "Howes it going" in Dec 2026; `RENAMED` in `src/engine/types.ts` maps the old name in saved data, backups and league CSV uploads to the new one, and `league.json`/`data/order192.json` use the new name).

- Live site: https://markathanitis1.github.io/Keeper-league-Fantasy/
- Repo: `markathanitis1/Keeper-league-Fantasy` (public, at Mark's choice; he's fine with everything in it being visible).
- **Workflow: commit and push straight to `main`. No pull requests.** Each push builds and deploys via `.github/workflows/deploy.yml` (Pages source: GitHub Actions). It takes about a minute. Check the run with `gh run list -R markathanitis1/Keeper-league-Fantasy`.
- Earlier version: a single-file Claude artifact, "Howes It Going HQ" (https://claude.ai/artifact/URbGVRoEJpm8HntLVbAvzr). A copy is in `archive/claude-artifact-v1.html`. Its backups can be restored in the new site.

## League rules

From the league app's settings screens (sent Dec 2026):

- **Scoring:** standard AFL Fantasy points. Kick 3, handball 2, mark 3, hitout 1, tackle 4, free for 1, free against −3, goal 6, behind 1. **No captains.**
  - TOG threshold 25%: a player under 25% time on ground is treated as not playing.
  - **Emergency loopholing on:** emergencies can cover empty lineup slots.
- **Lineup:** 22 on field (6 DEF, 8 MID, 1 RUC, 6 FWD, 1 UTL). 4 emergencies (one each DEF/MID/RUC/FWD, none for UTL).
- **Squad: 30 players** (22 starters, 4 emergencies, 4 bench) plus 1 rookie-list spot. The league changed it from 32; `LIST = 30` in `src/engine/types.ts`.
- **Lists:** no injury list, no veteran list, no key positions, no custom positions.
- **Keepers: minimum 10, maximum 17 each year.** Only a player who'd make your 17 keepers carries value past this season.
- **Pick trading** is enabled (future picks tradeable until 2027).
- **Positions:**
  - 13 recommended extra DPPs added.
  - **Triple-position players allowed.**
  - In-season changes on the industry schedule, every 6 weeks (treated as after rounds 5, 11 and 17).
- **Transactions:**
  - Drops allowed; unlimited acquisitions (season and week).
  - Moves process at 5:00pm AEDT.
  - Trades are reviewed by the commissioner, with a 1-day duration. **Trade deadline: 11 July 2027, 11:59pm.**
  - Waivers: rolling list, 1-day duration, no weekly reset, waivers apply on lockout, no waivers post-season.
- **Finals:** to be set once the draft is complete.
- **Award:** The Sippy Cup Medal (3 votes, weighted voting).
  - Rookie-list eligibility: 2 seasons or fewer and 25 career games or fewer.
  - A rookie-list player must be promoted before he can play.
- Byes: best 14 of 22 count.
- Ladder ties are broken by percentage.
- Positions change after rounds 5, 11 and 17.
- 2026 national draft season. The league draft is 16 rounds × 12 = 192 picks, with traded picks, so the order is a full list of 192 (`data/order192.json`, also `order` in `league.json`).
- Tasmania (TAS) players project 0 for 2027; their first season is 2028.

## Mark's preferences

- **Strategy: "balanced, leaning towards contending"** (mode `lean`).
- Consider each list's average age.
- **Forwards are at a premium**, and dual MID/FWD players are valuable. Forwards get ×0.9 and dual-position players ×0.93 on the draft score; lower is better.
- Sam Swadling is promoted from the rookie list and counts in the 22.
- Untouchable: Lachie Ash, Sam Swadling, Hugo Garcia, Lachlan McAndrew, Zac Bailey, Dyson Sharp, Trent Rivers, Jaspa Fletcher.
- Tradeable at evens: Jordan De Goey, Kane Farrell, Logan Evans, Ollie Hollands.
- Gut calls, seeded in `src/store.ts` → `seed()`:
  - **Goes early:** Cody Walker, Ethan Drever, Heath Mellody, Dougie Cochrane.
  - **Might go early:** Caylen Murray, Ethan Matthews.
  - **Will Setterfield −10:** Essendon going young.
  - **Luke Pedlar +16:** Port forward role, +13 to +20.
  - **Nick Watson −5:** Mark isn't sold on his scoring rising much; prefers Curtis (seed round 2, `seeded: 2`).
  - **Tom Powell, Cooper Lord:** watch, roles up in the air (note only, seed round 3).
  - **Jai Serong (`temp`):** late CBA and scoring spike came with Sydney outs, won't hold. `Gut.temp` drops the centre-bounce bonus, judges form on 0.5·avg + 0.5·L10, adds 0.3 risk (seed round 5).
  - **Mitch Edwards:** note, Rowan Marshall now at Geelong. Shortlist seeded with Peter Wright (round 4) and Flynn Riley (round 5) as back-up rucks; round 6 adds Kai Lohmann, Cooper Trembath, Billy Dowling and Matt Flynn (from the draft plan using Mark's breakout tracker); round 7 adds Cooper Hynes and Roan Steele. **Round 8 (`seeded: 8`):** Mark's 34-player shortlist ranked by target pick (`RANKED` in store.ts; `S.tgt` labels shown as "Target: …" on the Shortlist page), Roan Steele +5 ("looks good on the track"). Cooper Trembath is off the shortlist at Mark's request (not seeded on fresh devices).
  - **Callum Mills:** injured, out for 2027 (projects 0; 2028–29 still count for keeper value).
- Players missing from Mark's personal rankings file (draftees, and the unranked tail past rank 457) keep their score from the other three sources. They are not penalised.
- **Wants stability and consistency** (Dec 2026): `stab` setting, default 60%.
- Wants it visually appealing, with stats to back every call. Plain-English labels.

## How data updates work

1. **In the app:** More → Update the data. It accepts three CSV types and detects which is which in `src/engine/imports.ts` → `readCSV`:
   - **League player export:** has `owner` and `projAvg` columns, plus `name`, `team`, `position`, `age`, `careerGames`, `seasons`, `avgPts`, `L5`, `L3`, `L1`, `games`, `TOG%`.
   - **Centre bounce rounds:** `Player`, `Club`, round columns and `Season Avg`.
   - **Kick-in rounds:** `Player`, `Club`, round columns and `Average`.

   These uploads are saved only on that device. On a device, an upload overrides the base data until "Use original" is pressed.
2. **Via Claude:** when Mark sends a file in chat, merge it into `public/league.json` (the base data every device loads), then commit and push. That's how data reaches every device. If it's a new kind of data, add fields to `RawPlayer` in `src/engine/types.ts` and use them.
3. **Gut calls:** set on any player card ("Your call"), or added to `seed()` for everyone. Bump `seeded` handling if new seeds must apply to existing devices. `seed()` runs round-1 calls when `state.seeded < 1`, and later rounds when `< 2`; add a new round with a higher number.

Picks, shortlist, gut calls and settings live in each browser's localStorage (`hq-state-v1`, `hq-imports-v1`). Backup and restore move them between devices.

## Data: `public/league.json`

`{ players: RawPlayer[], order: string[192], coach: {team: coach} }`. 791 players. Short keys:

- `n` name, `c` club, `p` position (`MID/FWD` for dual), `o` owner team (blank means free agent), `a` age, `cg` career games, `s` seasons.
- `pj` league-site projection, `av` 2026 avg, `l5`/`l3`/`l1` last 5/3/1, `g` 2026 games, `tog` time on ground %.
- `cr` community rank, `er` expert rank (board), `kb`/`kc`/`kx`/`ks` personal ranks (balanced/contend/rebuild/single-season).
- `cba` centre bounce % season, `cba6` last 6, `cbaE` early, `cbaR` per round; `ki`/`ki6` kick-ins season/last 6.
- `old` previous club (changed clubs), `rk` on a rookie list.
- `dp` 2026 draft pick, `dt` draftee tags, `ds` draftee summary, `dc` draftee comps [comp, games, avg] (from the Draftee Guide PDF, which is not stored here as it's a paid guide).
- `a25`/`a24` 2025/2024 avg, `l10` last 10, `h1`/`h2` halves, `adj` adjusted avg, `kpos` the rankings file's position when it differs.

There are no game-by-game scores yet. If Mark supplies round-by-round scores, add them; they'd unlock a real per-game chart and in-season form.

Original source files are not in the repo (it is public); ask Mark to re-send them if a rebuild is needed. Python build scripts are in `tools/`: `prep.py` builds `league.json`, `draftees.py` parses the guide, `kr.py` merges the personal rankings. They were written for the original upload filenames, so adjust paths before rerunning. Check for name clashes when matching by short name: the Chad/Corey Warner bug came from that.

## The model (`src/engine/model.ts`)

- **Our projection** (`ourParts`):
  - Form = 0.5·avg + 0.3·L5 + 0.2·L3, weighted by w = min(games, 14)/14.
  - The rest comes from a fallback: 0.6·site + 0.4·prior if career games ≥ 10, where prior = 0.75·a25 + 0.25·a24; otherwise the site projection.
  - Plus an age curve `grow(a)·0.6`.
  - Plus a centre-bounce change for mids: (cba6 − cba)·0.12, capped −4 to +5, skipped for club changers.
  - Plus a kick-in change for defenders: (ki6 − ki)·1.5, capped −3 to +4.
  - Plus draftee tags (Early Impact +3, Senior Experience +1.5, Ball Magnet +1.5, Injury −3).
- **2027 projection** = site% · pj + (1 − site%) · ours + gut adjustment. Site trust defaults to 50%.
- **Keeper value (KV)**:
  - 3-year value over replacement (the 12×starters-th player at his best position), with each year floored at −15.
  - Discounted by mode: contend [1, .4, .2], lean [1, .55, .35], balanced [1, .7, .5], rebuild [.6, .9, .9].
- **Draft score**:
  - A geometric blend of KV rank (35), expert (25, default 450), community (15, default 800) and personal (25, chosen by mode).
  - Then forward ×0.9 and dual-position ×0.93.
  - "Board rank" in the UI is the rank among players still available.
- **Stability** (`steadiness` in model.ts): risk 0–1 from 2026 games (<15), swing from 2025 (drops full, rises half), last-5 drop, centre-bounce fall, TOG <72; rookies under 20 career games 0.45 (proj < 70), 0.25 (70–78), 0.1 (78+), since Mark won't chase a rookie unless his average is really good. Draft score × (1 + stab/100 · 0.6 · risk). Tags: "Up and down" (risk ≥ 0.5, has played), "Steady" (≤ 0.12, 18+ games).
- **Breakouts** (`breakout`, `isBreakout`): seasons 1–4 (Mark: use only our own finder, not his external breakout tracker), 15+ career games, age ≤ 25. Signs: up on 2025, second half > first, hot recent form, centre bounces or kick-ins up, site projects above his average. Tagged and filterable (Draft board → "Breakouts (years 1–4)") when score ≥ 30 and proj ≥ 55. Board also has a "Steady scorers" filter.
- **Lineups:** exact min-cost-flow solver (`solve`), with tie-breaks that put dual-position players at FWD first.
- **Mock draft** (`analysis.ts` → `simulate`): each team takes the best available, adjusted for open spots, list age and gut calls. Teams with full lists pass.
- **Insight** (`insight.ts`):
  - the projection breakdown (`explain`)
  - the likely range (`range`, a heuristic from score spread, games and age; labelled as an estimate)
  - position percentiles
  - tiers (a new tier at a 1.5-point gap or 4-point width)
  - the pick plan and team windows (2027–29 best 22 after the mock)
  - the keeper line (`keeperLine`): a team's best 17 by keeper value after the mock; shown on player cards, in the trade lab and on the lineup page

## Checks after changes

Run `npm run build`, then `npx vite preview`. Check with Playwright at 390px and 1400px:

- no page errors
- Mark's best 22 = **1404** (pre-draft); with 30-player squads Mark has 22 picks for 14 spots (8 spare)
- top recommendations: Walker, Drever, Mellody, Hall-Kahan
- the mock has Mark taking **Tim Kelly, Watson, Lachie Schultz** at picks 10–12 (Curtis goes at 9; all Dec 2026 calls, stability 60%, rookie rule)
- Pedlar projects **68**, Mills projects 0

These change once real picks or new data go in; update this list when they do.

## Code map

- Teams page has an **Average age table** (now and after the predicted draft, with 23-and-under and 29-and-over counts).
- **Players page** (`#/players`, `Players.tsx`): every player, searchable by name, club or fantasy team; filter by position and team (free agents, on a team, drafted this year, any team); sortable key stats (proj, 2026/2025 avg, last 5, games, TOG, CBA, kick-ins, KV, stability, draft rank). Table on laptop, cards on phone.
- `src/App.tsx`: shell, hash routes (`#/players`, `#/draft`, `#/shortlist`, `#/predict`, `#/lineup`, `#/trades`, `#/compare`, `#/teams`, `#/market`, `#/settings`). Desktop sidebar; phone bottom tabs (Draft, Shortlist, Players, Predict, Lineup, More).
- `src/store.ts`: state, localStorage, undo, seed, backup and restore.
- `src/engine/*`: types, model, imports, league context (`buildCtx`), analysis, insight, ground.
- `src/screens/*`: one file per page; `DraftViews.tsx` holds the tiers, draft grid and pick plan; `PlayerSheet.tsx` is the player card.
- `src/ui/kit.tsx` (faces, badges, tags, star, sheet), `src/ui/charts.tsx` (waterfall, range bar, form bars, percentiles, window chart, heatmap), `src/ui/status.tsx` (availability).
- `src/styles.css`: dark and light tokens. Accent #ff3b5c; gold for "you".
- **Look (Dec 2026 redesign, Mark picked the "Dashboard" concept):** Draft room opens with `DraftDash.tsx`, a set of tiles (top pick hero, on the clock with Pass, you pick in, best 22 with league rank, average age with youngest rank, pick plan, position strength), then the next-best picks as trading cards (`.fcard`). Space Grotesk is the display font. Phone nav is a floating pill bar; desktop nav uses a filled accent pill. On laptops (≥1100px) the player card opens as a non-modal side panel (`Sheet side`), so the board stays clickable; Esc closes it.
- **Colour schemes:** five, in More → Colour scheme or the palette button in the top bar (cycles): Hugo Boss (violet/mint, default), Grand Final, Sherrin, Floodlights, Day Game (light). `DESIGNS`/`designOf` in types.ts (old 'night' and light theme saves map across), `[data-design=…]` blocks in styles.css with `--acc`, `--acc3` (second gradient colour).
- **Lineup ground** (`src/ui/Ground.tsx`): ground picker with six real venues drawn to their true field sizes (MCG 160×141, Marvel 160×129 closed roof, Adelaide Oval 167×124 with the hill/figs and heritage scoreboard, Optus 165×130 halo roof, SCG 155×136, Gabba 156×138); `S.venue`, default MCG. Landscape (true shape, defence left → attack right) when the box is ≥640px wide; portrait on phones, stretched ×1.7 lengthways so 22 fit (`PORT` spots). Mark's layout: 6 mids around the ruck in the centre square, 2 mids on the wings (`SPOTS`).
- **Take now or wait** (`waitAdvice` in insight.ts): from the mock, whether a player lasts to Mark's pick after next; shown on the dashboard hero, trading cards, shortlist rows and draft-day targets.
- **Draft day mode** (`DraftDay.tsx`, "Draft day" button in the top bar): full screen with the clock (amber when you're ≤2 away, pulsing when on the clock, phone vibrates), type-to-draft search for the team on the clock, next 4 shortlist targets with one-tap Draft, latest picks, Undo, Pass; Esc closes.

## Ideas agreed for later

Season mode, after the draft:
- weekly score imports with hot and cold form
- a bye planner (best 14 of 22)
- a position-change tracker (after rounds 5, 11 and 17)
- injury and team-news calls

Optional cloud sync between devices.

## Conventions

- Commit messages end with the session's Co-Authored-By and Claude-Session lines; no model names in commits or code.
- Never put Mark's email in the repo or in requests to outside services. Commits use `markathanitis1@users.noreply.github.com`.
- Australian spelling and plain English in the UI.

## Fixture and emergency loopholes
- 2027 fixture transcribed by hand into `data/fixture-2027.txt` (from the AFL's season PDF Mark sent). `python3 tools/fixture.py` writes it to `public/league.json` as `fixture[round] = [home, away, iso, label]`.
- The PDF gives days plus night (N) / twilight (T) tags, not exact times. Placeholder times keep the order: day games 1:00, 2:10, 3:20pm in listed order, twilight 4:30pm, night 7:30pm.
- Rounds 17–24 have matchups only (times TBC). Mark sets them in Lineup → "Game times & who's out" once announced (`S.fix[round]`, slot index or −1 for bye); hand-set times override the fixture per club. Byes come from the fixture (rounds 11–15).
- `src/engine/round.ts` `roundPlan`: best 22 of players who play; then for each position, pair an emergency whose game ends (≥2h45m) before a starter's game. Leave that spot empty, the emergency covers it; keep him if he beats the starter's projection, else bring the starter in. Gain = E[max(0, X − t)] with X ~ N(proj, spread). Kept if gain ≥ 1.5. Assumes rolling lockout.
- Optimise saves `sel` and `loops`. Swapping a slot by hand clears loops it touches.
- Community rankings: `python3 tools/community.py <csv>` re-merges `cr` (updated 25 Dec 2026 with the keeper/dynasty list, 794 players).
