# Dependency rules

## Modules
<!-- a deep module's folder per line, or none; `folder/*` declares every folder directly under it -->
- `scripts/browser`
- `scripts/browser/tab`
- `scripts/browser/walk`
- `scripts/carry-assets`
- `scripts/data-lock`
- `scripts/data-lock-run`
- `scripts/data-lock-run/pin-built`
- `scripts/interview-page`
- `scripts/tap-check`
- `src/lib/country-search`
- `src/lib/dataset-facts`
- `src/lib/frame`
- `src/lib/interview`
- `src/lib/interview/draw`
- `src/lib/interview-history`
- `src/lib/interview-screen`
- `src/lib/route-page`
- `src/lib/verdict`
- `src/lib/verdict/compose/card`
- `src/lib/verdict/reckon`
- `src/lib/verdict/reckon/layout`

## Levels
<!-- innermost first; changing them takes an ADR -->
1. domain — business rules and pure computation; no disk, clock, network or process
2. application — use cases, and the ports outer levels implement
3. infrastructure | presentation — adapters at the ports (a database gateway, an HTTP client), and the UI, CLI or HTTP handlers; same ring
4. main — wiring that builds the adapters and hands them to the application, and a deep module's entry that wires its levels; dropped when nothing wires

## Rules
<!-- for the reader; the check does not read this section -->
- Dependencies point inward: a file depends on its own level or an inner one. A file of mixed levels counts as its outermost.
- Two levels on the same ring never depend on each other.
- A file names one level; a deep module may hold several.
- A deep module's one entry is the one source file at its root; everything else sits in folders under it (such as `lib/`), which are not modules unless declared.
- Code and tests reach a deep module only through its entry; what is inside it, inner modules too, is private.
- Deep modules nested in one parent, and top deep modules, never depend on each other in a cycle.
- An exception never hides a cycle.

## Exceptions
<!-- a dependency allowed until a version or a date; a line naming one file covers only that file's mixed levels, never its edges -->
- `scripts/deploy-finding.mjs` — decides the deploy's finding and words its Kept issue; the words move to `cli-deploy-finding.mjs` in #221 (v1.2.13)
- `scripts/carry-assets/outcome/outcome-lines.mjs` — decides the carry's outcomes and words its log lines; the words move to a CLI file in #221 (v1.2.13)
- `scripts/carry-assets/carry.mjs` — runs the carry and words its digest list's log lines; the words move to a CLI file in #221 (v1.2.13)

## Tests
<!-- test file patterns: * within a folder, ** across folders -->
- `tests/**`

## Ignore
<!-- generated files, such as build output -->
- `src/*.d.ts`
- `dist/**`
- `.astro/**`
- `.run/**`
- `docs/**`
- `.claude/**`
- `tests/traffic-counter/beacon.min.js`

## Relations
<!-- association, aggregation or composition, where the code cannot show them -->
- association: `scripts/browser/tab/page/tab-gestures.mjs` → `scripts/browser/tab/page/tab-waits.mjs`
- association: `scripts/browser/tab/page/tab-page.mjs` → `scripts/browser/tab/page/tab-waits.mjs`
- association: `scripts/browser/tab/page/tab-page.mjs` → `scripts/browser/tab/page/tab-gestures.mjs`
- association: `scripts/browser/tab/page/tab-page.mjs` → `scripts/browser/tab/page/tab-events.mjs`
