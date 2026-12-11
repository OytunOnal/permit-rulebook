import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  DESTINATION_FIELD, SITUATION_FIELD, fieldOptions, remainingQuestions,
  type Notice, type Profile, type Question, type WatchState,
} from "permit-rulebook-data";
import { makeCountryPages } from "../src/lib/make-country-page.js";
import { makeDataPage, makeStatusAlias } from "../src/lib/make-data-page.js";
import { makeFeedbackPage } from "../src/lib/make-feedback-page.js";
import { composePageGlossary } from "../src/lib/gloss.js";
import { makeInterviewPage } from "../src/lib/make-interview-page.js";
import { makeNotFoundPage } from "../src/lib/not-found.js";
import { drawQuestionCard } from "../src/lib/interview-screen/interview-screen.js";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { WidthFailure, type PageOnSite } from "../scripts/browser/browser.mjs";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { dist } from "./browser-walk.js";
import { CARD_LINK, type CardLink } from "./card-link.js";
import { decode, squeeze } from "./text-of.js";
import { sayWhyNoBuild } from "./why-no-build.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * Every page the build draws from the shipped dataset, as a reader meets it:
 * the walk the decisions of #151 are asserted over (seam 2). The static pages
 * are drawn by their builders, or read from `dist/` where a case is about what
 * the build wrote; the question cards are drawn by the one renderer the build
 * and the module share; the results and the arrival line are drawn by the
 * module in a browser over `dist/`.
 */

/** The policy's tag, its content captured, which the frame writes only in a build: a builder under the suite writes none. */
export const POLICY_TAG = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/;
/** A structured-data block, its JSON captured: the first on a page; with the `g` flag added, each. */
export const LD_JSON_BLOCK = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i;

/** One page or screen of the walk, and where it was read. */
export interface ReaderPage {
  where: string;
  html: string;
}

/** The deepest folder under `dist/` the walk reads pages from: deeper than any
 * page the build writes (a route page sits two down), so a folder linked back
 * into its own parent ends the walk instead of looping it. */
const DEEPEST_PAGE_FOLDER = 6;

/** Every HTML page the build wrote (home, country, route, `/data/` and the rest), its line ends read as LF. Throws where there is no build. */
export function readBuiltPages(): ReaderPage[] {
  const noBuild = sayWhyNoBuild("dist/");
  if (noBuild !== null) throw new Error(noBuild);
  const pages: ReaderPage[] = [];
  const walk = (dir: string, depth: number) => {
    if (depth > DEEPEST_PAGE_FOLDER) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path, depth + 1);
      else if (name.endsWith(".html"))
        pages.push({ where: `/${relative(dist, path).split("\\").join("/")}`, html: readFileSync(path, "utf8").split("\r\n").join("\n") });
    }
  };
  walk(dist, 0);
  return pages;
}

/** Every page the site ships, each drawn by its builder on `state`, under its
 * address: the home page (its builder's three parts in order), each country
 * page, each route page, `/data`, `/status`, `/feedback` and the 404. */
export function drawPages(state: WatchState): ReaderPage[] {
  const pages = [
    ...makeCountryPages(SHIPPED_DATASET, state), ...makeRoutePages(SHIPPED_DATASET, state),
    makeDataPage(SHIPPED_DATASET, state), makeStatusAlias(SHIPPED_DATASET, state), makeFeedbackPage(SHIPPED_DATASET, state), makeNotFoundPage(SHIPPED_DATASET, state),
  ];
  return [{ where: "/", html: drawHomeDocument(state) }, ...pages.map(({ path, html }) => ({ where: path, html }))];
}

/** The home page's whole document as its builder draws it on `state`: its head, body and closing, in order. */
export function drawHomeDocument(state: WatchState): string {
  const { head, body, closing } = makeInterviewPage(SHIPPED_DATASET, state);
  return head + body + closing;
}

/** The destination answer that asks for every country at once. */
export const EVERY_DESTINATION = "all";

