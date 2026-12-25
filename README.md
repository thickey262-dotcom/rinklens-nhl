# RinkLens — MoneyPuck stats, NHL ranking-formula baseline, and fan Eye Test

The homepage begins with a **What is RinkLens for?** introduction explaining the site's purpose to everyday hockey fans: plain-English explanations, season-only comparisons, transparent statistical ratings, and optional real fan Eye Test grades.

## Percentile ranking display (Advanced + Eye Test)

The **Players** table, head-to-head comparison and prominent player-profile rankings now show **same-season, same-position percentile ranks**, rather than relabeling the original 0–100 scores as percentages. Forward and defenseman cohorts are computed separately. For each available **Advanced** or **Eye Test** underlying score, take every skater with that measure in the selected season and same position group, order scores from low to high, and calculate `round(100 × (number below + number tied / 2) / number available)`. Equal scores receive the same midpoint percentile; a one-player cohort is the 50th percentile. A 90th-percentile display means a player ranks above roughly 90% of the comparison cohort, **not** that their model score was 90/100.

Qualified and clearly marked **provisional** advanced references participate in the same-position advanced percentile distribution; players missing a reference show a dash. Eye Test percentiles use the current unified score, including only eligible public human reviews or the current signed-in viewer's private preview; no fake votes are created. Position/season peer pools always use the whole published roster, **not** the user's team, position, search or page filters. Advanced and Eye Test percentiles have separate valid-score cohorts, so their denominators may differ. The original underlying 0–100 score and full metric calculation stay available in the player profile.

The signed **Difference** column now means **Eye Test percentile − Advanced percentile**, in **percentile points**, not the difference between underlying formula scores. For example +12 means the player ranks 12 percentile points higher in the Eye Test distribution; −12 means they rank higher in the Advanced distribution. The largest positive, largest negative, and closest sort options use these percentile gaps, and missing rankings sort last. These rankings can differ by more than five percentile points even though the underlying Eye Test model score remains bounded within five **raw score points** of the Advanced reference. The difference is recalculated when season data, eligible reviews or a private preview changes. Tested with `tests_moneypuck/test_score_difference.js`.

## Compact full-width player rankings

The Players tab defaults to **10 rows per page**, with optional **25** or **50**. It retains the 13 original columns on desktop. At narrow widths, secondary raw counting/possession columns are hidden **in the table only** so Player, Advanced percentile, Eye Test percentile, signed percentile difference and Compare fit the viewport. All raw counting stats, analytics and the original model scores remain available in each player profile; no source data or scoring weights were changed. Position, season, team, pagination and search continue to work. Tests: `tests_moneypuck/test_compact_rankings.js`, `tests_moneypuck/test_pagination.js`.

## Optional Natural Stat Trick analytics — real, export-based data only

