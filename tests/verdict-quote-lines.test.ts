import { describe, expect, it } from "vitest";
import {
  closedBy, deriveBands, evaluate, noticeSources, notices, resultProvenance,
  type Notice, type Profile,
} from "permit-rulebook-data";
import { escapeHtml, escapeAttribute } from "../src/lib/escape-html.js";
import { composeGlossedLearnLinkText, composeLinkLabel } from "../src/lib/quote.js";
import { composePageGlossary } from "../src/lib/gloss.js";
import { APPLIES_TO_YOU, DOES_NOT_APPLY_TO_YOU, sayPerPeriod } from "../src/lib/copy/verdict.js";
import { findAuthorityRoutePageLinks } from "./authority-route-page-links.js";
import { ALGERIAN, DUTCH_GRADUATE, PRIYA_EXPLORING_ALL } from "./personas.js";
import {
  readCardBlocks, readDrawnRoute, listEveryDrawnRoute, drawQuoteEnd, listQuoteLines, composeVerdictFor, type QuoteLine,
} from "./verdict-cards.js";
import { findRoute } from "./route-of.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * Every quote on the results screen leads to the page it came from, as every
 * quote on a route page does: on a card, under a notice and under a closed
 * route's row, each quote line carries its own source link (#387; rulings 3,
 * 4, 11 and 12 on #323).
 */

/** A quoted sentence as the dataset holds it: its words and the page it is on. */
interface Quoted {
  quote: string;
  source_url: string;
}

/** The quoted sentence a line prints: the longest of `candidates` whose words
 * the line shows, whole or, where a long one is trimmed, on its title. */
function findQuoted(line: QuoteLine, candidates: Quoted[]): Quoted {
  const printed = candidates
    .filter((c) => line.html.includes(escapeHtml(c.quote)) || line.html.includes(`title="${escapeAttribute(c.quote)}"`))
    .sort((a, b) => b.quote.length - a.quote.length);
  if (!printed.length) throw new Error(`no candidate quote is printed on ${line.html.slice(0, 160)}`);
  return printed[0]!;
}

/** Each line that does not carry a link to its own quote's source, named. */
function listLinesWithoutTheirSource(html: string, candidates: Quoted[], where: string): string[] {
  return listQuoteLines(html).flatMap((line) => {
    const { source_url } = findQuoted(line, candidates);
    const linksItsSource = line.href === escapeAttribute(source_url) && line.linkText === `${escapeHtml(composeLinkLabel(source_url))} &#8599;`;
    return linksItsSource ? [] : [`${where}: ${source_url} has ${line.href ?? "no link"}`];
  });
}

const findTopBand = (field: string): string => deriveBands(SHIPPED_DATASET, field).at(-1)!.id;

/** The Algerian reader moved to France by their group: the transfer permit is closed to them (s8). */
const TRANSFERRED_ALGERIAN: Profile = {
  ...ALGERIAN, situation: "ict", salary_eur_month: findTopBand("salary_eur_month"),
};

/** A reader on the shipped dataset, every route on every card drawn for no one
 * in particular, and a reader exploring all four countries. */
const CARD_READERS: [string, Profile][] = [["no answers", {}], ["Priya, all four", PRIYA_EXPLORING_ALL]];

// The titles these cases sit under; each block below repeats one, so a block stays a short function.
const LINKED = "every quote line on the results screen links to its own source";
// The guards' title: what the line kept when it took its source link.
const KEPT = "what a results screen's quote line keeps beside its source link";

describe(LINKED, () => {
  it("on a result card, every quote line carries a link to its own source, on a card whose route quotes several", () => {
    const offenders: string[] = [];
    let severalSources = 0;
    for (const [name, answers] of CARD_READERS) {
      const results = evaluate(SHIPPED_DATASET, answers);
      for (const drawn of listEveryDrawnRoute(composeVerdictFor(answers))) {
        const result = results.find((r) => r.route.id === drawn.route)!;
        const quoted = resultProvenance(result, answers).map((e) => e.value);
        const sources = readCardBlocks(drawn.html, "sources");
        if (new Set(listQuoteLines(sources).map((l) => findQuoted(l, quoted).source_url)).size > 1) severalSources++;
        offenders.push(...listLinesWithoutTheirSource(sources, quoted, `${name}: ${drawn.route}`));
      }
    }
    expect(severalSources, "precondition: some card quotes more than one source").toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });
});

/** The readers whose screens draw every notice between them: the open
 * question an Algerian passport raises, on three authorities; the notice that
 * answers a European passport outright; and the rights a Turkish passport
 * adds (the Dutch graduate). */
const NOTICE_READERS: Profile[] = [ALGERIAN, { ...ALGERIAN, citizenship: "eu_eea_ch" }, DUTCH_GRADUATE];

