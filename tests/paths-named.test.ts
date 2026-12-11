import { describe, expect, it } from "vitest";
import {
  criterionPhrase, evaluate, isLocalization,
  type Criterion, type Profile, type Route,
} from "permit-rulebook-data";
import { ANY_PATH, EITHER_PATH } from "../src/lib/copy/route-page.js";
import { makeRoutePage } from "../src/lib/route-page/make-route-page.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { DESK, type PageOnSite } from "../scripts/browser/browser.mjs";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { skipReason, warnNotWalked, walkBuiltSite } from "./browser-walk.js";
import { walkFrom } from "./reader-pages.js";
import { PAINTED_AS_COMPOSED, listEveryDrawnRoute, composePaintedAsComposedScript, composeVerdictFor } from "./verdict-cards.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * #155 (rulings 12–13 of #92): a criterion with paths is named by its own
 * label, capitalised at a heading's start, and its card lists each path on a
 * line of its own under the path's label. A results card names it by the same
 * label. The labels are the dataset's; the lead-in is the copy module's.
 */

type Disjunction = Extract<Criterion, { op: "any" }>;

// The shortage Blue Card, whose card carries the degree-or-IT criterion with paths.
const SHORTAGE = "de-blue-card-shortage";
const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const unescapeText = (html: string): string =>
  html.replace(/<[^>]*>/g, "").replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();

/** A criterion that names a figure is headed by the fact it measures. */
function statesFigure(criterion: Criterion): boolean {
  let found = false;
  const look = (part: Criterion) => {
    if (part.op === "gte" || part.op === "points") found = true;
    if (part.op === "any") for (const path of part.paths) path.criteria.forEach(look);
  };
  look(criterion);
  return found;
}

/** The criteria with paths a route's page draws as cards of their own. */
const listCriteriaWithPaths = (route: Route): Disjunction[] =>
  route.criteria.filter((c): c is Disjunction => c.op === "any" && !isLocalization(c));

/** Each rule card on a rendered route page: its heading, and its markup. */
function listRuleCards(html: string): { heading: string; html: string }[] {
  return html.split('<article class="rule">').slice(1).map((part) => {
    const card = part.slice(0, part.indexOf("</article>"));
    return { heading: unescapeText(/<h2>([\s\S]*?)<\/h2>/.exec(card)?.[1] ?? ""), html: card };
  });
}

const drawRoutePageFor = (routeId: string): string => {
  const address = listRouteAddresses(SHIPPED_DATASET).find((a) => a.route.id === routeId);
  if (!address) throw new Error(`precondition: ${routeId} has a page`);
  return makeRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE).html;
};

// The title these cases have always sat under; every block below repeats it, so each case keeps its id.
const ON_ITS_ROUTE_PAGE = "#155 a criterion with paths on its route page";

