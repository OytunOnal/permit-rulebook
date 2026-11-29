# Assumption list — Visa Navigator

Belief-based claims coming out of the grill half-round (2026-09-01). Statuses:
`untested` · `research-confirmed` · `research-refuted` · `slice-verified`
(only the acceptance surface confirms). Research evidence: `research-01.md`.

## Tested in research

- **A1 — The legal position is sufficient.** — `research-confirmed (conditional)`
  — the BGH Smartlaw (I ZR 113/20) pattern supports it; conditions: categorical
  output language (never "you are eligible"), no free-text case entry, an
  IRCC-style disclaimer. FR/ES/NL stand by analogy, not researched specifically.
- **A2 — Narrow+live beats broad+stale.** — `research-confirmed (with a weakened
  statement)` — The strong form collapsed (WhereToEmigrate publishes a provenance
  log + a staleness-penalty model; VisaMind stamps a page-level fetch date). The
  form left standing: **no competitor gives date+source+verbatim quote per value**
  and nobody offers open data on EU work permits. This is the differentiator.
- **A3 — Official pages can be watched.** — `partly: NL/FR confirmed, DE
  risky, ES refuted (as HTML)` — threat no. 1 is bot-blocking
  (make-it-in-germany Radware; france-visas 403). NL ideal; FR service-public
  F16922; DE values are in a yearly-URL bulletin; ES values are in a
  glyph-encoded PDF → a permanent human-reader tier.
- **A4 — Source language is not an obstacle.** — `research-confirmed (ES partial)` — the DE source
  is in 6 languages including TR; FR/NL fully EN; ES functional documents are Spanish PDFs.