/** The article a verdict draws a notice with, found by its kind; a kind drawn
 * other than once on the screen fails the case. */
function findNoticeArticle(html: string, notice: Notice): string {
  const articles = (html.match(/<article class="notice[\s\S]*?<\/article>/g) ?? [])
    .filter((a) => a.startsWith(`<article class="notice ${escapeAttribute(notice.kind)}">`));
  if (articles.length !== 1) throw new Error(`${notice.id}: ${articles.length} notices of its kind on the screen`);
  return articles[0]!;
}

/** A foot's markup with its quote lines taken out: what it carries beside them. */
const dropQuoteLines = (foot: string): string => foot.replace(readCardBlocks(foot, "sources"), "");

/** Each link a notice's foot carries beside its quote lines: its address and its words. */
function listFootLinks(article: string): { href: string; text: string }[] {
  const foot = readCardBlocks(article, "foot");
  if (!foot) throw new Error(`a notice drawn with no foot: ${article.slice(0, 120)}`);
  return [...dropQuoteLines(foot).matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ href: m[1]!, text: m[2]! }));
}

/** Every notice the notice readers are shown, each with the article it is drawn in. */
const listDrawnNotices = (): { notice: Notice; article: string }[] =>
  NOTICE_READERS.flatMap((answers) => {
    const html = composeVerdictFor(answers).notices;
    return notices(SHIPPED_DATASET, answers).map((notice) => ({ notice, article: findNoticeArticle(html, notice) }));
  });

describe(LINKED, () => {
  it("under a notice, every quote line carries a link to its own source", () => {
    const offenders: string[] = [];
    let lines = 0;
    const drawn = listDrawnNotices();
    expect(new Set(drawn.map(({ notice }) => notice.id)).size, "precondition: the readers draw every notice").toBe(SHIPPED_DATASET.notices!.length);
    for (const { notice, article } of drawn) {
      lines += listQuoteLines(article).length;
      offenders.push(...listLinesWithoutTheirSource(article, noticeSources(notice), `notice ${notice.id}`));
    }
    expect(lines, "precondition: the notices print quotes").toBeGreaterThan(3);
    expect(offenders).toEqual([]);
  });

  it("under a closed route's row, every quote line carries a link to its own source", () => {
    const result = evaluate(SHIPPED_DATASET, TRANSFERRED_ALGERIAN).find((r) => r.route.id === "fr-ict")!;
    const quoted = closedBy(result).flatMap((cr) => (cr.criterion.op === "not-in" ? [cr.criterion.source] : []));
    const row = readDrawnRoute(composeVerdictFor(TRANSFERRED_ALGERIAN), "fr-ict");
    expect(listQuoteLines(row).length, "precondition: the row prints its closing sentence").toBeGreaterThan(0);
    expect(listLinesWithoutTheirSource(row, quoted, "fr-ict")).toEqual([]);
  });
});

// The title these cases sit under: a notice's first quote line already links its leading source.
const NOTICE_FOOT = "a notice's foot links only to the page it sends the reader to";

describe(NOTICE_FOOT, () => {
  it("a notice with no page of its own to send the reader to carries no foot link", () => {
    const withoutPage = listDrawnNotices().filter(({ notice }) => !notice.learn);
    expect(withoutPage.length, "precondition: the readers draw a notice with no page of its own").toBeGreaterThan(0);
    const offenders = withoutPage.flatMap(({ notice, article }) => listFootLinks(article).map((l) => `${notice.id}: ${l.href}`));
    expect(offenders).toEqual([]);
  });

  it("a notice with a page of its own keeps its one foot link to that page, in the page's own words", () => {
    const withPage = listDrawnNotices().filter(({ notice }) => notice.learn);
    expect(withPage.length, "precondition: the readers draw a notice with a page of its own").toBeGreaterThan(0);
    for (const { notice, article } of withPage)
      expect(listFootLinks(article), notice.id).toEqual([
        { href: escapeAttribute(notice.learn!.url), text: escapeHtml(composeGlossedLearnLinkText(notice.learn!, composePageGlossary())) },
      ]);
  });
});

/** The line on the graduate's under-30 card whose quote ends on this amount:
 * the amount's own quote, not a statement that also names it in passing. */
function findGraduateLineQuoting(amount: string): QuoteLine {
  const lines = listQuoteLines(readCardBlocks(readDrawnRoute(composeVerdictFor(DUTCH_GRADUATE), "nl-hsm-under30"), "sources"));
  const line = lines.find((l) => l.html.includes(drawQuoteEnd(amount)));
  if (!line) throw new Error(`no line quotes ${amount}`);
  return line;
}

/** The readers whose screens draw every route shape between them: not-yet
 * rows (the card readers), full cards (the Dutch graduate), and a closed row
 * (the Algerian moved to France by their group). */
