import { describe, expect, it } from "vitest";
import { escapeHtml, escapeAttribute } from "../src/lib/escape-html.js";
import { createPageGlossary } from "../src/lib/gloss.js";
import { drawVerdict, composeVerdict } from "../src/lib/verdict/verdict.js";
import { drawQuestionCard, drawSetAside } from "../src/lib/interview-screen/interview-screen.js";
import { buildRoutePage, buildRoutePages } from "../src/lib/route-page/route-page.js";
import { buildCountryPages } from "../src/lib/country-page.js";
import { buildDataPage } from "../src/lib/data-page.js";
import { buildInterviewPage } from "../src/lib/interview-page.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { reckonSocialCardFacts, drawSocialCard } from "../src/lib/social-card.js";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import {
  countryVocabulary, deriveBands, deriveQuestions, forEachCriterion, shortLabelOf, type Dataset, type Profile,
} from "permit-rulebook-data";
import { sayFigureGapSentence, sayShortOn } from "../src/lib/copy/verdict.js";
import { DUTCH_JOB_OFFER_ON_FOUR } from "../scripts/seeded-results.mjs";
import { copyOfDataset } from "./copy-of-dataset.js";
import { expectAtLeastTheFewestPages } from "./fewest-pages.js";
import { PERSONA_A, PRIYA } from "./personas.js";
import { readBuiltPages, drawPages, type ReaderPage } from "./reader-pages.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { warnBuildNotTested, sayWhyNoBuild } from "./why-no-build.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * A value going into an attribute has to be escaped for an attribute.
 *
 * `escapeHtml` leaves quotation marks alone — right in text, wrong between quotes: a
 * name or a URL carrying a `"` closes the attribute and everything after it
 * becomes markup.
 *
 * Nothing in the dataset carries a quotation mark today. That is the reason to
 * pin it, not a reason to leave it.
 */

/** Why the built pages cannot be read here, or null when they can. */
const noBuild = sayWhyNoBuild("dist/");
if (noBuild) warnBuildNotTested("the attributes the build writes", noBuild);

/** Checks no attribute on `pages` runs into markup, which is what an unescaped
 * quote produces: nothing in a value may open a tag. */
function expectNoBrokenAttribute(pages: ReaderPage[]): void {
  for (const { where, html } of pages)
    for (const attribute of html.matchAll(/(?:href|src|content|title|value|aria-label|datetime)="([^"]*)"/g))
      expect(attribute[1], `${where}: ${attribute[0].slice(0, 80)}`).not.toMatch(/<[a-zA-Z/]/);
}

describe("nothing reaches an attribute unescaped", () => {
  it("escapes the character that closes an attribute", () => {
    const hostile = 'https://example.org/a"b?q=\'c\'&d=1';
    expect(escapeAttribute(hostile)).not.toContain('"');
    expect(escapeAttribute(hostile)).toContain("&quot;");
    expect(escapeAttribute(hostile)).toContain("&#39;");
    expect(escapeAttribute(hostile)).toContain("&amp;");
  });

  it("a hostile value survives a rendered page without escaping the attribute", () => {
    // The dataset with a quotation mark in the places a page puts in an
    // attribute: the route's name, and the URL a link points at.
    const wrecked = copyOfDataset();
    const country = wrecked.countries[0]!;
    const route = country.routes[0]!;
    route.name = 'A "quoted" route';
    route.info_url = 'https://example.org/a"b';
    const html = buildRoutePage(wrecked, listRouteAddresses(wrecked)[0]!, PINNED_WATCH_STATE).html;
    expectNoBrokenAttribute([{ where: "route page", html }]);
    expect(html).not.toContain('href="https://example.org/a"b"');
    expect(html).toContain("&quot;");
  });

  it("and no page carries a broken attribute", () => {
    const pages = drawPages(PINNED_WATCH_STATE);
    expectAtLeastTheFewestPages(pages, "the builders drew too few pages");
    expectNoBrokenAttribute(pages);
  });

  // The policy, the stylesheet links and the client script's tag are written by the build alone.
  it.skipIf(noBuild !== null)("and the build writes no broken attribute into a built page", () => {
    const pages = readBuiltPages();
    expectAtLeastTheFewestPages(pages, "the build wrote too few pages");
    expectNoBrokenAttribute(pages);
  });
});

