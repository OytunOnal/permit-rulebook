// @level presentation
import { LANGUAGE_NAMES, formatEUR, hostKindOf, quoteLanguage, type Route } from "permit-rulebook-data";
import {
  OFFICIAL_PAGE, sayConsolidatedTextOn, sayLanguageNote, sayLearnLinkWithKind, sayReadOn, saySameNumberNote, sayThisRouteOn,
} from "./copy/quotes.js";
import { escapeHtml, escapeAttribute } from "./escape-html.js";
import { type Glossary, composePageGlossary } from "./gloss.js";
import { composeTapInlineClassAttribute } from "./tap.js";

/**
 * How a quote is framed, wherever one is shown.
 *
 * A quote is the whole claim of this product, and a claim needs a frame: which
 * language it is in, whose page it came from, and — where the source spells a
 * number differently from the way we spell it — that the two are the same
 * number.
 *
 * A quote without its frame is read aloud in the wrong voice: German statute
 * tagged as English. One frame, computed in one place, so the route pages and
 * the results card cannot drift apart.
 */

export interface QuoteFrame {
  /** The BCP 47 tag for the quote's own language, where the source has one. */
  lang?: string;
  /** The source's host, without `www.`. */
  host: string;
  /** The sentence shown under the quote, empty where there is nothing to say. */
  note: string;
}

export const readHost = (url: string): string => new URL(url).hostname.replace(/^www\./, "");

/** The label of a link to a source: whose page it opens, by its host's kind. */
export function composeLinkLabel(url: string): string {
  return hostKindOf(url) === "consolidated-text" ? sayConsolidatedTextOn(readHost(url)) : OFFICIAL_PAGE;
}

/**
 * The link to a route's Authority's route page (GLOSSARY), drawn from the
 * route alone, wherever a route offers it: a result card, a not-yet row, a
 * closed row and the route page call this one function, so they cannot drift
 * apart (#396). It names the site it opens; its look is the
 * door's (`route-link`, in quote-line.css), and the sheet puts its ↗ after it.
 */
export function drawAuthorityRoutePageLink(route: Route): string {
  return `<a class="route-link authority-route-page" href="${escapeAttribute(route.info_url)}" target="_blank" rel="noopener">${
    escapeHtml(sayThisRouteOn(readHost(route.info_url)))}</a>`;
}

/**
 * A learn link's text. Its own label says what the reader does there; where
 * the page is not the authority's, the label is followed by what the page is,
 * unless the label already says so.
 */
export function composeLearnLinkText(learn: { label: string; url: string }): string {
  if (hostKindOf(learn.url) === "authority") return learn.label;
  const kind = composeLinkLabel(learn.url);
  return learn.label.includes(kind) ? learn.label : sayLearnLinkWithKind(learn.label, kind);
}

/**
 * A learn link's text on a screen that explains its shorthand once: the label
 * glossed on the screen's memory (#151), then the page's kind where
 * it is not the authority's (#158). Every surface that prints a learn link
 * takes it here, so the two steps run in one order.
 */
export function composeGlossedLearnLinkText(learn: { label: string; url: string }, glossary: Glossary): string {
  return composeLearnLinkText({ ...learn, label: glossary.prose(learn.label) });
}

/**
 * Where the source writes a number differently from the way this page writes
 * it, say so once, beside the quote.
 *
 * The proof for €50,700 spells it `50.700`, directly under a line reading
 * €50,700, and a careful reader comparing the two sees the evidence disagreeing
 * with the claim. Nothing here is typed: both spellings are
 * derived from the amount, and the note only appears when the source's
 * spelling is actually in the quote and actually differs.
 */
export function composeSeparatorNote(amount: number, quote: string): string {
  const ours = formatEUR(amount).replace("€", "").trim();
  if (!/[.,]/.test(ours)) return "";
  // The two separators swap places, so 50,700 becomes 50.700 and 45,934.20
  // becomes 45.934,20.
  const theirs = ours.replace(/[.,]/g, (separator) => (separator === "," ? "." : ","));
  const quoteSpellsItOnlyTheirWay = quote.includes(theirs) && !quote.includes(ours);
  if (theirs === ours || !quoteSpellsItOnlyTheirWay) return "";
  return saySameNumberNote(theirs, ours);
}

/** The frame for one quote: its language, its host and what needs saying. */
export function composeQuoteFrame(
  value: { source_url: string; quote: string },
  amount?: number,
): QuoteFrame {
  const lang = quoteLanguage(value.source_url);
  const languageName = lang ? LANGUAGE_NAMES[lang] : undefined;
  return {
    lang,
    host: readHost(value.source_url),
    note: [
      languageName ? sayLanguageNote(languageName, readHost(value.source_url)) : "",
      amount !== undefined ? composeSeparatorNote(amount, value.quote) : "",
    ].filter(Boolean).join(" "),
  };
}