/** The field the interview asks the reader's passport on. */
const PASSPORT_FIELD = "citizenship";

/** The passport a walk takes unless it is given another: a real one that no
 * Notice names, so its results are the routes' alone. */
export const DEFAULT_PASSPORT = "IN";

/** The passport a reader gives that meets `named`: that passport, or, where
 * `named` is a class of passports, the first passport in it. */
function findPassportMeeting(named: string): string {
  const options = fieldOptions(SHIPPED_DATASET, PASSPORT_FIELD);
  const option = options.find((o) => o.value === named) ?? options.find((o) => o.implies?.includes(named));
  if (!option) throw new Error(`precondition: a passport meets "${named}", which a Notice names`);
  return option.value;
}

/** A passport for each passport or class a Notice's condition names, read
 * from the dataset, each once. */
export function listNoticePassports(): string[] {
  const named = (SHIPPED_DATASET.notices ?? [])
    .filter((notice) => notice.when.field === PASSPORT_FIELD)
    .flatMap((notice) => (notice.when.value === undefined ? notice.when.values ?? [] : [notice.when.value]));
  return [...new Set(named.map(findPassportMeeting))];
}

/** The answer a walk gives a question: `passport` for the passport, and
 * otherwise the first option that is neither "I don't know" nor the fallback. */
const makeWalkAnswerer = (passport: string) => (question: Question): string => {
  if (question.field === PASSPORT_FIELD) return passport;
  return (question.options.find((o) => !o.is_unknown && !o.is_fallback) ?? question.options[0]!).value;
};

/** The answer a reader gives who knows their passport and nothing else they are
 * asked: "I don't know" wherever the question offers it, the walk's answer
 * elsewhere. */
const pickUnknowingAnswer = (question: Question): string =>
  question.options.find((o) => o.is_unknown)?.value ?? makeWalkAnswerer(DEFAULT_PASSPORT)(question);

/** The most questions a walk answers before it calls the interview endless:
 * above the count any interview asks (about 24), so only a walk that never
 * reaches the verdict meets it. */
const MOST_QUESTIONS_ASKED = 40;

/** One reader's whole interview, in the order it is asked. */
export interface Walk {
  answers: Profile;
  order: string[];
}

/**
 * The interview from `start` to its end: each question it still asks, in the
 * order it asks them, answered by `answerOf`. Hands back every answer, and the
 * fields answered after `start` in order. Throws where the interview does not
 * end, so a walk never stops short of the verdict unnoticed.
 */
export function walkFrom(start: Profile, answerOf: (question: Question) => string): Walk {
  const answers: Profile = { ...start };
  const order: string[] = [];
  for (let i = 0; i < MOST_QUESTIONS_ASKED; i++) {
    const next = remainingQuestions(SHIPPED_DATASET, answers)[0];
    if (!next) return { answers, order };
    answers[next.field] = answerOf(next);
    order.push(next.field);
  }
  throw new Error(`precondition: the interview ends for ${JSON.stringify(start)}`);
}

/** A whole interview for every destination answer under every situation a reader can hold, each question after them answered by `answerOf`. */
function listWalksAnsweredBy(answerOf: (question: Question) => string): Walk[] {
  const out: Walk[] = [];
  const situations = fieldOptions(SHIPPED_DATASET, SITUATION_FIELD).filter((o) => !o.is_unknown);
  for (const destination of fieldOptions(SHIPPED_DATASET, DESTINATION_FIELD))
    for (const situation of situations) {
      const start: Profile = { [DESTINATION_FIELD]: destination.value, [SITUATION_FIELD]: situation.value };
      const rest = walkFrom(start, answerOf);
      out.push({ answers: rest.answers, order: [DESTINATION_FIELD, SITUATION_FIELD, ...rest.order] });
    }
  return out;
}

/** A whole interview for every destination answer under every situation a
 * reader can hold, taken with `passport`: each question card and each results
 * screen the dataset can draw for them. */