/** A tag a dataset value could carry. */
const TAG = "<img src=https://example.org/x>";
/** What TAG reads as once escaped. */
const TAG_AS_TEXT = "&lt;img src=https://example.org/x&gt;";

/** The middle band of a field's derived bands. */
const findMiddleBand = (seen: Dataset, field: string): string => {
  const bands = deriveBands(seen, field);
  return bands[Math.floor(bands.length / 2)]!.id;
};
/** A German job offer that leaves the Opportunity Card open beside the work
 * routes: its funds question is asked for that one route (asked-for.test.ts). */
const makeGermanyJobOffer = (seen: Dataset): Profile => ({
  destination: "de", citizenship: "IN", situation: "offer", qualification: "degree", qualification_recent: "no",
  recognition_de: "not_assessed", experience_5y: "2plus", experience_7y: "3to5", occupation_shortage: "yes",
  occupation_it: "no", salary_eur_year: findMiddleBand(seen, "salary_eur_year"), german: "a1", english: "b2",
  age_band: "a30to35", de_stay6m: "no", partner_ck: "no",
});

/** The asked-for line on the funds question of that walk, or "" where none is drawn. */
function drawAskedForLine(seen: Dataset): string {
  const question = deriveQuestions(seen).find((q) => q.field === "funds_eur_month")!;
  const html = drawQuestionCard({
    dataset: seen, question, answers: makeGermanyJobOffer(seen), asked: [], editing: null, total: 10, glossary: createPageGlossary(),
  });
  return /<p class="asked-for"[^>]*>[\s\S]*?<\/p>/.exec(html)?.[0] ?? "";
}

describe("nothing from the dataset reaches the asked-for line's or the set-aside line's markup", () => {
  it("a route's name and a country's name with a tag in them are drawn as text in the asked-for line", () => {
    const wrecked = copyOfDataset();
    const germany = wrecked.countries.find((c) => c.code === "DE")!;
    germany.name = TAG;
    germany.routes.find((r) => r.id === "de-chancenkarte")!.name = TAG;
    const line = drawAskedForLine(wrecked);
    // The line names the route, so both values are in it to be escaped.
    expect(line, "the walk draws no asked-for line").toContain('data-route="de-chancenkarte"');
    expect(line).not.toContain("<img");
    expect(line).toContain(TAG_AS_TEXT);
  });

  it("a field's short label with a tag in it is drawn as text in the set-aside line", () => {
    const wrecked = copyOfDataset();
    wrecked.fields.find((f) => f.id === "fr_degree")!.short_label = TAG;
    const html = drawSetAside(wrecked, ["fr_degree"]);
    expect(html, "no set-aside line drawn").toContain('data-set-aside="fr_degree"');
    expect(html).not.toContain("<img");
    expect(html).toContain(TAG_AS_TEXT);
  });
});

/**
 * The dataset with a tag in every display string the verdict draws from it:
 * each route's and country's name, each field's subject and short label, and
 * each answer's label and short phrase — the job offer line names the offer and
 * the fields' subjects, the arranged line the arranged answers.
 */
function wreckForTheVerdict(): Dataset {
  const wrecked = copyOfDataset();
  for (const country of wrecked.countries) {
    country.name = `${country.name} ${TAG}`;
    for (const route of country.routes) route.name = `${route.name} ${TAG}`;
  }
  for (const field of wrecked.fields) {
    field.subject = `${field.subject} ${TAG}`;
    if (field.short_label) field.short_label = `${field.short_label} ${TAG}`;
    for (const option of field.options ?? []) {
      option.label = `${option.label} ${TAG}`;
      if (option.short) option.short = `${option.short} ${TAG}`;
    }
  }
  return wrecked;
}

/** The explorer of s23: all four countries, no offer — the job offer line's reader. */
const EXPLORER: Profile = {
  destination: "all", citizenship: "IN", situation: "none", qualification: "degree", recognition_de: "unknown",
  occupation_shortage: "unknown", experience_5y: "2plus", experience_7y: "3to5", german: "none", english: "c1",
  nl_recent_grad: "no", top200_grad: "unknown", funds_eur_month: "band_1", age_band: "u30", de_stay6m: "no",
  partner_ck: "no",
};
/** An offer in Berlin: steps to take, and the arranged line after them. */
const BERLIN_JOB_OFFER: Profile = {
  destination: "de", citizenship: "TR", situation: "offer", situation_country: "de", qualification: "degree",
  recognition_de: "unknown", occupation_shortage: "yes", occupation_it: "yes", experience_5y: "lt2",
  experience_7y: "3to5", german: "a1", english: "c1", funds_eur_month: "band_1", salary_eur_year: "band_5",
  age_band: "a30to35", de_stay6m: "no", partner_ck: "no",
};