/**
 * The note, attached to the citation line the way every other fact on it is.
 *
 * Without a separator the read date runs straight into the note's sentence.
 * One function, so the results card and the route page cannot separate it
 * differently.
 */
export const NOTE_SEPARATOR = " · ";

export function drawNote(note: string): string {
  return note ? `<span class="note">${NOTE_SEPARATOR}${escapeHtml(note)}</span>` : "";
}

// ---------------------------------------------------------------------------
// The quote line
// ---------------------------------------------------------------------------

/** A sentence the site quotes: its words, its page, the day it was read and
 * the provision it cites, where it cites one. */
export interface QuotedValue {
  quote: string;
  source_url: string;
  retrieved_at: string;
  legal_basis?: string;
}

/** What a screen adds to a quote line, beside the quote's own frame. */
export interface QuoteLineOptions {
  /** The amount this quote is the proof of, where it is the proof of one. */
  amount?: number;
  /** What the value is called on its own line ("standard amount"). */
  label?: string;
  /** Markup said after the label: a card's period and its applies-to-you mark. */
  afterLabelHtml?: string;
  /** The citation as printed, where the screen glosses it itself; otherwise
   * the value's legal basis, glossed on the screen's memory. */
  citation?: string;
  /** A class the line wears beside `source`: a card's ruled-out amount is "unapplied". */
  lineClass?: string;
  /** Whether a long quote shows its first sentence, its whole text on the line's title. */
  trimLong?: boolean;
}

/** A read date as a quote and a headline figure both print it. */
export const drawReadDateTime = (day: string): string => `<time datetime="${escapeAttribute(day)}">${escapeHtml(sayReadOn(day))}</time>`;

/**
 * One quote line, wherever a quote is shown: the quote in its own language,
 * its host, whatever the screen adds, its citation, the day it was read, the
 * frame's note, and its own link to its source ↗ (#387). The route page's
 * rules, its notices and its stated blocks draw it, and so do the results
 * screen's cards, notices and closed rows: one line, so the two screens
 * cannot print a quote two ways.
 */
export function drawQuoteLine(value: QuotedValue, options: QuoteLineOptions = {}, glossary: Glossary = composePageGlossary()): string {
  const { lang, host, note } = composeQuoteFrame(value, options.amount);
  const { shown, trimmed } = options.trimLong ? trimQuote(value.quote) : { shown: value.quote, trimmed: false };
  const citation = options.citation ?? (value.legal_basis ? glossary.prose(value.legal_basis) : "");
  return `<div class="source${options.lineClass ? ` ${escapeAttribute(options.lineClass)}` : ""}"${trimmed ? ` title="${escapeAttribute(value.quote)}"` : ""}>
        <span><q${lang ? ` lang="${escapeAttribute(lang)}"` : ""}>${escapeHtml(shown)}</q> · ${escapeHtml(host)}${
    options.label ? ` · ${escapeHtml(options.label)}` : ""}${options.afterLabelHtml ?? ""}${
    citation ? ` · ${escapeHtml(citation)}` : ""} · <b>${drawReadDateTime(value.retrieved_at)}</b>${
    drawNote(note)}</span>
        <a ${composeTapInlineClassAttribute()} href="${escapeAttribute(value.source_url)}" target="_blank" rel="noopener">${
    escapeHtml(composeLinkLabel(value.source_url))} &#8599;</a>
      </div>`;
}

/**
 * A quote long enough to bury the card is shown to its first sentence, with
 * the whole passage on the element and its source a click away — the evidence
 * stays complete, the card stays readable (tracker #5). The notice's quotes
 * go through it as the cards' do: the Türkiye notice's runs to 640
 * characters.
 */
/** The length past which a quote buries its card: a long sentence fits under it, the Türkiye notice's 640 characters do not. */
const LONG_QUOTE_CHARACTERS = 200;

function trimQuote(quote: string): { shown: string; trimmed: boolean } {
  if (quote.length <= LONG_QUOTE_CHARACTERS) return { shown: quote, trimmed: false };
  const end = quote.indexOf(". ");
  if (end < 0 || end > LONG_QUOTE_CHARACTERS) {
    return { shown: quote.slice(0, LONG_QUOTE_CHARACTERS).trimEnd() + "…", trimmed: true };
  }
  return { shown: quote.slice(0, end + 1) + " …", trimmed: true };
}
