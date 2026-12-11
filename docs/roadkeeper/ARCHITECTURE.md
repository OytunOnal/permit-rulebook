# ARCHITECTURE — Permit Rulebook (as of v1, public and announced 2026-09-09)

Updated at every slice exit. Five diagrams, one question each: where the facts
come from, how they become a site, where the reader's answers stay, and which
deep modules the site's code and its scripts are cut into (as
`docs/roadkeeper/structure.json` holds them). Labels are names; what each name
means is in the list below the diagrams.

## 1 · Data flow — where the facts come from

```mermaid
flowchart LR
    Sources -->|fetch, hash| Watch --> Flags
    Flags -.->|a person edits| Dataset
    Dataset --> Gates
    Exclusions --> Gates
```

## 2 · Pipeline — how the facts become a site

```mermaid
flowchart LR
    Lock -->|which data commit| Build
    Dataset --> Build
    Engine --> Build
    Tokens --> Build
    Build --> Dist --> CI --> Pages
    Watch -->|dataset-updated| CI
```

## 3 · Trust boundary — where the answers stay

```mermaid
flowchart LR
    subgraph web["permitrulebook.com"]
        Pages
    end
    subgraph device["The reader's device"]
        RoutePage["Route page"]
        Interview
        Record
    end
    Pages --> RoutePage
    Pages --> Interview
    RoutePage -->|"check yours"| Interview
    Interview --> Record
    Interview -.->|"report a wrong value"| Tracker
```

Nothing crosses the boundary from the device outward except a reader's own
click on the tracker link. Answers never leave the device.

## 4 · Site modules — which deep modules `src/lib/` is cut into

```mermaid
flowchart TB
    Pages --> RoutePage["Route page"]
    Pages --> Start["Interview"]
    Pages --> Frame
    Pages --> Facts["Dataset facts"]
    Pages --> Screen["Question screen"]
    RoutePage --> Frame
    RoutePage --> Facts
    Frame --> Facts
    subgraph interview["interview/"]
        Start --> Drawing
    end
    Start --> History
    Drawing --> Screen
    Drawing --> Search["Passport search"]
    Drawing --> Verdict
    Screen --> Search
    subgraph verdict["verdict/"]
        Verdict --> Card
        Verdict --> Reckon
        Card --> Reckon
        subgraph reckon["reckon/"]
            Reckon --> Layout
        end
    end
```

**Pages** are `src/pages/` and the page builders loose in `src/lib/`
(`make-country-page.ts`, `make-data-page.ts`, `make-feedback-page.ts`, `not-found.ts`,
`make-interview-page.ts`, `sitemap.ts`). An arrow is an import through the
module's entry. A nested module also reads
its parent's own shared files (`interview/flow/`, `verdict/lib/`,
`verdict/compose/printed-shortfall.ts`, `verdict/reckon/lib/`), drawn here as
the nesting, not as arrows.

## 5 · Script modules — which deep modules `scripts/` is cut into

```mermaid
flowchart TB
    Commands --> Smoke
    Commands --> TapCheck["Tap check"]
    Commands --> Carry
    Commands --> Browser
    Commands --> InterviewPage
    Smoke --> Browser
    Smoke --> InterviewPage["Interview page"]
    TapCheck --> Browser
    TapCheck --> InterviewPage
    subgraph browser["browser/"]
        Browser --> Walk
        Walk --> Tab
    end
    subgraph lockrun["data-lock-run/"]
        LockRun["Lock run"] --> PinBuilt["Pin built"]
    end
    LockRun --> DataLock["Data lock"]
    PinBuilt --> DataLock
```

**Commands** are the files loose in `scripts/` that `package.json` and the
workflows run (`main-smoke.mjs`, `main-measure-taps.mjs`, `carry-assets.mjs`,
`shot.mjs`, `render-assets.mjs` and the rest); the lock run is itself a
command. As in diagram 4, the walk reads its parent's Chrome, connection,
exit register and static server, and the pin-built run its parent's step
report, drawn as the nesting. The tests reach the same entries, never a file
behind one.

## The names

**Diagram 1 — permit-rulebook-data** (sibling repository; data CC BY 4.0, code MIT)

- **Sources** — the official pages and PDFs: ZAV, BOE, UGE, IND,
  service-public.gouv.fr, europa.eu, efta.int, buzer.