const SHAPE_READERS: [string, Profile][] = [
  ...CARD_READERS, ["the Dutch graduate", DUTCH_GRADUATE], ["the transferred Algerian", TRANSFERRED_ALGERIAN],
];

/** The shape a route is drawn in, read off its markup's first tag. */
function classifyShape(html: string): "card" | "not-yet row" | "closed row" {
  const tag = /<(article|details) class="([^"]*)"/.exec(html);
  if (tag?.[2] === "route") return "card";
  if (tag?.[2] === "route-hold") return "not-yet row";
  if (tag?.[2] === "closed") return "closed row";
  throw new Error(`a route drawn in no shape this case knows: ${html.slice(0, 120)}`);
}

/** Where a route's links to its authority's route page sit, said for a
 * failure: none, several, or one placed after the first quote line or before
 * the door (a card and a not-yet row) or the title (a closed row). Empty where
 * it carries exactly one, in its place. */
function listAuthorityLinkPlacementProblems(html: string, authorityRoutePageUrl: string): string[] {
  const links = findAuthorityRoutePageLinks(html, authorityRoutePageUrl);
  if (links.length !== 1) return [`${links.length} links to ${authorityRoutePageUrl}`];
  const { at } = links[0]!;
  const firstQuote = html.indexOf('<div class="source');
  const after = classifyShape(html) === "closed row" ? html.indexOf("</h3>") : html.indexOf('class="door');
  const problems: string[] = [];
  if (after < 0 || at < after) problems.push("before its door or title");
  if (firstQuote >= 0 && at > firstQuote) problems.push("after its first quote line");
  return problems;
}

// The title these cases sit under; each block below repeats it, so a block stays a short function.
const AUTHORITY_LINK_STANDS_APART = "a route's link to its authority's route page stands apart from its quotes";

describe(AUTHORITY_LINK_STANDS_APART, () => {
  it("every full card, not-yet row and closed row carries one link to its authority's route page, in the copy's words, after its door or title and before its first quote line", () => {
    const offenders: string[] = [];
    const shapes = new Set<string>();
    for (const [name, answers] of SHAPE_READERS)
      for (const drawn of listEveryDrawnRoute(composeVerdictFor(answers))) {
        const route = findRoute(SHIPPED_DATASET, drawn.route);
        shapes.add(classifyShape(drawn.html));
        offenders.push(...listAuthorityLinkPlacementProblems(drawn.html, route.info_url).map((p) => `${name}: ${drawn.route}: ${p}`));
      }
    expect([...shapes].sort(), "precondition: the readers draw every route shape").toEqual(["card", "closed row", "not-yet row"]);
    expect(offenders).toEqual([]);
  });

  it("no route card's foot carries a link beside its quote lines", () => {
    const offenders: string[] = [];
    let feet = 0;
    for (const [name, answers] of SHAPE_READERS)
      for (const drawn of listEveryDrawnRoute(composeVerdictFor(answers))) {
        const foot = readCardBlocks(drawn.html, "foot");
        if (foot) feet++;
        if (dropQuoteLines(foot).includes("<a ")) offenders.push(`${name}: ${drawn.route}`);
      }
    expect(feet, "precondition: the cards draw a foot").toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });
});

describe(KEPT, () => {
  it("a card's amount keeps the period it is stated per", () => {
    expect(findGraduateLineQuoting("€ 3,122.00").html).toContain(` · ${sayPerPeriod("month")}`);
  });

  it("a settled choice keeps its applies-to-you mark, and the ruled-out amount its dimming", () => {
    expect(findGraduateLineQuoting("€ 3,122.00").html).toContain(APPLIES_TO_YOU);
    expect(findGraduateLineQuoting("€ 3,122.00").html.startsWith('<div class="source"')).toBe(true);
    expect(findGraduateLineQuoting("€ 4,357.00").html).toContain(DOES_NOT_APPLY_TO_YOU);
    expect(findGraduateLineQuoting("€ 4,357.00").html.startsWith('<div class="source unapplied"')).toBe(true);
  });
});

describe(KEPT, () => {
  it("a long quote under a notice is trimmed, its whole text on the line's title", () => {
    const quoted = notices(SHIPPED_DATASET, ALGERIAN).flatMap((notice) => noticeSources(notice));
    const long = quoted.filter((q) => q.quote.length > 200);
    expect(long.length, "precondition: the Algerian notices quote a long passage").toBeGreaterThan(0);
    const html = composeVerdictFor(ALGERIAN).notices;
    const shown = html.replace(/ title="[^"]*"/g, "");
    for (const q of long) {
      expect(html, q.source_url).toContain(`title="${escapeAttribute(q.quote)}"`);
      expect(shown, q.source_url).toContain(escapeHtml(q.quote.slice(0, 40)));
      expect(shown, q.source_url).not.toContain(escapeHtml(q.quote));
    }
  });
});