export function listWalks(passport = DEFAULT_PASSPORT): Walk[] {
  return listWalksAnsweredBy(makeWalkAnswerer(passport));
}

/** The same interviews, taken by a reader who answers "I don't know" wherever
 * a question offers it: the results that draw a card's Learn links. */
export function listUnknowingWalks(): Walk[] {
  return listWalksAnsweredBy(pickUnknowingAnswer);
}

/** A question card, with its question's field and the answers given before it. */
export interface QuestionCard extends ReaderPage {
  field: string;
  before: Profile;
}

/** Every question card each walk meets, drawn on the answers given before it. */
export function drawQuestionCards(): QuestionCard[] {
  const cards: QuestionCard[] = [];
  for (const { answers, order } of listWalks())
    order.forEach((field, i) => {
      const before: Profile = Object.fromEntries(order.slice(0, i).map((f) => [f, answers[f]!]));
      const remaining = remainingQuestions(SHIPPED_DATASET, before);
      const question = remaining.find((q) => q.field === field);
      if (!question) return;
      cards.push({
        field, before,
        where: `question ${field} after ${JSON.stringify(before)}`,
        html: drawQuestionCard({
          dataset: SHIPPED_DATASET, question, answers: before, asked: order.slice(0, i), editing: null, total: remaining.length,
        }),
      });
    });
  return cards;
}

/** A screen the module drew: its masthead and box, the heading of each Notice
 * on it, its foot links, its links to a route's authority's route page and its
 * Learn links, and the harness's width failure on opening it, or null. A
 * screen that failed it holds nothing else. */
export interface DrawnScreen extends ReaderPage {
  noticeHeadings: string[];
  footLinks: CardLink[];
  authorityLinks: CardLink[];
  learnLinks: CardLink[];
  failure: string | null;
}

/** What a drawn screen holds where the harness's width check failed on it. */
const NOTHING_DRAWN = { html: "", noticeHeadings: [], footLinks: [], authorityLinks: [], learnLinks: [] };

/** What the module drew, read from the running page: the masthead and the box
 * under it, each Notice's heading, and each card link's layout. The links are
 * read with every folded section open, as a reader opens one to reach them. */
function readDrawnScreen(readCardLink: (link: Element) => CardLink): string {
  const html = [".masthead-with-stamps", "#main"].map((s) => { const el = document.querySelector(s); return el ? el.outerHTML : ""; }).join("\n");
  const noticeHeadings = [...document.querySelectorAll("#main article.notice h3")].map((h) => (h.textContent ?? "").trim());
  for (const folded of document.querySelectorAll<HTMLDetailsElement>("#main details:not([open])")) folded.open = true;
  const footLinks = [...document.querySelectorAll("#main .foot > a.next")].map(readCardLink);
  const authorityLinks = [...document.querySelectorAll("#main a.authority-route-page")].map(readCardLink);
  const learnLinks = [...document.querySelectorAll("#main .learn a")].map(readCardLink);
  return JSON.stringify({ html, noticeHeadings, footLinks, authorityLinks, learnLinks });
}

/** The read of what the module drew, with the card link's read handed in: the expression the walk evaluates. */
const DRAWN = `(${readDrawnScreen})(${CARD_LINK})`;

/** The screen the module draws at `path` for `record`. The harness's width
 * failure on opening it is kept on the screen rather than thrown, so a case
 * names every screen laid out at another width, not the first; nothing more is
 * read from that screen. Any other failure is thrown as it is. */
async function readScreenDrawnAt(site: PageOnSite, path: string, record: Walk | null): Promise<Omit<DrawnScreen, "where">> {
  try {
    await openWithRecord(site, path, record);
  } catch (e) {
    if (e instanceof WidthFailure) return { ...NOTHING_DRAWN, failure: e.message };
    throw e;
  }
  return { ...(JSON.parse(await site.page.evaluate(DRAWN)) as Omit<DrawnScreen, "where" | "failure">), failure: null };
}

/** Opens `path` on a device whose record is `record`'s answers, or that holds
 * no record. */
