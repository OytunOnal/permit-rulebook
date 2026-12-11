import { describe, expect, it } from "vitest";
import { proseProvenance } from "permit-rulebook-data";
import { makeDataPage } from "../src/lib/make-data-page.js";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import {
  COUNTRIES_JSON_LINK, NO_LONGER_UPDATED_CLAIM, DATASET_VERSION, DATA_LEDE_OPEN, DOWNLOADS_LABEL,
  FRESHNESS_HUMAN_HAND, NEWEST_VALUE_CHANGED, PROSE_OURS_TAIL, SENTENCES_OF_OURS, WHOLE_DATASET_AS_JSON, sayDataLedeClose,
  sayDataMetaDescription,
} from "../src/lib/copy/data-page.js";
import { DATASET_ON_GITHUB, LAST_RUN, ROUTE_AS_JSON } from "../src/lib/copy/frame.js";
import { DATA_BEHIND_THIS_PAGE } from "../src/lib/copy/route-page.js";
import { FEEDBACK_DOORS, WRONG_DOOR_LABEL } from "../src/lib/copy/feedback.js";
import { FEEDBACK_PATH, REPO_DATA, TRACKER_URL, resolveSiteUrl } from "../src/lib/site.js";
import { readSeenText } from "./text-of.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * `/data/` in the reader's words, naming no tracker, and the door for a wrong
 * value: every place the site tells a reader where to say something is wrong
 * points at the same door, in the same words, the first door on `/feedback/`.
 * The contributor's door, the dataset on GitHub, stays beside it.
 */

/** The page as a reader meets it: the body, without its styles and scripts. */
const readBodyText = (html: string): string =>
  readSeenText(html.slice(html.indexOf("<body")).replace(/<(style|script)[\s\S]*?<\/\1>/g, ""));

/** The whole document but its styles and scripts — the head's descriptions included. */
const dropStylesAndScripts = (html: string): string => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, "");

/** The rows of "What it holds today", whichever list holds them. */
const listFacts = (html: string): [string, string][] =>
  [...html.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map((row) => [readSeenText(row[1]!), readSeenText(row[2]!)]);

/** Every `<a>` in a `<nav>` of the given label, as [href, attributes, text]. */
function listDoors(html: string, navLabel: string): { href: string; tag: string; text: string }[] {
  const nav = new RegExp(`<nav aria-label="${navLabel}">([\\s\\S]*?)</nav>`).exec(html);
  expect(nav, `no <nav aria-label="${navLabel}">`).toBeTruthy();
  return [...nav![1]!.matchAll(/<a ([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
    href: /href="([^"]*)"/.exec(m[1]!)?.[1] ?? "",
    tag: m[1]!,
    text: readSeenText(m[2]!),
  }));
}

/** The site's own door, exactly as it stands on `/feedback/`. */
const feedbackDoor = { href: resolveSiteUrl(FEEDBACK_PATH), text: FEEDBACK_DOORS[0]!.button };

function expectOursCountedInPlainWords(html: string): void {
  const ours = proseProvenance(SHIPPED_DATASET).ours;
  expect(listFacts(html)).toContainEqual([SENTENCES_OF_OURS, `${ours}, ${PROSE_OURS_TAIL}`]);
  expect(readBodyText(html)).not.toContain("declared and shown as ours");
  // The gate's own line further down keeps its own vocabulary.
  expect(readBodyText(html)).toContain("and what is ours is declared ours");
}

function expectFreshnessSentenceWithoutTracker(html: string): void {
  expect(readBodyText(html)).toContain(FRESHNESS_HUMAN_HAND);
  // The sentence follows the claim and the run, on the same line.
  expect(readBodyText(html)).toMatch(new RegExp(
    `${NO_LONGER_UPDATED_CLAIM} — ${LAST_RUN} \\d{4}-\\d{2}-\\d{2}\\.( .*?)? ${FRESHNESS_HUMAN_HAND.split(" ").slice(0, 7).join(" ")}`));
  expect(readBodyText(html)).not.toContain("files an issue in the tracker");
  // Nowhere in the document, the head's descriptions included.
  expect(dropStylesAndScripts(html).toLowerCase()).not.toContain("tracker");
}

function expectMetaDescriptionWithoutTheDoor(html: string): void {
  const { scored, quotedOnly } = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, PINNED_WATCH_STATE).counts;
  const desc = sayDataMetaDescription(scored, quotedOnly, SHIPPED_DATASET.countries.length);
  expect(desc).toBe(`What Permit Rulebook holds today: ${scored} routes scored against your answers and ${
    quotedOnly} quoted and dated but not scored, across ${SHIPPED_DATASET.countries.length} countries, every value carrying `
    + "its source and the day it was read — with the downloads and the checks.");
  expect(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).description).toBe(desc);
  expect(html).toContain(`<meta name="description" content="${desc}">`);
}

