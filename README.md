# Permit Rulebook

[![The results screen for a reader comparing all four countries with an offer
in Germany: Germany comes first and open, the step that would unlock more sits
under the headline, a line says choosing between the two open routes is the
reader's, and each quote carries its source, the day it was read and a link of
its own to the official page](docs/media/results-2026-11-23.png)](https://permitrulebook.com)

**Status: no longer maintained.** Work stopped on 2026-12-11. The site stays
online, but nothing re-reads its sources any more, so an authority may have
changed a rule since the date printed beside it.

**Every route, quoted and dated.** A person answers a few questions and
[permitrulebook.com](https://permitrulebook.com) shows which work-permit routes
across Germany, France, Spain and the Netherlands fit them, which are close by
how much, and what one step would open more — every number carrying the
authority's own sentence and the day it was read. The rules themselves live in
a repository of their own —
**[permit-rulebook-data](https://github.com/OytunOnal/permit-rulebook-data)**,
open data under CC BY 4.0: every route as JSON, every value with its quote,
its source page and its read date, and the watch that re-read all of them
daily until the project stopped. This repository is the site; that one is the ruleset.

**Who it is for.** Someone weighing a move to one of those four countries who
wants the rules rather than an opinion — and anyone who needs the ruleset
itself.

**What it does now** — v1.2.8, from its
[release](https://github.com/OytunOnal/permit-rulebook/releases/tag/v1.2.8):

> Public at https://permitrulebook.com: 29 routes across Germany, France,
> Spain and the Netherlands — 23 checked against a reader's answers, 6 quoted
> and dated but not checked, each with a page of its own — and 189 quoted
> values, each carrying the authority's sentence, its page and the day it was
> read. The watch re-reads the sources every morning. What changed since
> v1.2.7: a result comparing the four countries leads with the one the
> reader's offer is in; each sentence is quoted once on a card, the ones the
> reader met it through first, with the rest one tap away; the steps that
> would unlock more and, where several routes are open, the fact that
> choosing is the reader's, stand on the first screen; each quote's link is
> its own source, apart from the authority's page about the route; a note
> about one passport reaches only its holders; and on a phone every country
> header is easy to tap. The isolated walk: 38/50 on RUBRIC 1.3, no blocker.
> 1436 + 1384 tests. (2026-11-23)

**How to run it.** Both repositories side by side — the site reads the dataset
package from the sibling directory its manifest names. Tried from a fresh clone
on 2026-11-23:

```
git clone https://github.com/OytunOnal/permit-rulebook-data.git && git clone https://github.com/OytunOnal/permit-rulebook.git && cd permit-rulebook-data && npm ci && npm run build && cd ../permit-rulebook && npm ci && npm run build
```

Then `npm run dev` for the site, `npm test` for the suite.

**Feedback.** A wrong value, a route that is missing, a screen that misleads:
the [issue tracker](https://github.com/OytunOnal/permit-rulebook-data/issues/new/choose),
under `bug`, `design-flaw` or `new-need`.

**Licence.** Code MIT ([LICENSE](LICENSE)); the dataset it reads is
[CC BY 4.0](https://github.com/OytunOnal/permit-rulebook-data/blob/master/data/LICENSE) —
use it, cite it, link back. [Sponsor this
work](https://github.com/sponsors/OytunOnal) — small, optional, and not what
the site runs on.

## What it is

A static site with no backend. It asks a person a few questions, compares their
answers against published official rules, and shows what fits, what is close,
and which single step would change that. Nothing they answer leaves their
device: the evaluation runs in the browser, there is no server to send it to,
and the record is kept in the browser's own storage or not at all.

Beside the interview there is a page for every route in the dataset, at
`/{country}/{route}` — `/germany/eu-blue-card-general` and twenty-eight others.
A route page describes the rules and never rules on the reader: every number on
it is the authority's own sentence, with the page it came from, the day it was
read, and the language it is written in. Each one carries its own door to the
data: **this route as JSON**, at `/{country}/{route}.json`, beside the dataset
and the tracker.

Permit Rulebook makes no immigration decision and no authority is bound by
these results — it compares published values with what you declare, nothing
more.

## How it is put together

The shape of the two repositories, the boundary between them and what crosses
it: [docs/roadkeeper/ARCHITECTURE.md](docs/roadkeeper/ARCHITECTURE.md).

- `src/pages/index.astro` — the interview's page: it builds the browser's
  history and the record's store and starts the interview
- `src/lib/interview/` — the interview and the results, client-side
- `src/pages/[country]/[route].astro` — one page per route, generated
- `src/lib/route-page/` — the whole route page, built as a string so a test
  can read exactly what ships
- `src/lib/copy/` — every word a reader reads, one file per screen or part;
  the name, the tagline and the disclaimer in `frame.ts`
- `tokens.css` — the design tokens every screen is built inside

The rest of the commands, and what each is for:

```
npm run dev            # astro dev
npm test               # vitest — includes the browser-driven cases
npm run smoke          # load the real pages in a real browser, dev and dist
npm run measure:taps   # every control at 390 px on the built site
npm run check:base     # build under a subpath and read every link back
npm run assets         # re-render the favicon and the social card (needs Chrome)
```

`SITE_URL` sets where the build believes it lives; every absolute URL a link
preview reads follows it. Unset, it uses `https://permitrulebook.com`. After
each deploy that publishes something — a push, the daily rebuild, the data
watch's dispatch — the workflow tells Bing which addresses changed over
[IndexNow](https://www.indexnow.org/): one POST of every sitemap address,
vouched for by the public key file at the site's root (`public/<key>.txt`),
and never from a manual run or a re-run. A red daily rebuild or dispatched
deploy opens one issue, `deploy run failed`, naming the jobs that did not pass
and whether the day's page was published; the next green one closes it.

## The data

The rules live in their own repository and are usable on their own under
CC BY 4.0. Every threshold, condition and statement carries a source URL, a
verbatim quote, a retrieval date and its change history; a value without
provenance fails validation and cannot build. A daily workflow re-reads every
source and files an issue when one moves. How to change a value or add a route
is in that repository's
[CONTRIBUTING.md](https://github.com/OytunOnal/permit-rulebook-data/blob/master/CONTRIBUTING.md).

## Support

If this is useful and you want it to keep being maintained, [sponsorship is
welcome](https://github.com/sponsors/OytunOnal). Nothing here is behind
it: the site is free, the data is open, and it stays that way.