export async function openWithRecord(site: PageOnSite, path: string, record: Walk | null): Promise<void> {
  const interview = new InterviewPage(site);
  if (record) await interview.seed(record.answers, { history: record.order, done: true });
  await interview.open(path);
}

/** The first full card's link to its authority's route page. */
export const CARD_AUTHORITY_LINK = "#main article.route a.authority-route-page";
/** The first full card's door. */
export const CARD_DOOR = "#main article.route .scoped .door";

/** Opens the results of the first walk whose screen draws the part of a full
 * card `cardPart` selects (CARD_AUTHORITY_LINK, CARD_DOOR), and hands back
 * that walk. Throws where no walk's does. */
export async function openOnAFullCard(site: PageOnSite, cardPart: string): Promise<Walk> {
  for (const walk of listWalks()) {
    await openWithRecord(site, "/", walk);
    if (await site.page.evaluate(`Boolean(document.querySelector(${JSON.stringify(cardPart)}))`)) return walk;
  }
  throw new Error(`no walk's results draw a full card's ${cardPart}`);
}

/** Where the results at the end of `walk` were read, as a drawn screen names
 * it: its destination, situation and passport, and each field it answered
 * "I don't know". */
export function sayResultsWhere({ answers }: Walk): string {
  const passport = answers[PASSPORT_FIELD] ?? "never asked";
  const unknown = Object.keys(answers)
    .filter((field) => fieldOptions(SHIPPED_DATASET, field).some((o) => o.is_unknown && o.value === answers[field]));
  const notKnowing = unknown.length > 0 ? `, not knowing ${unknown.join(", ")}` : "";
  return `results for ${answers[DESTINATION_FIELD]}/${answers[SITUATION_FIELD]} with passport ${passport}${notKnowing}`;
}

/** The results — masthead and cards — the module draws at the end of each of `walksTaken`. */
export async function readDrawnResults(site: PageOnSite, walksTaken: Walk[]): Promise<DrawnScreen[]> {
  const results: DrawnScreen[] = [];
  for (const walk of walksTaken) results.push({ where: sayResultsWhere(walk), ...(await readScreenDrawnAt(site, "/", walk)) });
  return results;
}

/** A screen the walk opens: the name it is read under, its path, and the
 * walk whose record the device holds, or null for none. */
export interface ScreenToOpen {
  where: string;
  path: string;
  record: Walk | null;
}

/**
 * The screens the module draws in the browser: the results — masthead and
 * cards — at the end of each of `walksTaken`, and the arrival line from each
 * country page and each country's first route page, for a reader with no
 * record and for one whose record is another country's.
 */
export function listScreensToOpen(walksTaken = listWalks()): ScreenToOpen[] {
  const screens: ScreenToOpen[] = walksTaken.map((walk) => ({ where: sayResultsWhere(walk), path: "/", record: walk }));
  const all = listWalks();
  for (const country of SHIPPED_DATASET.countries) {
    const code = country.code.toLowerCase();
    const elsewhere = all.find((w) => w.answers[DESTINATION_FIELD] !== code && w.answers[DESTINATION_FIELD] !== EVERY_DESTINATION)!;
    for (const record of [null, elsewhere]) {
      const recorded = record ? "with another country's record" : "with no record";
      screens.push({ where: `/?country=${code} ${recorded}`, path: `/?country=${code}`, record });
      screens.push({ where: `/?route=${country.routes[0]!.id} ${recorded}`, path: `/?route=${country.routes[0]!.id}`, record });
    }
  }
  return screens;
}

/** Each of the screens `listScreensToOpen` names for `walksTaken`, as the module draws it. */
export async function readDrawnScreens(site: PageOnSite, walksTaken = listWalks()): Promise<DrawnScreen[]> {
  const screens: DrawnScreen[] = [];
  for (const { where, path, record } of listScreensToOpen(walksTaken)) screens.push({ where, ...(await readScreenDrawnAt(site, path, record)) });
  return screens;
}