describe(ON_ITS_ROUTE_PAGE, () => {
  it("every such card is headed by the criterion's label, capitalised, where it names no figure", () => {
    let seen = 0;
    for (const { route } of listRouteAddresses(SHIPPED_DATASET))
      for (const criterion of listCriteriaWithPaths(route).filter((x) => !statesFigure(x))) {
        seen++;
        const headings = listRuleCards(drawRoutePageFor(route.id)).map((card) => card.heading);
        expect(headings, `${route.id}: ${criterion.label}`).toContain(capitalise(criterion.label));
      }
    expect(seen, "precondition: some page draws a criterion with paths").toBeGreaterThan(0);
  });

  it("the shortage route's card is headed by its label and lists one line per path under the path's label", () => {
    const route = listRouteAddresses(SHIPPED_DATASET).find((a) => a.route.id === SHORTAGE)!.route;
    const [choice] = listCriteriaWithPaths(route).filter((c) => !statesFigure(c));
    expect(choice, "precondition: the shortage route carries its degree-or-IT criterion").toBeDefined();
    const card = listRuleCards(drawRoutePageFor(SHORTAGE)).find((x) => x.heading === capitalise(choice!.label));
    expect(card, "no card is headed by the criterion's label").toBeDefined();
    expect(unescapeText(/<p class="plain">([\s\S]*?)<\/p>/.exec(card!.html)?.[1] ?? "")).toBe(EITHER_PATH);
    const lines = [...card!.html.matchAll(/<ul class="paths">([\s\S]*?)<\/ul>/g)]
      .flatMap((m) => [...m[1]!.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((li) => unescapeText(li[1]!)));
    expect(lines).toHaveLength(choice!.paths.length);
    choice!.paths.forEach((path, i) => {
      expect(lines[i]!.startsWith(`${capitalise(path.label)}: `), lines[i]).toBe(true);
      for (const pathCriterion of path.criteria) expect(lines[i]).toContain(criterionPhrase(SHIPPED_DATASET, pathCriterion));
    });
  });
});

describe(ON_ITS_ROUTE_PAGE, () => {
  it("a criterion with more than two paths is not introduced as 'either'", () => {
    let seen = 0;
    for (const { route } of listRouteAddresses(SHIPPED_DATASET))
      for (const criterion of listCriteriaWithPaths(route).filter((x) => x.paths.length > 2)) {
        seen++;
        const card = listRuleCards(drawRoutePageFor(route.id)).find((ruleCard) => ruleCard.html.includes('<ul class="paths">') &&
          criterion.paths.every((p) => ruleCard.html.includes(`<li>${capitalise(p.label)}: `)));
        expect(card, `${route.id}: ${criterion.label}`).toBeDefined();
        expect(card!.html, `${route.id}: ${criterion.label}`).toContain(`<p class="plain">${ANY_PATH}</p>`);
      }
    expect(seen, "precondition: some page draws a criterion with three paths").toBeGreaterThan(0);
  });
});

/** A reader for whom no path of the shortage card's degree-or-IT criterion is
 * open: no qualification and no IT work. Every other question the interview
 * would ask takes its first option, so the record lands on the verdict. */
function makeReaderFailingEveryPath(): Profile {
  const start: Profile = {
    destination: "de", citizenship: "IN", situation: "offer", qualification: "none", occupation_it: "no",
  };
  return walkFrom(start, (q) => q.options[0]!.value).answers;
}

describe("#155 a results card names a failed criterion with paths by its label, from the verdict", () => {
  it("the shortage card's verdict line, for a reader no path is open to, says the criterion's label", () => {
    const reader = makeReaderFailingEveryPath();
    const result = evaluate(SHIPPED_DATASET, reader).find((r) => r.route.id === SHORTAGE)!;
    const choice = result.criteria.find((cr) => cr.criterion.op === "any" && !isLocalization(cr.criterion))!;
    expect(choice.outcome, "precondition: the criterion fails").toBe("fail");
    expect(choice.path, "precondition: no path decided it").toBeUndefined();
    const label = (choice.criterion as Disjunction).label;
    const name = result.route.name.split(" (")[0]!;

    // Each card the verdict draws whose title names the route, and its
    // verdict line: a row's reason, or a card's sentence under its title.
    const lines = listEveryDrawnRoute(composeVerdictFor(reader))
      .filter((c) => unescapeText(/<(?:h3|span class="hold-name")>([\s\S]*?)<\/(?:h3|span)>/.exec(c.html)?.[1] ?? "").includes(name))
      .map((c) => unescapeText(/<(?:span class="hold-why"|p class="why")>([\s\S]*?)<\/(?:span|p)>/.exec(c.html)?.[1] ?? ""));
    expect(lines, "the shortage card is not on the results").toHaveLength(1);
    expect(lines[0]).toContain(label);
  });
});

const skipped = skipReason();
if (skipped) warnNotWalked("#155's results card", skipped);

describe.skipIf(skipped !== null)("#155 a results card names a failed criterion with paths by its label", () => {
  it("the shortage card's verdict line, for a reader no path is open to, says the criterion's label", async () => {
    // The card and its line are the verdict's (the case above); the page
    // paints the verdict the reader's record composes.
    const reader = makeReaderFailingEveryPath();
    const seen = await walkBuiltSite(async (site: PageOnSite) => {
      const interview = new InterviewPage(site);
      await interview.seed(reader);
      await interview.open();
      return {
        state: (await interview.readScreen()).screen,
        painted: JSON.parse(await site.page.evaluate(composePaintedAsComposedScript(composeVerdictFor(reader)))),
      };
    }, DESK) as { state: string; painted: typeof PAINTED_AS_COMPOSED };

    expect(seen.state).toBe("results");
    expect(seen.painted).toEqual(PAINTED_AS_COMPOSED);
  }, 120000);
});