function expectTakeItDoors(html: string): void {
  const doors = listDoors(html, DOWNLOADS_LABEL);
  const door = doors.find((d) => d.text === feedbackDoor.text);
  expect(door, `no "${feedbackDoor.text}" link in Take it`).toBeTruthy();
  expect(door!.href).toBe(feedbackDoor.href);
  expect(door!.href).toBe("/feedback/");
  // Internal, and said so: no new tab, no referrer policy, no outbound mark.
  expect(door!.tag).not.toContain("target=");
  expect(door!.tag).not.toContain("rel=");
  expect(door!.tag).not.toMatch(/class="[^"]*\bout\b/);
  expect(door!.tag).toMatch(/class="[^"]*\btap-min\b/);
  expect(doors.map((d) => d.text)).not.toContain("Report a wrong value");
  // The dataset on GitHub is the contributor's door and belongs here.
  const repo = doors.find((d) => d.text === DATASET_ON_GITHUB);
  expect(repo?.href).toBe(REPO_DATA);
  expect(doors.map((d) => d.text)).toEqual([
    WHOLE_DATASET_AS_JSON, COUNTRIES_JSON_LINK, DATASET_ON_GITHUB, feedbackDoor.text,
  ]);
}

/**
 * The lede closes "Take it, check it, and if something is wrong, tell us." with
 * the door on the last two words; the copy module closes the sentence around
 * the link it is handed already wrapped.
 */
function expectLedeClosingOnTheDoor(html: string): void {
  const lede = /<p class="lede">([\s\S]*?)<\/p>/.exec(html)![1]!;
  expect(readSeenText(lede)).toMatch(/\. Take it, check it, and if something is wrong, tell us\.$/);
  expect(readSeenText(lede)).not.toContain("tell us it is wrong");
  expect(readSeenText(lede).startsWith(DATA_LEDE_OPEN)).toBe(true);
  const link = /<a ([^>]*)>([^<]*)<\/a>/.exec(lede);
  expect(link, "the lede has no link").toBeTruthy();
  expect(link![2]).toBe("tell us");
  expect(link![1]).toContain(`href="${feedbackDoor.href}"`);
  expect(link![1]).not.toContain("target=");
  expect(link![1]).not.toContain("rel=");
  // Prose, so the inline tap class and not the button's.
  expect(link![1]).toMatch(/class="tap"/);
  expect(lede.endsWith(sayDataLedeClose(link![0]))).toBe(true);
}

describe("/data/ in the reader's words", () => {
  const html = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html;

  it("counts our sentences in words that stand on their own", () => expectOursCountedInPlainWords(html));

  it("says what happens when a source moves without naming a tracker", () => expectFreshnessSentenceWithoutTracker(html));

  it("describes itself to a search result without the door it no longer offers", () =>
    expectMetaDescriptionWithoutTheDoor(html));

  it("no door on the page opens the tracker", () => {
    expect(html).not.toContain("issues/new");
    expect(html).not.toContain(TRACKER_URL);
  });

  it("Take it: the reader's door is the site's door, and the contributor's door stays", () => expectTakeItDoors(html));

  it("the lede's last sentence does not presuppose a wrong, and its last words are the door", () =>
    expectLedeClosingOnTheDoor(html));

  it("the two dates stay: Dataset version and Newest value changed are two facts that coincide today", () => {
    const terms = listFacts(html).map(([t]) => t);
    expect(terms).toContain(DATASET_VERSION);
    expect(terms).toContain(NEWEST_VALUE_CHANGED);
  });
});

describe("every route page's data door", () => {
  const pages = makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE);

  it("is the site's door, in the site's words, and never the tracker", () => {
    expect(pages.length).toBeGreaterThan(20);
    for (const page of pages) {
      const doors = listDoors(page.html, DATA_BEHIND_THIS_PAGE);
      expect(doors.map((d) => d.text), page.path).toEqual([ROUTE_AS_JSON, DATASET_ON_GITHUB, feedbackDoor.text]);
      const door = doors[2]!;
      expect(door.href, page.path).toBe(feedbackDoor.href);
      expect(door.tag, page.path).not.toContain("target=");
      expect(door.tag, page.path).not.toContain("rel=");
      expect(door.tag, page.path).not.toMatch(/class="[^"]*\bout\b/);
      expect(door.tag, page.path).toMatch(/class="[^"]*\btap-min\b/);
      expect(page.html, page.path).not.toContain("issues/new");
      expect(page.html, page.path).not.toContain(TRACKER_URL);
    }
  });
});

describe("where the words live", () => {
  it("the door's label is the first door's button on /feedback/, not a second copy", () => {
    expect(WRONG_DOOR_LABEL).toBe(FEEDBACK_DOORS[0]!.button);
    expect(WRONG_DOOR_LABEL).toBe("Report what is wrong");
  });

  it("the counts row's tail is one constant", () => {
    expect(PROSE_OURS_TAIL).toBe("written by us and marked as ours");
  });
});