/** Everything a verdict paints from these answers: its masthead and its body. */
const drawPainted = (seen: Dataset, answers: Profile): string => {
  const verdict = composeVerdict(seen, answers, { cameFrom: null, answered: Object.keys(answers).length });
  const masthead = verdict.action.masthead;
  return [masthead.headline, masthead.sublineHtml ?? escapeHtml(masthead.subline), drawVerdict(verdict)].join("");
};

describe("nothing from the dataset reaches the verdict's markup unescaped (#167)", () => {
  const readLine = (html: string, className: string): string =>
    [...html.matchAll(new RegExp(`<p class="${className}">[\\s\\S]*?</p>`, "g"))].map((m) => m[0]).join("");

  it("the job offer line draws the offer and the fields it names as text", () => {
    const html = drawPainted(wreckForTheVerdict(), EXPLORER);
    const jobOfferLine = readLine(html, "job-offer-line");
    expect(jobOfferLine, "precondition: the explorer reads a job offer line").not.toBe("");
    expect(jobOfferLine).toContain(TAG_AS_TEXT);
    expect(html).not.toContain("<img");
  });

  it("the arranged line draws the arranged answers as text", () => {
    const html = drawPainted(wreckForTheVerdict(), BERLIN_JOB_OFFER);
    const arranged = readLine(html, "arranged-line");
    expect(arranged, "precondition: the offer-holder reads an arranged line").not.toBe("");
    expect(arranged).toContain(TAG_AS_TEXT);
    expect(html).not.toContain("<img");
  });
});

/** What `draw` returns, run with the Netherlands' name in the country list
 * carrying a tag; the list is put back after. */
function runWithTaggedNetherlands<T>(draw: () => T): T {
  const netherlands = countryVocabulary.countries.find((c) => c.code === "NL");
  if (!netherlands) throw new Error("precondition: the country list holds the Netherlands");
  const name = netherlands.name;
  netherlands.name = `${name} ${TAG}`;
  try {
    return draw();
  } finally {
    netherlands.name = name;
  }
}

describe("nothing from the country list reaches the first screen's country phrases unescaped", () => {
  const composeDutchOfferVerdict = () =>
    composeVerdict(SHIPPED_DATASET, DUTCH_JOB_OFFER_ON_FOUR, { cameFrom: null, answered: Object.keys(DUTCH_JOB_OFFER_ON_FOUR).length });

  it("the Steps line draws a country's phrase as text", () => {
    const stepsLine = runWithTaggedNetherlands(() => composeDutchOfferVerdict().action.masthead.stepsLineHtml ?? "");
    expect(stepsLine, "precondition: the Dutch offer on four draws a Steps line naming the Netherlands").toContain(TAG_AS_TEXT);
    expect(stepsLine).not.toContain("<img");
  });

  it("the headline's \"One in <country>\" draws the country's phrase as text", () => {
    const headline = runWithTaggedNetherlands(() => composeDutchOfferVerdict().action.masthead.headline);
    expect(headline, "precondition: the Dutch offer on four's headline names the Netherlands").toContain(TAG_AS_TEXT);
    expect(headline).not.toContain("<img");
  });
});