- **Watch** — the daily re-read (`src/watch`, GitHub Actions): strategies
  html, pdf-text (embedded-font text layer, bytes hash beside words hash) and
  link liveness; slices bind each page to its operative text; glyph
  corrections are declared data; `human_tier: 2` since 2026-09-10 (two sources a browser reads and this fetcher cannot — see the glossary); runs daily in GitHub
  Actions and, after its state is pushed, files an issue (`source-change`) per
  flag this run created or changed; a flag still open on
  the second UTC morning after it was raised is overdue and is named in one
  issue the run keeps, `overdue flags` (#62); it never makes the run red
  (#283). A red run on master keeps `watch run failed`, and the first green
  one closes it (#117). Every kept
  issue is decided in one module, `kept-issue`, and carried to the tracker by
  one CLI, built on its own so a broken build cannot silence it, that runs
  `gh` with no shell (#117); a red one is assigned to the repository's owner,
  handed in by the run, and opens with their @mention (#337). Two readers, a
  fetcher (30 s per source) and a browser (Chrome over its own protocol, 60 s
  per try, #337), and the coverage gate
  ask one module, `trust-line`, where the watch may go: the entry address, a
  redirect target, every address a name resolves to (the fetcher's; a name
  Chrome resolves for itself is the stated gap) and the page a reader lands
  on. It imports only the failure wording; the fetcher keeps only HTTP (#104).
  What a finished run says (its
  flags, its log lines and its exit code) is decided in one module, `run-says`;
  the CLI only reads, prints and writes (#72). It audits every installed
  dependency first; a known advisory at high or above turns the run red at its
  end and stops none of its reading (#24).
- **Flags** — one file per change, with the page's *excerpt* in a fenced code
  block so nothing in it acts on the issue, and every line around it ours
  (#72); walked by a person, who edits the dataset or records what was found,
  within two days.
- **Dataset** — `data/dataset.json`: 29 routes in 4 countries, 23 of them
  asked about and 6 quoted only; every numeric value with its source URL,
  verbatim quote, retrieval date and append-only history; per route its
  statements (preconditions and caveats in the source's words), its readings
  (ours, declared) and a scope value with the limbs it does not ask. A
  question whose options are rungs of one amount is marked `ordered`; a
  criterion with paths and each path carry a label; a question names a route
  only through a `{route:<id>}` slot, filled with the route's `what_it_is`
  (#151). A path answer someone else arranges (a transfer, a hosting
  agreement) is marked `is_arranged`, and only the path question may carry
  the mark (schema 0.8.3, #167). A path a card names carries its words in
  `subject` ("the IT-specialist path"), on every path of its criterion or on
  none; a precondition that binds one path names it by those words in `path`;
  an improvable question marks the answers a reader can reach by acting
  `is_attainable`, and only those make a step (schema 0.8.5, #310). Beside it `data/countries.json` (199 passport issuers, labels,
  aliases, the article a name takes; `classes.eu_eea_ch` is a rule with four
  sourced legs; and 11 territories, none a row, each with the passport its
  people hold and an official sentence that says so) and
  `schema/ruleset.schema.json`, the public contract.
- **Reader's words from the data** — the data package composes the words the
  site prints from the dataset: a country's name with its article, at a
  sentence's start and as a possessive; the scope line in two forms (where
  the reader has answered, "checked against your answers"; where not, "the
  checker asks about it"); a `{place}` filled "in <country>" or "in the
  country you move to"; and which kind of host a source is on, authority or
  consolidated text (#151). The site holds the labels; the package holds the
  facts.
- **Exclusions** — `data/exclusions.md`: what was researched and left out, by
  route, as prose plus a fenced machine twin.
- **Gates** — `npm run check`: schema and semantic validation · watch coverage
  both ways · quote fidelity (every shipped quote found in its snapshot) ·
  prose provenance (every renderable sentence is authority, ours or label,
  keyed on the declared kind) · every route and notice source, and every
  learn link, on an https host on the authority list or the
  consolidated-text list · labels on paths · words on an ordered range ·
  route names only in slots · each territory's passport on the list with an
  https source (#151) · the arranged mark only on the path question (#167) ·
  a path's words on every path of its criterion or none, distinct within a
  route, and a precondition's path one of them · an improvable question with
  answers marks some attainable, never "I don't know" (#310) · a
  Passport-only statement's `bindsOnly` names only passports the citizenship
  question offers, never beside a carve-out (`src/binds-only.ts`) · no notice,
  statement or carve-out sentence uses a screen-place word, the one set
  `src/screen-place.ts` declares and exports, which the site's sweep of drawn
  pages reads too (#407). A failing gate fails the build downstream.
  The data repository runs them on every push to master, every pull request
  and after every watch run (`check.yml`); a red check after a watch run keeps
  `check failed on master`, and the next green one closes it (#117).

**Diagram 2 — permit-rulebook** (this repository; MIT)

- **Engine** — pure functions in the data package: eligibility by
  eq/in/gte/points/any, band edges = thresholds, deciding path,
  still-reachable, points as the best row an answer satisfies, questions by
  information gain, provable single-step unlocks, notices; property tests over
  thousands of generated profiles. Whom a route statement binds is decided in
  one place, `bindsReader`: a carve-out releases the passports it names, a
  Passport-only statement (`bindsOnly`) binds only the passports it names, and
  a reader with no passport declared, or a route page, is bound by both; every
  card block, the scope line and the source list read it, and the answer
  classes count both (#407). A disjunction is judged path by path in its
  own module (`src/disjunction.ts`): it is a hard fail only when no path is
  open, every open path asks its questions, and when every path failed the
  deciding path is the nearest gap or else the open path with the fewest unmet
  rules. `reckonAskingRoutes` names, from the same walk as the asking rule,
  the routes a question is asked for and the open ones; `questions-do-work`
  checks, per destination and per rung, that an answer moves some route's
  decision (#133). `isStepGated` decides which routes wait on a step;
  `routesAJobOfferFrees` counts, per country, the routes a job offer would free
  for a reader with none, the job offer itself decided once by
  `findJobOfferAnswer` (#179); a gap is said once, exact and with its period, and a
  band open at the bottom names the line it is under (#167). The package also
  gives the site the dataset's own small lookups, each written once:
  `periodOf` (the period a field's amount is stated per),
  `ThresholdCriterion` and `thresholdsUnder` (every threshold under a
  criterion) (#299).
- **Tokens** — `tokens.css` (the design system) and `identity.css` (the
  identity pair: the tilted PR stamp over the read-date stamp, and the body
  and column every page lays out in; one source, inlined by the frame, linked
  by the interview). The one narrow/wide breakpoint is written once,
  `WIDE_FROM_PX` in `first-paint.ts`: every sheet names its side,
  `(--narrow)` or `(--wide)`, and one Vite step, `breakpoint-widths.ts`, writes
  the width in, in the build and in the suite alike (#382).
- **Frame** — what every page wears around its own content: the head (the
  CSP, the icon links, the link preview, the stylesheet), the header, the
  footer, the menu and the traffic counter's tag that closes the body.
  One deep module, `src/lib/frame/` (#299), its head parts under `head/`
  and its body parts under `body/`. Its entry, `framed-page.ts`,
  draws the six pages built as strings (route, country, data, feedback, 404,
  status) through `drawFramedPage`, a page handing over only what differs:
  its title, preview lines, own head lines, own style rules, place, facts,
  content and own scripts. It gives the interview its pieces, the masthead's
  "Rules read" stamp among them, through `makeInterviewFrame`. It
  marks the header item for the page it draws, and imports no page. Each
  page hands it the page's dataset facts, and the footer prints them; the
  frame reckons none itself (#382). Each
  page's own style rules sit beside its code, in a `.css` file read raw; the
  quote line's look, `quote-line.css`, is inlined by the frame and imported by
  the results screen, one sheet for both (#382); it also holds the look of the
  route's own links, `route-link`, worn by the card's door and by the link to
  the Authority's route page, its ↗ on screen and its address in print (#401).
- **Build** — Astro, `base` derived from `SITE_URL`, the site's address, which
  is one literal line in `pages.yml`: the deploy reads no repository variable
  (#110). An invalid dataset breaks
  the build; the social card is rendered from the dataset's own facts with a
  sidecar that makes a stale card fail CI.
- **Dist** — 38 pages (the interview, `/data/`, `/feedback/`, the status
  page, the 404, 4 country pages, 29 route pages generated from the dataset,
  never typed) plus 29 route JSON endpoints, the dataset and the countries as
  JSON, the sitemap, favicons, the social card.
- **CI** — `pages.yml`: `data-commit` chooses the data commit once (the
  lock, the newest, or the dispatch's) and hands one 40-hex sha to the jobs
  after it; beside each other, `data-check` runs the data package's whole
  check at it, and `build` builds it, then the site: build, tests with a real
  browser over `dist/`, the lint, asset truth, base-path check, the tap
  check at 390 px, then the
  carry; `deploy` waits on both. Every pull request runs the
  same checks on its own head, on the push's paths, in a concurrency group
  of its own, and shows them on its page; it never deploys, pins, announces
  or files an issue. Every checkout leaves no token on disk, and a value read
  from a file or an event is checked for its shape before it reaches the
  run's outputs (#343). The lint
  (`eslint.config.mjs`) loads Roadkeeper's preset from `roadkeeper-lint/`, which holds
  the limits, 400 lines a file and 40 a function with every line counted. The
  files over 400 lines are Ceilings in `docs/roadkeeper/ceilings.json`, each held
  to its count until within 400; every other existing breach is a Suppression
  in `eslint-suppressions.json`, whose count per file and rule cannot grow.
  The issues that pay them off carry the deadline on their milestones (#149).
  The browser harness is the deep module `scripts/browser/`, and its entry,
  `browser.mjs`, is the one way in. Every browser case, deploy job and
  real-use check opens the site through `walkSite`, the browser walk: the
  built site served for it, or a live site's root address, at `DESK` or
  `PHONE`, in a fresh profile. It returns the walker's result, the layout
  shifts of the page it ends on (#269's first-input rule, read in
  `tab/layout-shifts/`) and the pages' errors, each with its address, the first
  100 kept. It fails when a page it draws is not the screen's width, and on
  any page's error, on every page and tab it opened, so a test writes no
  error check of its own. Only the walk's own error cases and smoke expect
  errors: the lint refuses `errorsExpected` in any other test, and smoke
  places each page's errors from the walk's one list, failing on an error it
  cannot place or one past the 100. No walk loads the traffic counter from
  Cloudflare: every tab answers the counter's script and reports inside the
  browser, with an empty script by default, or, for the walks that check
  what the counter sends, the committed copy of Cloudflare's script under
  `tests/traffic-counter/` (the walk's `trafficCounter` option, explained on
  `Walk` in `walk-site.mjs`), refreshed by hand with
  `npm run traffic-counter:refresh` (#441). Any other request to another
  origin, from the page or from a tab or worker it opens, is refused and
  fails the walk, naming its address (#442). Beside it the entry
  offers `findChromePath` and `serve`, kept for the server's own HTTP tests
  (#245): `serve` serves only what is inside its folder, so an escaped `../`
  or a link leading out is not found and a path it cannot decode is a bad
  request, and it can send a page's HTML in two pieces to test a paint
  mid-parse (#230). Inside, the page a walk hands over waits on what it
  reads, never a time: the page drawn, the page at rest (no animation, no
  smooth scroll going, no request in flight), a new document drawn, or a
  condition, with one 15 s backstop. That tab is a deep module of its own,
  `tab/`, entered only through `open-tab.mjs`, so no other part of the
  harness builds its waits or gestures itself (#353). The lint refuses a
  sleep in a test. A click or an Enter returns once the page has reported its first
  input, or another document stands: Chrome reports that input only once its
  frame is presented, after the shifts the measure reads (#269). Each gesture
  brings its tab to the front through the page's own `front()` before it
  waits, since a tab the gesture opens can hide the page, and a hidden page
  presents no frame; a wait that runs out on a hidden page says so. A tab the
  gesture opens can also hide the page before its next frame, and Chrome then
  never reports that input, so the wait also ends once the page has opened a
  tab since the gesture, counted from the browser's own messages (#453).
  `BROWSER_CPU_SLOWDOWN` slows every tab, and what a walk opens is closed
  however the process leaves (`exit-register/`).
  Each command under `scripts/` is three parts, one level each: the job
  (`infrastructure`) does the work and returns what it found, its CLI
  (`presentation`) reads the arguments and words the result, and its entry
  (`main-<command>.mjs`, `main`) wires the two and is what `package.json`
  runs. Smoke is one module, `scripts/smoke`, entered through `smoke.mjs`
  (`main`), its other files in `lib/`: the job (`run-smoke.mjs`), its CLI
  (`cli-smoke.mjs`, `parseSmokeOptions`, `makeSmokeReport`,
  `makeSmokeRefusalReport`), and the dev server (`dev-server.mjs`), whose only
  caller is smoke and whose guard is `findWhyNotOurDevServer`; `npm run smoke`
  (`scripts/main-smoke.mjs`) and its tests reach only the entry. The entry
  hands the job (`smoke`) the frame's words its checks look for, from the
  copy module, which the job may not import. The dev
  server knows the server it started is this project's by
  `/countries.json`, and reaches no screen word (#247). Smoke's checks
  return what failed as declared reasons with their values, and its CLI
  holds every word of the report; the reasons, the page-load kinds and the
  `no-build` refusal are named once in `smoke-reasons.mjs` (`domain`),
  which the job and the CLI share, since they may not import each other
  (#468). A message about a missing build opens with
  the command that builds it, and every test that skips on one takes its
  reason from `tests/why-no-build.ts` and says it on stderr (#472).
  Tests and scripts reach the interview through one deep module,
  `scripts/interview-page/` (`infrastructure`), entered only through
  `interview-page.mjs`: the class `InterviewPage` seeds and opens the
  interview, answers (by script, or by hand: a real tap, or typing with
  Enter), reads the screen as a reader sees it (`readScreen`, `readCardLayout`,
  `readAnswerAt`), waits for the screen to change, and reads or clears the
  stored record. The record's text comes only from `serialize`. The question
  card's selectors and its in-page probes sit inside it, in `probes/`, and the
  lint refuses them anywhere else in `tests/` and `scripts/`: the record's
  constants and key, the card's and the search's markup, an `import()` of the
  record or with a computed path, and any arrow or function body written in a
  string. A probe a test sends into a page is a real function, passed its
  inputs, so the lint reads it too (#475). A refusal names the module's file
  and lists none of its calls, which a new call would leave stale (#487).
  `tests/browser-walk.ts` keeps the
  walk's own helpers on top of it.
  The data clone is found in one place, `findDataClonePath()` in the
  `scripts/data-lock` module, which holds the lock's rules (entered through
  `data-lock.mjs`, its reads and writes under `disk/`, its rules under
  `rules/`; it reads, pins and chooses the lock's commit, `pinData`,
  `pinBuiltCommit`, `readLockedCommit`, `chooseDataCommit`, and prints
  nothing):
  beside the site's main checkout, which git names from any worktree, so a
  builder's copy under `.claude/worktrees/` reads the clone the build reads.
  `npm run data:check`, the local green's first step and never a deploy step,
  asks offline whether that clone holds `data.lock`'s commit
  (`findCloneShortfall()` in the same module, run through
  `scripts/data-lock-run`'s `check`: nothing, or no clone · the
  commit missing · HEAD behind · diverged) and stops with one remedy chosen
  by the clone's branch: pull, merge the data master, switch to master, or
  clone; never `data:pin`, which would move the lock back (#332). Every script
  asks git through `run-git.mjs`, an argument list with no shell, and finds
  git, as `findChromePath` finds Chrome, through `findOnPath()`: PATH's absolute
  folders only, never the folder a run stands in.
  Every deploy step that reads or writes the lock runs one subcommand of
  `scripts/data-lock-run` on node 22 (`choose-commit`, `read-built-commit`,
  `pin-built`, `read-locked-commit`), which writes the step's outputs itself;
  a refusal is one line naming its reason, never the value it refused, and
  the pin job's git commit and push stay in the job's next step (#446).
  The carry (`scripts/carry-assets`)
  copies the live generation's assets into `dist/`, only from the site's own
  address and only bytes the previous build's digest list attests; it is a
  deep module whose entry, the flow (`carry.mjs`'s `carryAssets`), is given
  the live site, the build directory, the clock and the sha256 hash as ports,
  and hands back data, throwing nothing. Its domain parts are private
  (`generation/`, `outcome/`, the live answers' rules and ceilings in
  `live-deploy/`); its adapters (`live-site-over-http.mjs`,
  `build-directory-on-disk.mjs`, `sha256-digest.mjs`) and its log wording
  (`cli-carry-assets.mjs`, `sayCarryLogLines`) sit beside the command that
  wires them, `scripts/carry-assets.mjs`, which exits 0 on every path: it
  never fails the deploy (#110, #199). Beside the build, the audit job reads the
  site's lockfile: an advisory reddens the run, never holds the deploy; only
  `report` waits on it, and runs whatever its result. `report` runs last, on
  a scheduled or dispatched run's first attempt, or a rerun that built other
  than the lock, after every other job but IndexNow: what the run found
  (green, red with the jobs that did not pass, or unread with why) is decided
  as data in `scripts/deploy-finding.mjs` and worded by
  `cli-deploy-finding.mjs`; a red keeps one issue, `deploy run failed`, and the
  first green closes it, through the data package's kept-issue CLI built from
  the commit `data.lock` names (#117). Both workflows run on a named image,
  `ubuntu-26.04`, never `-latest` (#24).
- **The tap check** — one module, `scripts/tap-check`, entered through
  `tap-check.mjs`, its other files in `lib/`; `npm run measure:taps`
  (`scripts/main-measure-taps.mjs`) runs it. It measures every built page and
  every drawn screen of its seed table, each row a screen's name, its
  reader's answers (from `scripts/seeded-results.mjs`, which the verdict's
  tests import too) and the controls it must draw, from the required-controls
  table. `findProblems` (`lib/problems.mjs`) returns a measured screen's problems as data, of six
  kinds (a control under the tap floor, a sideways scroll, a Strip line
  opening on a dot, a drawn screen short of its result, a comparison with no
  Strip, a required control missing), which `tests/tap-check.test.ts` reads;
  the report only words them. A seed requiring a control the table does not
  name stops the run as the table loads (#517).
- **Pages** — GitHub Pages at the custom domain, HTTPS enforced; static files
  only; the accepted cost is no response headers of our own.

**Diagram 3 — the reader**

- **Dataset facts** — every date, count and watch-run fact a page prints,
  reckoned once, apart from any page: one deep module at `application`,
  `src/lib/dataset-facts/` (#382), entered through `reckon-dataset-facts.ts`'s
  `reckonDatasetFacts(dataset, watchState)`, with `findCountryFacts` and
  `findRouteFacts` to read one country's or route's out of it (each throws,
  naming it, where the facts hold none); its dataset-wide parts sit under
  `dataset-wide/`, a route's under `per-page/`. It reads no file, the page's
  builder hands it the watch state. It returns the **read range** (the oldest
  and newest day any quoted sentence was read, values and notices alike; its
  end is the one newest read day every "Rules read" stamp and the footer
  print), the newest value changed (values only), the counts dataset-wide and
  per country, the watch run (its last run, the sources it could not read),
  and each country's and route's stamp. For each route it holds what its page
  prints, card by card: each card's **rule card kind** (threshold, points,
  for, not-for, condition; the for card alone carries the no-permit-needed
  notice it borrows, words and quote together, when it has no quote of its
  own), the quotes, the unquoted rules, the notices, and the run's unread
  sources among them, so a route page and its stamp read one answer (#505). Every page takes its facts from one call; no
  page imports another page, and what two pages share sits in no page
  (`route-lines.ts`, `slug.ts`).
- **Route page** — rules in interview order, the rail with its label list,
  quotes with language and read date, the scope block, the data door (JSON,
  repository, tracker), one call to action that pre-scopes the interview.
  It dates only what it prints: each headline figure carries its own read
  date, and the stamp, the country cards and the liveness line read one set,
  the quotes the page prints, from its route's dataset facts. A site-wide
  page (/data/, /feedback/, the 404, the sitemap) dates the whole dataset by
  the read range's end, as the interview does (#76, #382).
  It is one deep module, `src/lib/route-page/` (#299): its entry,
  `make-route-page.ts`, composes the masthead, the rules and the aside, and its
  blocks (the rule card with its asks box, the rail, the stated blocks, the
  notices, the route figure) are private behind it; they draw the cards
  their route's dataset facts hand them. The rule card and the page's
  description read each card's kind and never decide it; only a choice of
  paths is read off the rule itself, for its layout (#505). Every quote line, here and on the
  results screen, is drawn by one function, `drawQuoteLine` in `quote.ts`:
  the quote, its host, its citation, its read day and its own source link
  (#382). The link to the route's Authority's route page ("This route on
  <host>") is drawn by one function too, `drawAuthorityRoutePageLink` in
  `quote.ts`, from the route alone: in the route page's masthead under the
  lede, and on the result card under its door (a closed row: under its
  title), before the quotes, never at a card's foot (#401).
- **Interview** — questions by information gain, then the verdict; runs
  entirely in the browser. The page, `index.astro` (`main`), is wiring alone
  around a bare `<html><head><body>` skeleton, kept there so the build can
  place its stylesheet links and its client script: it validates the
  dataset, places the document `makeInterviewPage` draws, and builds the
  browser's history adapter and the record's store and starts the
  interview, one deep module, `src/lib/interview/`, entered through
  `start-interview.ts`'s `startInterview` (#309). The document is drawn in
  Node by `makeInterviewPage(dataset, state)` in `src/lib/make-interview-page.ts`, as
  every other page's is, returning its head, the body up to the client
  script, and what follows it, so a test draws the page with no build
  (#496). Each element id the interview reads is written once: the page's
  in `interview-page-ids.ts`, the stamp's in `identity.ts`, the card's exits
  in `interview-screen.ts`, the passport search's in its own markup; an ESLint rule
  refuses a lookup by a typed id in `src/`, and a test fails when a
  stylesheet selects an id no module owns (#496). Every decision a gesture leads to (the screen,
  its lines, how it meets the reader, the beat, the save, the history move)
  comes from one pure step, `stepInterview`; the drawing only applies it.
  The drawing is a deep module nested in the interview, `draw/`, entered
  through `drawing.ts`'s `openDrawing` (uncover, drawStep); the screens it
  draws and their parts (the drawing surface with its beat, masthead, ledger,
  landing, paint) are private under `draw/screen/` (#261, #496).
  The question screen's markup, which the build's first paint and the
  drawing both draw from, is one deep module, `src/lib/interview-screen/`,
  entered through `interview-screen.ts`: the card (`drawQuestionCard`), its
  masthead, the ledger's rows and set-aside line, the resumed line and the
  first paint's stand-ins; the asked-for line, the options and the exits are
  private under its `lib/`, and the not-checked mark is drawn there too.
  The browser's history is a deep module of its own behind a port,
  `interview-history`, entered through `interview-history.ts`'s
  `openInterviewHistory` (#309), so Back across two tabs is tested in Node;
  Back names where it goes and never the screen it is on. The passport search
  is a module whose controller holds no DOM, `country-search`, entered through
  `country-search.ts` (#309), and an arrival is one call,
  `decideArrival` (#208). The verdict is one deep module, `src/lib/verdict/`
  (#167), entered through `verdict.ts` (#310): `composeVerdict` decides everything
  the results screen says (the headline and masthead, the groups and their
  order, each card with its rail and gap, the steps, the job offer line, the
  arranged line, the folds), drawing the body from the layout in
  `compose/body-html.ts`, and `drawVerdict` hands the interview the notices
  and that body, with its own stylesheet; the interview only paints,
  announces and records one history entry per verdict. Steps are only what
  the reader can do; what a job offer would open and what someone else
  arranges are said beside them, never counted as steps.
  Inside the verdict, its reckoning is a deep module of its own,
  `src/lib/verdict/reckon` (#372), at `application`, with no copy word or
  markup, entered only through `reckon-verdict.ts`'s `reckonVerdict` and its
  types. `composeVerdict` asks it everything: which results are in view, whether a
  notice answers outright, the steps and what each arranged answer or a job
  offer would open, and the layout, reckoned once as data by `reckonLayout`: each
  section's groups in order, each fold's rows, which country sections open
  (any holding something the reader can act on), the strip's and each tally's
  numbers with each country's mark, the lead country (the one named at
  question 3, on the four-country result; #420), the Steps line, typed by the
  layout's kind (one country: a count of steps or none, linked to that
  country; four countries: a count per country; #511), whether the Choice
  line is drawn, and the headline's kind, its nearest route and the written
  state's key. The layout is a deep module nested in the reckoning,
  `reckon/layout` (#511), entered through `layout.ts`; the headline's
  reckoning, the route standings and the not-yet group are its own files under
  its `lib/`, and the layout hands the headline and the not-yet group the
  data package's reads they need, so those files import nothing outside the
  project. What the reckoning's entry and the layout both read (results in
  view, the steps and their keys, money shortfalls, figure gaps, the layout's
  types) sits in the reckoning's own `lib/`, which is no module. Beside the groups, each
  route's **route standing**, by its id: its money shortfall, what it is
  measured on (the deciding criterion, the reader's band, and where the band
  stands against each amount the rail draws), its figure gaps, its live
  unknowns, and whether its row opens. Each step's place says whether its
  title is a bounded gap and how each route it opens would stand with the
  step taken.
  The files that draw read that layout and hold only words and cards;
  `drawn-cards.ts` draws each route's and step's card once, by its id, and
  `find-route-standing.ts` finds a route standing, a step or a step's place
  for the drawing. A card's quote lines come in reading order, the path it
  was met through first and a path not taken's dimmed, a sentence contained
  in a longer one from the same page drawn once, the first two in view and
  the rest under "N more quotes" (`provenance.ts`); the masthead draws the
  Steps line (`steps-line.ts`) under its rule (#420).
  A Card is one deep module inside it, `compose/card` (#184): its entry,
  `cards.ts`, gives a route's full card (`drawFullCard`), a Not yet row and a
  closed row (`drawNotYetRow`, `drawClosedRow`), a step's card
  (`drawStepCard`) and a Notice's card (`drawNotice`), one block file each
  under `blocks/`, and the parts they share (the route statements, the rail,
  the provenance, the path line, the reason lines) are private behind it. A
  full card says the
  path it was met through, and each other path's unmet rule in the reader's
  own answer; a precondition bound to a path the card did not take is left
  off it, its count and its sources (#310). A money shortfall is decided in
  the reckon module, in numbers, by `decideMoneyShortfall`; `printed-shortfall.ts`
  formats its amounts once, and `copy/verdict.ts` says it side by side as the
  card's note, a step's reach and the headline's emphasis.
  Every word a screen prints lives in `src/lib/copy/`, one file per screen or
  part, read by name, the footer's, the owner's name and the licence's
  included; tests read from it the words they check, apart from a whole
  composed sentence a test states as its expected value (#382). Its first paint is one module, `src/lib/first-paint.ts` (#66).
  An inline head script reads the record, the link and the width before
  anything paints, and writes a cover and the first-paint seeds on `<html>`.
  The stylesheet it renders hides what each cover hides. The interview takes the
  covers off once, as it draws the reader's first screen, so no arrival moves
  the page. The box takes no room until the ledger after it is parsed, so a
  page arriving in pieces paints where it stays (#236).
  The masthead has one writer per screen: a question screen's is
  `composeQuestionMasthead`, beside the question card; a results or notice
  screen's is composed inside the verdict module and carried by the screen
  as data, so no question screen can carry a claim about a comparison (#172).
  Its own markup is one emphasis, and every other word, the dataset's
  included, is escaped (#25).
  A question card a gesture draws comes with a beat: it fades in, and for
  `--motion-beat` (`tokens.css`) every commit of an answer, click or Enter, is
  refused in one place, motion or none. The first paint and the verdict have
  none (#86).
  A question fewer than all the open routes read carries its asked-for line,
  drawn from `reckonAskingRoutes`: the routes by name and country, or counted
  per country past two. A pencil change of answer replays the interview, and
  the answers no route reads any more are named once as set aside in the
  declared panel (its folded summary on a phone); a money row answered
  "Doesn't apply…" keeps its pencil (#133).
  Every screen but `/data/` speaks the reader's words, not the model's: no
  "scored", "rule set" or "this interview" (GLOSSARY, Scope statement). A
  link to a source says whose page it is ("Official page", or "Consolidated
  text on buzer.de"), and the link to the route's own page at the authority
  names its site ("This route on bamf.de"); a notice links at its foot only
  to a page it sends the reader to; an abbreviation is explained the first time each page
  uses it (`src/lib/gloss.ts`, results cards included); a criterion with
  paths is headed by its label with one line per path; the passport search
  answers a territory with the passport its people hold. One walk over every
  page the build draws (`tests/reader-pages.ts`) holds these (#151).
  Every screen fits a phone's width whatever the data writes. A card's link
  to its Authority's route page, its Learn links and its status label wrap. A link's ↗ is joined to
  its last word, and a single word longer than the line breaks. The same
  walk draws every screen at 390 px, every walk once per passport a Notice
  names, and a second time with its text widened, so text that cannot wrap
  goes red on any machine's fonts (#349).
- **Record** — localStorage (legacy key migrated) or nothing; a print
  stylesheet for a paper copy. A record longer than any the page writes
  (8 KB) is no record, and is never parsed (#25). Start over clears it on
  every address: a shared device keeps nothing of a reader (#208).
- **Tracker** — `permit-rulebook-data/issues` with `bug`, `design-flaw`,
  `new-need`; reached only by the reader's own click.

Not yet real-green (s6): the phone walk on the live site, the isolated v1-gate
critique's blockers cleared, and the announcement.
