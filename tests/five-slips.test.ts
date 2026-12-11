import { describe, expect, it } from "vitest";
import { evaluate } from "permit-rulebook-data";
import { MENU, MENU_CLOSE, PRODUCT_NAME } from "../src/lib/copy/frame.js";
import { NOT_FOUND_START, NOT_FOUND_START_NOTE } from "../src/lib/copy/not-found.js";
import { ROUTE_DOOR } from "../src/lib/copy/verdict.js";
import { ROUTE_TAGLINE } from "../src/lib/copy/route-page.js";
import { buildNotFoundPage } from "../src/lib/not-found.js";
import { drawDeclaration } from "../src/lib/interview-screen/interview-screen.js";
import { buildRoutePage } from "../src/lib/route-page/route-page.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { resolveSiteUrl } from "../src/lib/site.js";
import { drawFrameAlone, readSiteHeader, drawInterviewFrameAlone } from "./frame-alone.js";
import { readCardBlocks, readCountryName, listCountrySections, readDrawnRoute, listEveryDrawnRoute, composeVerdictFor } from "./verdict-cards.js";
import { NOT_FOUND_SENTENCE_KEY, readMastheadHeader, readMasthead, drawRouteName } from "./masthead-of.js";
import { WALKED_TO_A_GERMAN_ROUTE, WALKED_TO_NOTHING_OPEN } from "./four-country-walks.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

const readCollapsedText = (html: string): string =>
  html.replace(/<[^>]*>/g, " ").split("&nbsp;").join(" ").split(/\s+/).join(" ").split(String.fromCharCode(160)).join(" ").trim();

/** The qualification answer's label as the dataset words it. */
const DEGREE = SHIPPED_DATASET.fields.find((f) => f.id === "qualification")!.options!.find((o) => o.value === "degree")!.label;

/**
 * Five small slips (v1.1 gate critique, P8).
 *
 * Five things the critic saw on the live build and the walks confirmed: the
 * phone's Menu button says Menu while open; the disclosure mark on a country
 * section sits at the far left of the line with the name in the middle; the
 * 404 says "start from your own situation" twice to a screen reader and once
 * to a sighted one; the ledger's pencil wraps alone to a second line; a route
 * page's H1 is a name, a full stop and a sentence. Each is a decision below.
 */

describe("the menu button says what it does", () => {
  it("the two words live in the copy module and reach the button as attributes; the script carries neither", () => {
    const header = readSiteHeader(drawFrameAlone(SHIPPED_DATASET));
    const menuScript = drawInterviewFrameAlone(SHIPPED_DATASET).menuScript;
    const button = /<button class="menu[^"]*"([^>]*)>([^<]*)<\/button>/.exec(header);
    expect(button, "no menu button in the header").not.toBeNull();
    // Closed at rest, and says so.
    expect(button![2]).toBe(MENU);
    expect(button![1]).toContain('aria-expanded="false"');
    expect(button![1]).toContain(`data-word-closed="${MENU}"`);
    expect(button![1]).toContain(`data-word-open="${MENU_CLOSE}"`);
    // The script reads the words off the button: no user-facing string is
    // typed into it, so a change of word is one edit in the copy module.
    expect(menuScript).toContain("dataset.wordOpen");
    expect(menuScript).toContain("dataset.wordClosed");
    for (const word of [MENU, MENU_CLOSE])
      expect(menuScript, `the script carries the word ${word}`).not.toMatch(new RegExp(`\\b${word}\\b`));
  });
});

describe("the 404 says it once", () => {
  it("the sentence is the section's heading, the section is labelled by it, and nothing else on the page carries it", () => {
    const { html } = buildNotFoundPage(SHIPPED_DATASET, PINNED_WATCH_STATE);
    const section = /<section class="cta" aria-labelledby="([^"]+)">([\s\S]*?)<\/section>/.exec(html);
    expect(section, "no call-to-action section").not.toBeNull();
    const [, labelledBy, inner] = section!;
    const heading = new RegExp(`<h2([^>]*) id="${labelledBy}"([^>]*)>([^<]*)</h2>`).exec(inner);
    expect(heading, "the section's label is not an h2").not.toBeNull();
    expect(heading![3]).toBe(NOT_FOUND_START);
    // Not hidden: it is the sentence the sighted reader sees.
    expect(`${heading![1]}${heading![2]}`).not.toContain("visually-hidden");
    // Once on the whole page, whatever the case or the punctuation: the
    // hidden heading it replaces spelled the words without the "Or" and the
    // full stop, and a check that read them back verbatim would pass its
    // return.
    const text = readCollapsedText(html.replace(/<style>[\s\S]*?<\/style>/g, " "));
    expect(text.toLowerCase().split(NOT_FOUND_SENTENCE_KEY).length - 1).toBe(1);
    expect(inner).not.toContain("<strong>");
    // And the privacy line after it is the copy's, not the template's.
    expect(inner).toContain(`<p>${NOT_FOUND_START_NOTE}</p>`);
  });
});