Natural Stat Trick (https://www.naturalstattrick.com/) can be incorporated as a **second statistical source**, but it is **not connected to a live feed**. The site currently publishes only MoneyPuck analytics until an authorized, valid NST export is supplied. Do not describe a MoneyPuck-only number as a two-source average.

**How to add a season:**

1. Obtain a Natural Stat Trick skater CSV export with permission to reuse and publish it, selecting **one regular season**, **5-on-5**, **unadjusted (raw)** stats and **all teams**. Don't use playoff, all-situations, score-adjusted or multi-season totals. Automated scraping of the main website is not part of this pipeline.
2. Verify it has **Player, Team, Position** and at least two of **xGF%, CF%, FF%, HDCF%** (preferably all four). Missing/ambiguous source labels are rejected. Name+position+team is used for exact single-row matching when an NHL player ID is absent; ambiguous duplicates and different teams are skipped rather than guessed.
3. Run this command from the repository, confirming both the export context and permission to republish:

```bash
python scripts/import_nst_csv.py --season 20262027 --csv /path/to/approved-export.csv --confirm-5v5-regular-unadjusted --confirm-usage-permitted
```

4. Inspect generated `data/nst-20262027.json` and `data/nst-index.json`, then commit those two files. The existing GitHub Pages workflow deploys them on push. Reimport a newer export to refresh NST—MoneyPuck's daily feed alone does not update it.

**Calculation:** the four comparable 5v5 percentage metrics (`xgfPct`, `cfPct`, `ffPct`, `hdCfPct`) use an equally weighted arithmetic mean of the two providers when **both** supply a valid value for a uniquely matched skater/season. This is not a pooled game/event-weighted measure, and expected-goals model definitions differ. The raw MoneyPuck value is retained whenever no comparable NST value is available. Other measurements—individual expected goals per 60, goals, assists, points, games played, and five-on-five ice time—remain MoneyPuck-only, as do the statistical Eye Test baseline inputs. Recalculate the Advanced Stats Score using the source-aware metric values; the existing position weights and sample minimums stay unchanged. The player detail lets readers compare provider values for any blended metric, and the Players page displays source coverage. No private Eye Test ballot or fan grade is altered. To prevent combining incompatible season-to-date windows as MoneyPuck refreshes daily, the two sources must have valid timestamps **within 48 hours**; when the NST snapshot becomes stale, RinkLens automatically reverts to MoneyPuck-only analytics until a newer export is imported.

**Status (2026-11-01):** Imported the user-uploaded 2026–27 Natural Stat Trick player season totals export (740 skaters) as `data/nst-20262027.json` and updated `data/nst-index.json`. The values were validated against the upload, player IDs reconciled against MoneyPuck (including diacritics, team abbreviations and duplicate names), and the exact position/season were checked. This is a STATIC NST snapshot, not a live feed. Scripts: `scripts/import_nst_csv.py`, `source-average.js`. Tests: `test_nst_import.py`, `test_source_average.js`.

The site displays MoneyPuck player statistics, with optional equal-weight averages from imported and matched NST 5-on-5 percentage metrics, alongside an Advanced Stats Score and a separate Eye Test system with a labeled statistical starting baseline:

1. **MoneyPuck statistics**: regular-season all-situations counting totals and 5-on-5 chance/shot metrics. `scripts/fetch_moneypuck.py` refreshes the public dataset daily using MoneyPuck's published season-summary CSV.
2. **Advanced Stats Score**: one transparent RinkLens 0–100 index derived from MoneyPuck's **five-on-five** metrics and total five-on-five minutes played. It is not a MoneyPuck-published score, Eye Test, or predictor of overall talent. Percentiles are calculated against qualified players at the same position (forwards and defensemen separately), within the selected season.

   | MoneyPuck five-on-five component | Forwards | Defensemen |
   | --- | ---: | ---: |
   | xGF% (expected goals share) | 35% | 40% |
   | ixG/60 (individual expected goals per 60) | 25% | 10% |
   | CF% (shot attempt share) | 10% | 15% |
   | FF% (unblocked attempt share) | 5% | 10% |
   | HDCF% (high-danger shot share) | 15% | 15% |
   | **Total five-on-five minutes played** | **10%** | **10%** |
   | **Total** | **100%** | **100%** |

   **Why total 5v5 minutes are weighted:** Total five-on-five ice time recognizes usage and availability, rather than only games dressed or shot/chance rates. It is converted to a same-position, same-season percentile and contributes 10% of the weighted index but **does not substitute for missing advanced metrics**. Four of the five advanced metrics are still required, including xGF% and ixG/60. Other missing metrics are not guessed: if exactly one optional advanced metric is missing, available weights are renormalized.

   **Eligibility:** A player must have at least 10 five-on-five games (`fiveGp`) and 100 five-on-five minutes (`fiveToiMinutes`). Early in a season (when the league's maximum all-situations GP is under 15), thresholds are 3 games and 30 minutes. An included component must have at least 30 same-position qualified peers. Only original MoneyPuck five-on-five values count; do not infer missing data from all-situations ice time.

   **Formula and reliability:** Convert all six components to same-position percentiles using midranks for ties; compute their weighted average; then apply `round(50 + (weighted average - 50) * effectiveGames / (effectiveGames + 10))`, where `effectiveGames = min(fiveGp, fiveToiMinutes / 12)`. Only total 5v5 minutes carry the explicit **10% usage/availability weight**. Games played is no longer directly weighted; 5v5 games and minutes still determine eligibility and the small-sample reliability adjustment. With identical underlying advanced statistics and games played, greater total 5v5 minutes increases the weighted score. **Small sample** means fewer than 20 five-on-five games or 300 five-on-five minutes; **Moderate sample** means fewer than 45 games or 750 minutes; **Larger sample** otherwise. These reflect sample size, not a scientific confidence interval. On-ice stats depend on teammates, opposition and deployment.

3. **Eye Test**: one separate, viewer-submitted opinion score (10–100) using **eight 1–10 traits** with different definitions for forwards and defensemen. Averages are not published until **three distinct signed-in accounts** have submitted valid ratings for the player and season. The player table still offers a one-click **Rate** button with an optional 1–10 quick-fill that explicitly fills all eight grades, followed by individual adjustments. One vote per user/player/season; updates or withdrawals require authentication.

   | Underlying trait | Forwards | Defensemen |
   | --- | --- | --- |
   | skating | Skating & speed | Skating & mobility |
   | shooting | Shooting & finishing | Point shots & offense |
   | puck | Puck skills & playmaking | Passing & puck movement |
   | iq | Offensive hockey IQ | Defensive reads & hockey IQ |
   | positioning | Offensive positioning | Gap control & positioning |
   | defense | Two-way defensive play | Defensive coverage |
   | compete | Compete level & physicality | Board battles & physicality |
   | transition | Transition offense | Breakouts & transition |

   Each account assigns eight whole-number ratings between 1 and 10. The protected aggregate computes `round(avg((sum of eight grades) / 8 * 10))` to produce a score out of 100, and publishes eight per-trait averages rounded to one decimal in the interface. No user vote is inferred from MoneyPuck numbers and nobody is presented as a professional scout by default. The Supabase migration is tracked at `supabase/migrations/20261013_eye_test_eight_traits_10_scale.sql`; it refuses to convert prior 1–5 votes silently. There were zero votes when the migration was applied.


The Advanced Stats Score supplies the anchor for the automatic Eye Test ranking, and the original formula supplies its starting estimate. The combined stat-anchored Eye Test incorporates real human submissions when available, but no fan scores are fabricated or changed. The statistical starting value is explicitly disclosed and must never be presented as a scout's observation; no unsupported professional scouting or AI claims are made.

## Eye Test participation

The Eye Test feature uses the previously configured Supabase backend and its existing `community_eye_votes` (RLS-protected individual ballots) and `community_eye_scores` (aggregated, threshold-gated public values) tables. It does not use the unused `scouting_reports` table and does not publicize private notes. Authentication is via existing email magic link; account sign-in is optional for readers.

Eye Test scores are community opinions and may not reflect professional scouting accuracy. A signed-in account is not proof of reviewer expertise. The frontend never fabricates viewer grades. The combined score transparently combines a MoneyPuck-derived statistical baseline with actual saved viewer opinions; the Advanced Stats Score remains a separate rating.

## Statistical starting Eye Test baseline (NHL Career Ranking formula adaptation)

RinkLens calculates a 0–100 **Formula Baseline**, adapted from the user's separate NHL Player Ranking project and updated to include a **10% five-on-five +/- goal differential component**. The points/game component was reduced by 10 percentage points for each position; all other weights remain intact.

| Formula Baseline input (selected regular season) | Forwards | Defensemen |
| --- | ---: | ---: |
| Games played (all situations) | 20% | 20% |
| Average time on ice per game (all situations) | 20% | 30% |
| Points per game (all situations) | 50% | 40% |
| **5-on-5 +/-: on-ice goals for minus against** | **10%** | **10%** |
| **Total** | **100%** | **100%** |

**Important distinction:** the MoneyPuck-derived `fivePlusMinus` statistic is **5-on-5 on-ice goal differential, not official NHL plus/minus**. Official NHL plus/minus also counts certain goals outside 5-on-5 and excludes power-play goals for. This season-only number depends on teammates, opponents, team shooting/save luck and goalie performance; it should not be presented as a measure of an individual's defensive skill. The source field is calculated as `OnIce_F_goals - OnIce_A_goals` from MoneyPuck's **5on5** rows, and is signed (can be negative). It is not derived from all-situations goals and does not use user votes or imported NST metrics.

When the 5-on-5 goal counts are absent, the 10% component is **omitted** and other available weights are re-normalized to 100%. A pool of at least 20 position-matched players is required for this component, avoiding false zeroes or tiny-sample percentiles. Counting stats and all-situations TOI remain sourced exclusively from MoneyPuck's selected **season**, not an imported career database. Each component is converted to a same-season, same-position midrank percentile and combined by its weight. The weighted percentile is pulled toward a neutral 50 by GP/(GP+10) to limit one-game outliers. Eligible skaters must have positive GP and valid MoneyPuck TOI/points; there must be at least 20 same-position peers. Skaters missing inputs show a dash. The original career formula's 100-career-game threshold cannot be applied to a single season. Goalie ratings are not supported by the skater-only MoneyPuck feed.

**Honest, low-friction Eye Test display:** The user-facing table and profile use simple `Eye Test score` labels instead of repeated proprietary model names or separate model cards. A score without sufficient human feedback is labeled **Statistical estimate · no published fan reviews**, qualified public consensus uses **Fan-informed · N actual reviews**, and signed-in owners see a **Private preview** with their own saved grade. No automatic score is presented as if someone visited the site, and no visitor count is invented. The detailed method remains available under the Eye Test methodology section. Human review-count and three-person publication constraints are unchanged.

**One Eye Test ranking:** The player table, comparison, and player profile now display **one numerical Eye Test score** for each skater with sufficient statistical evidence. This is the unified ranking: the RinkLens model provides the starting value, and eligible authentic fan reviews adjust that same value. No separate model-score card, fan-average score card, or competing Formula Baseline score is shown alongside the Eye Test ranking. Readers can expand “How the one Eye Test ranking is calculated” to learn the contribution weights and data limitations, without seeing a second Eye Test rating.

The source label states whether the ranking is model-only, has eligible public fan input, or is a sign-in-only private preview. RinkLens is never a human voter and **does not satisfy the three-person publication requirement**. Individual fan ballots remain stored in Supabase without alteration; the actual fan review count is reported when the public aggregate qualifies. The single combined score is constrained to ±5 of its Advanced Stats Score (or clearly provisional reference). The separate Advanced Stats Score is still a statistics index, not another Eye Test ranking.

## Five additional model evaluations for each season's top 100 skaters

On each season load, `eye-models.js` selects the **top 100 players with qualified Advanced Stats Scores**, sorted by score descending, then stable player ID ascending to break ties. It calculates five **additional deterministic statistical perspectives** from each player's existing position-relative 5v5 metric percentiles:

| Model perspective | Emphasis |
| --- | --- |
| Expected goals | xGF% |
| Chance creation | Individual xG/60 and high-danger share |
| Puck possession | Corsi and Fenwick |
| High-danger play | High-danger chance share |
| Ice time and impact | Total five-on-five minutes, with xG and chance-share context |

Every model uses its stated alternate percentage weighting of the *same* six verified advanced-stat inputs, including data provenance and eligibility checks already in RinkLens. Each applies the existing Advanced Stats Score reliability shrink toward 50, then is limited to within ±5 of that player's qualified Advanced Stats Score. The existing GP/TOI/PPG/5v5 +/- baseline also remains bounded. **For top-100 skaters, the model starting value is the rounded arithmetic mean of six bounded statistical estimates** (original + five extra); it, and the final Eye Test after eligible fan feedback, remain bounded to ±5 of the advanced reference. For players outside the top 100, the existing single estimate is unchanged. Small-sample provisional references are never eligible to enter the top 100.

These are **six correlated calculations of the same source statistics**, not six independent sets of scouting observations, not LLM video review, and **not fan ballots**. They are never inserted into Supabase's human vote tables, do not count toward the three-human-reviewer publication threshold, and never display as six competing Eye Test rankings. The player row says "6 RinkLens model evaluations" (or "1" outside the top 100), while the single Eye Test score remains the only prominently displayed ranking. Top-100 membership automatically changes when the selected season or upstream MoneyPuck/NST data changes; no extra paid API or billing is used. Check: `tests_moneypuck/test_five_extra_models.js`.

**Every-player automatic Eye Test ranking (stat-linked, not scouted):** RinkLens retains the original 0–100 Formula Baseline above as an **unrestricted raw input**, but anchors the displayed automatic Eye Test ranking to the **Advanced Stats Score, within ±5 points**. Specifically, `auto = clamp(raw formula baseline, advanced score - 5, advanced score + 5)`. This deliberate statistical relationship is **not** independent eye-test evidence and should never be presented as an observed scouting grade.

The qualified Advanced Stats Score retains the existing 10-game/100-minute (or early-season 3-game/30-minute) threshold and five-on-five data requirements. For players below those sample thresholds but with usable five-on-five statistics, `RinkStats.anchor` supplies an explicitly **provisional 5-on-5 reference** from the same metrics and position-based qualified peers, applying the same conservative effective-games reliability shrink toward 50. Provisional values never become qualified Advanced Stats Scores; they are clearly labeled in the player list and profile. If even a provisional score lacks underlying evidence, no number is invented. In the latest published snapshots, 740/740 current-season skaters, 920/920 in 2024–25 and 940/940 in 2025–26 have an official or provisional reference.

**Blending with viewers:** actual human Eye Test ballots and their public aggregate are **separate, unmodified** opinions. Before reviews, the displayed score equals the stat-anchored auto value. A signed-in reviewer gets a private preview using 70% bounded starting value and 30% their eight-grade score; after three reviewers the public blend uses 50% starting value and 50% community; after four it uses 40%/60%; and after five or more it uses 30%/70%. The **displayed ranking is then limited to ±5 points** of the qualified or provisional advanced reference. The *raw, unconstrained* personal and community human grades remain stored unchanged, even when they fall far outside the range. Individual trait grades remain available to their signed-in author when editing, while the public Eye Test display has only one numerical ranking. This bounded model-linked ranking should not be interpreted as the actual unbounded human Eye Test consensus.

No community votes are fabricated. Supabase RLS still requires at least three reviewers for a public human aggregate. The original Advanced Stats Score weights, sample eligibility, and Formula Baseline calculations remain unchanged. Source: `stats-score.js`, `eye-base.js`, `eye.js`, and `money.js`. Test: `tests_moneypuck/test_auto_eye_bound.js`.

## Faster Eye Test rating

A successful Eye Test vote immediately updates the signed-in viewer's **private preview of the single Eye Test ranking**, calculated from the eight 1–10 traits they submitted. A private indicator appears in the player row and profile even when fewer than three people have voted. The separate numeric fan average is not displayed as a competing ranking. The **Community Eye Test** continues to require at least three distinct signed-in accounts and is entirely separate from the private display. The frontend never inserts private scores into the public aggregate. Account switching or sign-out hides another account's scores; saved votes remain in the RLS-protected database and reappear after sign-in.\n\nThe player table includes a **Rate** button in each Eye Test cell. Clicking it opens the player's details with Eye Test first; the MoneyPuck statistical breakdown is still available in a collapsed section. After email sign-in, viewers tap large **1–10** radio choices across eight position-specific skills. The optional **Quick fill** buttons explicitly assign the selected grade to *all eight* skills; the viewer can revise any trait individually before confirming they watched the player and saving. This shortcut does not invent separate scouting evidence or alter the scoring method. Once rated, a player shows an **Edit rating** option, and signed-in viewers may update or withdraw their own vote.

The upgraded eight-grade database schema preserves per-account/player/season uniqueness, server validation, vote privacy, and the minimum three-reviewer threshold. The Eye Test module is now exposed to the player table so it can show existing public scores and add/edit actions. Advanced Stats Score is not affected.

## Selected-season reminders

The site displays plain-language reminders that every NHL statistic, comparison, and formula-based rating refers **only to the currently selected regular season**, not a career or all-time total. The top overview, Players table, comparison section, player-detail dialog and page status all identify the exact selected season (e.g., 2026–27). The reminders automatically update when the season selector changes, including during loading. Counting stats (GP, G, A, PTS) are all-situations totals **within that season**; advanced metrics and the Advanced Stats Score use that season's five-on-five values. Season-specific Eye Test votes and the statistical baseline are also scoped to the selected year. No scoring weights or source data are changed by these labels.

## Player table pagination

The player database displays **25 players per page** with Previous/Next navigation, an exact shown-range counter and page total. Results are filtered and sorted across the entire season **before** taking the 25-player slice. Searching, changing team or position, changing sorting, or loading another season resets to page 1. Eye Test updates and comparison selections preserve the current page. Zero-result searches hide pagination without disrupting the underlying statistics or ratings.

## Hosting and tests

GitHub Pages publishes only `index.html`, `money.css`, `money.js`, `stats-score.js`, `eye.css`, `eye.js`, the existing `cloud.js` and public `config.js` plus `data/moneypuck-*.json`. No private API keys should ever be committed; the publishable key is client-safe and backed by RLS. Tests run in GitHub Actions on each push, including real snapshot completeness checks. Published advanced ratings need verified MoneyPuck 5v5 ice-time values. An unavailable or outdated source never leads to backfilled or guessed exposure. Stored MoneyPuck snapshots are retained when a refresh fails, although deployment fails its completeness check if they predate the ice-time field.

MoneyPuck data is credited with source links for non-commercial, attributed use. Commercial use requires permission: https://moneypuck.com/data.htm

To verify locally: `node --check stats-score.js && node --check money.js && node --check eye.js && node tests_moneypuck/test_stats_score.js && node tests_moneypuck/test_moneypuck_snapshots.js && python -m unittest discover -s tests_moneypuck -v`.