- **A5 — 6-8 employment routes per country is realistic.** — bound to **s9**
  (2026-09-10): the five most searched of the excluded routes become pages that
  quote and date their rules without scoring them, which is the honest form of
  the gap this assumption's refutation left. — `research-refuted
  (revised: 8-12/country, ~40 total)` — the FR talent family pushes it to ~12,
  the NL official list to 20. What is needed: a written exclusion list per
  country; FR talent = a single route family + a sub-type discriminator.
- **A6 — CA/AU fit the model (wave 2).** — `untested` (out of scope this round)
- **A7 — An open, dated, sourced work-permit dataset still does not exist.** —
  `research-confirmed` — 10 searches, no new player. PathWise (US student status, 1★) is
  the one-person proof of the same discipline; its schema vocabulary will be harvested.
- **A8 — A static site can survive in SEO.** — `research-refuted on head terms, confirmed
  on the community channel (revised)` — the SERP is a lead-gen wall; distribution = open
  data + GitHub/HN first (run-abroad: 491★ in 3 weeks), SEO long tail after.

## Verifiable only with a slice (acceptance surface work)

- **A9 — The gap analysis is the most valuable output.** run-abroad's "almost
  there" category supports it; not verified with a real user. — `untested`
- **A10 — 6-7 questions are enough.** — `partly measured (S2, 2026-09-02)`: personas
  with an offer reached a result in 7 and 6 questions on the full DE set ✓; the points
  path (Chancenkarte without an offer) is ~13 questions by its nature — it was deemed
  acceptable because every click of the ladder produces a visible score, but the "6-7"
  claim does not hold for points paths. To be measured again at multi-country scale.
- **A11 — The band-boundary-threshold UX works.** The user has no difficulty declaring
  their salary with a band of "below €43,759 / between / above". — `untested`
- **A12 — Correctness of the third-country default.** Citizenship-specific provisions are additive
  exceptions; the general line produces a *wrong* answer for no citizenship. — `untested`
- **A13 — Watch+flag is sustainable solo.** Watching ~40-60 pages + manual
  quoted updating carries one person's promise of "I will process it within 24
  hours". Research note: because of bot-blocking the watch source-selection is
  delicate (see A3); ES requires a human read on every change. — `untested`
- **A15 — Criteria can be expressed as a multiple-choice declaration.** All route
  criteria can be reduced to an enum/band/yes-no declaration; criteria the user
  may not be able to know, such as equivalence, fall into the gap analysis as an
  open gap with the "I don't know" answer, and correctness is not broken. (Found
  by devils-advocate 2026-09-01; written into the one-pager.) — `untested`
- **A14 — Build-time polish stays in sync.** The LLM's polish of the question wording prevents the
  generated text from falling out of sync with the rule set through commit-review discipline. — `untested`


- **A20 — a hostile dataset is the test that holds the escaping.** A
  standing browser case over a build whose dataset carries a tag in every
  free-text field would have caught the headline that took dataset words raw
  from launch until #99, and will catch the next text sink. Each
  `threats.md` row that names its case, with the case checked to exist,
  keeps a claim from outgrowing its test (#101, retro of #25). — `untested`
- **A21 — a slice's test time halves when the slow suites run once.** The
  browser and timer suites in their own vitest project in each repository, a
  fast script for the inner loop, and per-file counts written by the green
  cut a slice's test time by more than half without losing a case (#116,
  retros of #49, #104 and #110). — `untested`
- **A22 — a verdict with nothing open reads best in words.** A reader takes
  in "No open routes" at a glance, while "0 routes look open" reads as a
  figure to parse and sounds unsure (the human, real use of #167, 2026-10-23;
  issue #181). — `untested`
- **A23 — a type error is caught in the edit that made it.** A `typecheck`
  script builders run between edits, in their own worktree, catches a type
  error before the green does (#218, retros of #110, #133, #151 and #208).
  — `untested`
- **A24 — a day's folder takes nothing from the watch.** Flags at
  `watch/flags/<day>/<source>.md` are filed as issues, and found again on a
  rerun, as they are from one folder (#220, the human's ruling on PR #219).
  — `untested`
- **A25 — every dropped error has a place to go without noise.** Teardown and
  probes go to the log at a low level, and a browser that refuses site data
  tells the reader once that their answers will not be kept (#221, the
  human's ruling on PR #219). — `untested`
- **A26 — a pinned copy of the beacon still counts.** Cloudflare Web
  Analytics counts a page view sent by a pinned copy of its beacon, served
  from our origin with its integrity hash (#222, the human's ruling on PR
  #219). — `untested`
- **A27 — a fixed version drops in unchanged.** Each moderate advisory's
  fixed version (astro, vitest, fast-uri) lands as one package change and
  the site's green passes as before (#229, the human's word 2026-10-24).
  — `untested`
- **A28 — a search never needs The Road.** A root `.ignore` naming
  `docs/roadkeeper/road.html` keeps the generated page out of every repo-wide
  search, and nothing a reviewer or builder looks for lives only there (#260,
  retro of #183, the human's word 2026-10-26). — `untested`
- **A29 — a stale structure is caught at the commit.** A pre-commit hook that
  refuses a commit leaving `docs/roadkeeper/structure.json` stale costs a few
  seconds a commit, and no review finds a missing restamp again (#268, retro
  of #230, the human's word 2026-10-27). — `untested`
- **A30 — a pull request's own checks catch what a local green misses.** A
  `pull_request` workflow running the deploy's checks without deploying costs
  about six minutes of CI a push and shows a red on the PR's page before the
  merge (#274, retro of #245, the human's word 2026-10-27). — `untested`
- **A31 — a stale data clone is refused before the green builds.** A first
  green step that checks, without the network, that the data clone holds
  `data.lock`'s commit costs under a second a green and saves a red one
  whenever the deploy has moved the lock (#286, retro of #269, the human's
  word 2026-10-28). — `untested`
- **A32 — the tests that read a doc are declared once.** Listing the five
  tests that name a doc under `docTests` or `notDocTests` is one edit, and
  afterwards the green prints no `readByNothing` warning and a doc-only change
  runs only the tests that read it (#371, retro of #309, the human's word
  2026-11-13). — `untested`
- **A33 — a detour is told from a lost marker by where the read landed.** A
  read whose `read_at` is not the page asked for, with its slice marker
  missing, can be named as a detour to that page using only what the watch
  already records, so a red morning says where the source sent the reader
  (#400, from #399, the human's word 2026-11-16). — `untested`
- **A34 — one naming style reads cheaper than a written departure.** Renaming
  the copy module's 135 noun-named functions to verb phrases, as a wide
  refactor in batches that each stay green, costs less to read and review
  than recording the habit as a departure (#427, from the review of #420, the
  human's word 2026-11-17). — `untested`
- **A35 — one line on how to wait ends the refused waits.** A line in the
  briefs' Shell block naming `run_in_background` or `gh run watch` as the way
  to wait on a run stops builders trying a Monitor loop the shell hook
  refuses (#445, from the retro of #439, the human's word 2026-11-23). —
  `untested`
- **A36 — a reason beside each constant makes changing it safer.** A
  maintainer changing a constant or a long condition that says why it holds
  its value, or what it asks, changes it at less risk than one changed blind
  (#452, from Q318 during #446's build, 2026-11-24). — `untested`
- **A37 — a rate under load stops a lucky flaky fix and a lucky blame.** A
  fix or a blame for a test that fails now and then, stated as before and
  after rates under the same load with a zero luck gives under 5%, would have
  stopped both #454's incomplete merge and its needless revert (#466, from
  the retros of #453 and #455, the human's word 2026-11-25). — `untested`
- **A38 — the runner's Chrome named in the log settles "did CI change".**
  The Chrome version printed in each deploy's log turns a guess about the
  runner into a fact the next time the browser tests fail on it alone (#467,
  from the retro of #453, the human's word 2026-11-25). — `untested`
- **A39 — one module reading the results screen keeps its markup in one place.**
  Once one module reads the results screen's cards, rows and headline, a
  change to that markup touches the module and the cases that assert it, not
  every results suite (#474, from the grill of #360, ruling Q405, 2026-11-25).
  — `untested`
- **A40 — the lock module's subcommands reach every lock rule that matters.**
  With the lock's rules and their subcommands in one module, tested only
  through its one entry, no behaviour a deploy or a hand run relies on goes
  untested (#488, Q474 and Q476, the human's word 2026-11-27). — `untested`
- **A41 — the interview's entry reaches every verdict a reader can be shown.**
  With the verdict inside the interview and tested only through its entry, no
  case that guards a reader is lost (#489, Q475, the human's word 2026-11-27).
  — `untested`
- **A42 — only test files in tests/ makes the reader list whole.** With every
  helper turned into code with a place in the map, or folded into its test,
  the reader list of any changed file names every suite that reads it (#490,
  Q483 and Q484, the human's word 2026-11-28). — `untested`

## The journey beyond the first permit (candidate bets, human's idea 2026-09-11)

Three roadmap candidates rest on these. None is tested, and the first is the
cheap one that would tell us whether the other two are worth paying for.

- **A16 — "and then what" is most of the value, and the timeline is not.** A
  single quoted, dated sentence per route — the years of holding it that count
  toward permanent residence, and whether they count in full — answers most of
  what a reader wants from a residency feature, without modelling time at all.
  `slice-verified` if the route pages carrying it are read more, or asked
  about more, than those without; refuted if readers ask for a date instead.
  — `untested`
- **A17 — PR rules fit this engine once it has a history.** Permanent-residence
  rules are thresholds this engine already handles (years, language level,
  income, no benefits) — the missing input is *which status those years were
  held under*, since study years often count half or not at all and a Blue Card
  shortens the track. The bet is that a history question set is an addition to
  the interview, not a rewrite of the engine. `slice-verified` by building one
  country's PR route end to end and measuring what it cost. — `untested`
- **A18 — a projection can be stated without becoming advice.** Work permits
  say "you meet this today"; PR says "you will, on this path, in N years",
  which is a stronger claim than this product has ever made and a more harmful
  one to get wrong. The bet is that a projection can be stated the way a rule
  is — the authority's sentence, the count it implies, the date it was read —
  and stay inside A1's no-advice line. Refuted the first time a reader takes a
  date as a promise. — `untested`
- **A19 — citizenship is mostly unscoreable, and that is why it waits.** A
  large part of a naturalisation surface would land in "quoted and dated · not
  scored": dual-nationality rules that turn on the reader's *other* passport,
  renunciation requirements and their exceptions, discretionary integration
  judgements. The bet is that this is worth shipping anyway — that a reader
  searching for citizenship rules is better served by quoted rules with no
  verdict than by nothing. Refuted if the quoted-not-scored pages built in s9
  go unread. — `untested`

## Pre-registered before the announcement (2026-09-08, devils-advocate pass)

- **A7 — the gap in open work-permit data is real.** Counter-evidence found
  before posting: wheretoemigrate.io/open-data offers CC BY 4.0 CSV snapshots
  (July 2026) including income thresholds for 34 countries, free, no signup —
  without a per-value source sentence or retrieval date, labelled an archival
  research release, not a live database. The weak claim ("nobody offers open
  work-permit data") is refuted; the strong claim (per value: the authority's
  sentence, the read date, re-read daily) stands. The announcement says the
  strong claim only.
- **Interim reading, 2026-09-15 (day 6 of 30; not the decision — the decision
  is read on 2026-10-09 and these numbers do not move it).** Cloudflare Web
  Analytics, last 7 days, bots excluded: **110 visits, 132 page views** (57 / 75
  on 2026-09-10, the announcement's first day and a half). Referrers: **direct
  102**, linkedin.com 3, bing.com 1, google.com 1, aicrawler.store 1 — so
  **two visits from search in six days**, against A2's bar of ≥ 300 from
  search or referrals in days 8–30. Countries: United States 43, Türkiye 42,
  Poland 5, Canada 4, Netherlands 3, then ones. Entry paths: `/` 102,
  `/netherlands/highly-skilled-migrant-30-or-older/` 2, `/data/` 2,
  `/france/ict-seconded-employee/` 1, `/france/` 1 — the first landings on a
  route page, on `/data/`, and on a country page; on 2026-09-10 every visit
  entered at `/`. Desktop 96, mobile 14; Chrome 79, Edge 9. Read from the
  dashboard by hand, from the Visits view at 7 days.
- **Interim reading, 2026-09-16 — Google Search Console (day 7; not the
  decision).** Exports the human downloaded (`permitrulebook.com-Performance-on-
  Search-2026-09-16`, `…-Datasets-2026-09-16`), web search, last 3 months:
  **1 click, 99 impressions, position 46.9** — first impression 2026-09-09,
  then 10 / 22 / 59 on 09-11 / 12 / 13, the export ends 09-13. The one click:
  the home page, query unknown, from Türkiye (position 2.7 — a branded or
  direct-name search, not discovery). **Fifteen pages have impressions**;
  the top ones are route pages, not the home page: `/netherlands/
  orientation-year/` 26 at position 67, `/netherlands/single-permit…` 12,
  `/germany/self-employment…` 11, `/france/eu-blue-card/` 10 at position 22,
  `/netherlands/highly-skilled-migrant-under-30/` 9 at 27, `/netherlands/
  researcher/` 5 at **8.6**, `/germany/ict-card…` 3 at **3**. **Queries are
  Dutch and German long tail, in the source language:** *gvva* 11, *zoekjaar*
  (seven spellings) 28 together, *kennismigrant* 9, *germany self employment
  visa paragraph 21* 7, *§ 21 aufenthg* 1 — the words on the authority's page,
  which the site quotes. Impressions by country: Netherlands 45, US 14,
  India 10, Germany 4. Desktop 91, mobile 8. **Datasets:** `/data/` seen as a
  valid Dataset every day since 2026-09-11 (1 valid, 0 invalid); one
  non-critical warning, `spatialCoverage` typed `Country` where Google's
  parser takes only Text or `Place` (site #11). **What it says for A8:**
  the long tail is already showing the pages — in week one, at positions 50–90
  — and the queries are exactly the ones a quoted-source site should own; no
  click has come from them yet. A2's bar (≥ 300 from search/referrals in days
  8–30) is unchanged and unmoved by this.
- **Coverage, 2026-09-17 (Search Console export, state of 09-14):** 26 pages
  indexed, 11 not — 7 *discovered, not yet crawled* (a new site's queue), 1
  *crawled, not indexed* (which page: the drilldown, not yet read), 3 *page
  with redirect* = the home page's host variants (`http://`, `http://www`,
  `https://www`), each 301 → `https://permitrulebook.com/`, verified; the
  sitemap lists the canonical host only. Impressions 64 on 09-14 (59 the day
  before). Nothing to act on.
- **Numbers that decide, written first (thirty days after the announcement):**
  A2 (organic traffic comes to open data) — `slice-verified` if Cloudflare
  Web Analytics shows ≥ 300 visits from search or referrals other than the
  announcement thread in days 8–30; `refuted` below 100. A7 — verified if a
  stranger files or comments on a data issue, or a route page is cited
  elsewhere with its date; refuted if no stranger touches the data in 30 days.
  A8 (a static tool plus open data earns links) — verified at ≥ 3 referring
  domains excluding the thread and the repositories; refuted at 0.