describe("nothing from the dataset reaches a card's path line, badge or gap sentence unescaped", () => {
  it("a full card's path line, its badge's short label and a not-yet row's gap sentence draw the dataset's words as text", () => {
    const seen = wreckWithPathWords();
    const lowest = drawPainted(seen, { ...PERSONA_A, salary_eur_year: "band_0" });
    const pathLines = [...lowest.matchAll(/<div class="path">[\s\S]*?<\/div>/g)].map((m) => m[0]).join("");
    const badges = [...lowest.matchAll(/<span class="badge [^"]*">[\s\S]*?<\/span>/g)].map((m) => m[0]).join("");
    expect(pathLines).toContain(escapeHtml(`the IT-specialist path ${TAG}`));
    expect(badges).toContain(escapeHtml(sayShortOn([sayFigure(seen, "salary_eur_year")])));
    const priya = drawPainted(seen, PRIYA);
    const gap = sayFigureGapSentence({
      kind: "money", shortfall: { kind: "bounded", gap: "€1,585/month" }, field: sayFigure(seen, "salary_eur_month"),
    });
    expect(priya).toContain(escapeHtml(gap));
    expect(lowest + priya).not.toContain("<img");
  });
});

/** The verdict's written dataset with a tag in every path's words too, which a
 * full card's path line names. */
function wreckWithPathWords(): Dataset {
  const wrecked = wreckForTheVerdict();
  for (const route of wrecked.countries.flatMap((c) => c.routes))
    forEachCriterion(route.criteria, (c) => {
      if (c.op !== "any") return;
      for (const path of c.paths) if (path.subject) path.subject = `${path.subject} ${TAG}`;
    });
  return wrecked;
}

/** A money field as a badge and a gap sentence name it, on a dataset. */
const sayFigure = (seen: Dataset, field: string): string => shortLabelOf(seen, field).toLowerCase();

describe("nothing from the dataset reaches the social card's markup (#25)", () => {
  it("a country's name with a tag in it is drawn as text", () => {
    const wrecked = copyOfDataset();
    wrecked.countries[0]!.name = "<img src=https://example.org/x>";
    const html = drawSocialCard(reckonSocialCardFacts(wrecked, reckonDatasetFacts(datasetFactsReads, wrecked, PINNED_WATCH_STATE), {
      product: "P", tagline: "T", routesLineOf: (total, asked) => `${total} ${asked}`,
    }), "");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});

/** A quotation mark inside a word: left raw in an attribute, it closes the attribute and stays in the tag. */
const QUOTE_MARK = 'Q"MARK';
/** The dataset's keys whose strings a page can put in an attribute: names, labels, quotes and addresses. */
const ATTRIBUTE_SOURCES = new Set(["name", "label", "short_label", "subject", "quote", "source_url", "info_url", "url"]);

/** The dataset with QUOTE_MARK after every string held under one of ATTRIBUTE_SOURCES' keys. */
function wreckWithQuotes(): Dataset {
  const wrecked = structuredClone(SHIPPED_DATASET);
  const markStrings = (node: unknown): void => {
    if (node === null || typeof node !== "object") return;
    const holder = node as Record<string, unknown>;
    for (const [key, value] of Object.entries(holder)) {
      if (typeof value === "string" && ATTRIBUTE_SOURCES.has(key)) holder[key] = `${value}${QUOTE_MARK}`;
      else markStrings(value);
    }
  };
  markStrings(wrecked);
  return wrecked;
}

/** Every page and screen drawn from `seen`: the home page, each country and route page, the data page, every
 * question card on the German job offer's walk, and the explorer's and the Berlin offer's verdicts. */
function drawScreens(seen: Dataset): ReaderPage[] {
  const { head, body, closing } = buildInterviewPage(seen, PINNED_WATCH_STATE);
  const pages = [
    ...buildCountryPages(seen, PINNED_WATCH_STATE), ...buildRoutePages(seen, PINNED_WATCH_STATE), buildDataPage(seen, PINNED_WATCH_STATE),
  ];
  const cards = deriveQuestions(seen).map((question) => drawQuestionCard({
    dataset: seen, question, answers: makeGermanyJobOffer(seen), asked: [], editing: null, total: 10, glossary: createPageGlossary(),
  }));
  return [
    { where: "/", html: head + body + closing },
    ...pages.map(({ path, html }) => ({ where: path, html })),
    { where: "question cards", html: cards.join("") },
    { where: "verdicts", html: drawPainted(seen, EXPLORER) + drawPainted(seen, BERLIN_JOB_OFFER) },
  ];
}

describe("a quotation mark in the dataset closes no attribute on any screen drawn from it", () => {
  it("every tag carrying the mark carries it escaped", () => {
    const screens = drawScreens(wreckWithQuotes());
    expect(screens.map((s) => s.html).join(""), "precondition: the mark reaches an attribute")
      .toContain(escapeAttribute(QUOTE_MARK));
    const broken = screens.flatMap(({ where, html }) => [...html.matchAll(/<[a-zA-Z][^>]*>/g)]
      .filter((tag) => tag[0].includes(QUOTE_MARK)).map((tag) => `${where}: ${tag[0].slice(0, 160)}`));
    expect(broken).toEqual([]);
  });
});