describe("the pencil never stands alone", () => {
  it("the row binds the pen to the last word of the answer with a space that cannot break", () => {
    const html = drawDeclaration(SHIPPED_DATASET, { answers: { qualification: "degree" }, asked: ["qualification"], currentField: null });
    expect(html).toContain(`${DEGREE}&nbsp;<span class="pen" aria-hidden="true">✎</span>`);
    // The words are what they were: the label, then the pen.
    expect(readCollapsedText(html)).toContain(`${DEGREE} ✎`);
  });
});

describe("a route's H1 is its name", () => {
  it("on every route page the H1 is the name the data gives it — no full stop after it — and the tagline follows as a line of its own", () => {
    const addresses = listRouteAddresses(SHIPPED_DATASET);
    expect(addresses.length).toBeGreaterThan(20);
    for (const address of addresses) {
      const page = buildRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      const header = readMastheadHeader(page.html);
      expect(header, `${page.path}: the H1 is not a name followed by the tagline`).not.toBeNull();
      expect(header!.h1, page.path).toBe(drawRouteName(address.route));
      expect(header!.h1, page.path).not.toMatch(/\.$/);
      expect(header!.next).toBe(ROUTE_TAGLINE);
      expect(readMasthead(page.html), page.path).not.toContain("<em>");
    }
  });

  it("the <title> and the social preview do not move", () => {
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const page = buildRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      const title = `${address.route.name} · ${address.country.name} · ${PRODUCT_NAME}`;
      expect(page.title, page.path).toBe(title);
      expect(page.html).toContain(`<title>${title}</title>`);
      expect(page.html).toContain(`<meta property="og:title" content="${title}">`);
    }
  });
});

describe("the tagline ends in a colon", () => {
  it("it introduces what follows; only the tagline, the title and the preview unmoved (asserted under a route's H1)", () => {
    expect(ROUTE_TAGLINE.endsWith(":")).toBe(true);
  });
});

describe("the card's door is a door", () => {
  it("the scope line stands alone, no separator after it; the door follows as its own element, the copy's words, an internal href", () => {
    const address = listRouteAddresses(SHIPPED_DATASET).find((a) => a.route.id === "de-chancenkarte")!;
    const html = readCardBlocks(readDrawnRoute(composeVerdictFor(WALKED_TO_A_GERMAN_ROUTE), "de-chancenkarte"), "scoped");
    const m = /^<div class="scoped">([^<]*)<a class="door route-link" href="([^"]+)">([^<]*)<\/a><\/div>$/.exec(html);
    expect(m, html).not.toBeNull();
    const [, scope, href, words] = m!;
    expect(scope!.trim()).not.toMatch(/[·:—-]$/);
    expect(scope).toBe(scope!.trim());
    expect(words).toBe(ROUTE_DOOR);
    expect(href).toBe(resolveSiteUrl(address.path));
    expect(href!.startsWith("/")).toBe(true);
    expect(html).not.toContain(" · <a");
    // And that card is one the walk below draws: the first whole card on its screen.
    expect(evaluate(SHIPPED_DATASET, WALKED_TO_A_GERMAN_ROUTE).find((r) => r.route.id === "de-chancenkarte")!.status).toBe("met");
    expect(listEveryDrawnRoute(composeVerdictFor(WALKED_TO_A_GERMAN_ROUTE)).find((c) => c.html.includes('<article class="route"'))?.route).toBe("de-chancenkarte");
  });
});

describe("the four-country result's sections, from the verdict", () => {
  it("France leads, then the others in the dataset's order; France's line is the one that says the Written state's sentence", () => {
    const sections = listCountrySections(composeVerdictFor(WALKED_TO_NOTHING_OPEN));
    expect(sections.map((s) => readCountryName(s.country))).toEqual(["France", "Germany", "Spain", "Netherlands"]);
    expect(sections.filter((s) => s.tally.mark !== null).map((s) => readCountryName(s.country))).toEqual(["France"]);
  });
});