/** Each screen of `screens` the harness's width check failed on opening, with its failure. */
export const listFailures = (screens: DrawnScreen[]): string[] =>
  screens.flatMap((s) => (s.failure === null ? [] : [`${s.where}: ${s.failure}`]));

/** Whether `heading` is `notice`'s title as a card draws it: bare, or glossed
 * where the screen glosses it first. */
const isHeadingOf = (notice: Notice, heading: string): boolean =>
  heading === notice.title || heading === composePageGlossary().prose(notice.title);

/** The id of each Notice in the dataset that no screen of `screens` draws. */
export const listNoticesDrawnOnNone = (screens: DrawnScreen[]): string[] =>
  (SHIPPED_DATASET.notices ?? [])
    .filter((notice) => !screens.some((s) => s.noticeHeadings.some((heading) => isHeadingOf(notice, heading))))
    .map((notice) => notice.id);

/** A card link with where it was read: the screen it is on. */
export interface CardLinkOnScreen extends CardLink {
  where: string;
}

/** Every foot link of `screens`, with the screen it is on; only those on
 * `notice`'s card where a notice is given. */
export const listFootLinks = (screens: DrawnScreen[], notice?: Notice): CardLinkOnScreen[] =>
  screens.flatMap((s) => s.footLinks
    .filter((link) => notice === undefined || isHeadingOf(notice, link.card))
    .map((link) => ({ ...link, where: s.where })));

/** Every link to a route's authority's route page on `screens`, with the screen it is on. */
export const listAuthorityLinks = (screens: DrawnScreen[]): CardLinkOnScreen[] =>
  screens.flatMap((s) => s.authorityLinks.map((link) => ({ ...link, where: s.where })));

/** Every Learn link of `screens`, with the screen it is on. */
export const listLearnLinks = (screens: DrawnScreen[]): CardLinkOnScreen[] =>
  screens.flatMap((s) => s.learnLinks.map((link) => ({ ...link, where: s.where })));

/** Our own words on a page: without the markup a reader never reads as text,
 * and without the authority's quotes, which are its words and never ours. */
const readOurWords = (html: string): string =>
  html.replace(/<(script|style|svg|noscript|q|blockquote)\b[\s\S]*?<\/\1>/gi, " ");

/** Every heading of a page — its title and each h1 to h6 — as text. */
export function listHeadings(html: string): string[] {
  return [...readOurWords(html).matchAll(/<(title|h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => squeeze(decode(m[2]!.replace(/<[^>]+>/g, ""))))
    .filter((h) => h !== "");
}

/** The tags that start a new run of text: a sentence never runs across one. */
const BLOCK = /<\/?(?:p|div|li|ul|ol|h[1-6]|title|td|th|tr|dt|dd|dl|summary|details|section|article|header|footer|nav|main|aside|figure|figcaption|blockquote|br|hr|label|button|option|table|form|fieldset|legend)\b[^>]*>/gi;

/** What a search result or a link preview reads about a page. */
const DESCRIPTION = /<meta\s+(?:name|property)="(?:description|og:description|twitter:description)"\s+content="([^"]*)"/gi;

/**
 * Every sentence of ours on a page as a reader reads it: the text of each block, cut
 * after each full stop, question mark or exclamation mark, keeping only the
 * pieces that end on one — a label or a heading is not a sentence. The page's
 * descriptions count, since a search result prints them as sentences.
 */
export function listSentences(html: string): string[] {
  const descriptions = [...html.matchAll(DESCRIPTION)].map((m) => m[1]!);
  const blocks = readOurWords(html).replace(BLOCK, "\n").replace(/<[^>]+>/g, "").split("\n");
  return [...descriptions, ...blocks]
    .map((block) => squeeze(decode(block)))
    .flatMap((block) => block.split(/(?<=[.!?][”"’)]?)\s+(?=\S)/))
    .filter((s) => /[.!?][”"’)]?$/.test(s));
}
