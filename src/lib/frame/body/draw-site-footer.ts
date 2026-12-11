// @level presentation
import {
  CHECK_YOURS, CODE_LICENCE, COUNTRIES, sayCopyrightNotice, DATA_FOOTER_ROW, sayDataLicence, sayDatasetVersionLabel,
  FEEDBACK, FEEDBACK_FOOTER_ROW, LAST_RUN, sayLicenceFooterRow, PRODUCT_NAME, NO_LONGER_UPDATED, drawReadRange,
  REPOSITORY_FOOTER_ROW, ROUTE_AS_JSON, SPONSOR_FOOTER_ROW, THE_DATA, sayUnreadLabel,
} from "../../copy/frame.js";
import { drawSeal } from "../../identity.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import { DATA_PATH, FEEDBACK_PATH, resolveSiteUrl } from "../../site.js";
import { drawOutboundLink } from "../../tap.js";
import { composeCountryMark, type HeaderPlace, type NavLink } from "./draw-site-header.js";

/**
 * The site footer: the same block under every page.
 *
 * One footer, from the same source as the header, so the way out of the
 * product does not depend on which page a reader is standing on.
 *
 * Its links look like links at rest: a resting underline, not the header's
 * borderless row, since an underline on hover alone is found only by a mouse,
 * and a phone has no hover at all.
 */
export interface FooterPlace extends HeaderPlace {
  /** The route's own JSON, on a route page only. */
  jsonPath?: string;
  /** Where "Check yours" starts, pre-scoped where a country is known. */
  checkPath?: string;
}

export interface FooterFacts {
  /** The read range, both ends: every quoted sentence's, notices included. */
  read: { oldest: string; newest: string };
  datasetVersion: string;
  /** The day the watch last ran — empty where it never has. */
  lastRun: string;
  /**
   * How many of the sources behind these values that run did not read — 0 on
   * every day the watch got all of them, which is every day but the ones this
   * line exists for. The words are `sayUnreadLabel`'s, beside the other two
   * surfaces that say it; this file knows markup, not copy.
   */
  unread: number;
  disclaimer: string;
  licenceUrl: string;
  licenceName: string;
  repository: string;
  /** The sponsor link, in the feedback column. */
  sponsor: string;
  owner: string;
  year: string;
}

/**
 * The separator between the footer's data tokens. The space before the dot is
 * non-breaking, so the dot ends the line it belongs to and the break falls
 * after it: the data line breaks at its separators before it breaks anywhere
 * else, and nothing that cannot break is ever wider than its column.
 */
const SEP = "\u00a0\u00b7 ";

/**
 * The one break the last-run parenthesis may take, and where: at its
 * separator, after the dot, as every other break on the line — `SEP`'s
 * non-breaking space before the dot, its ordinary space after, with the held
 * token closed and reopened around that space.
 *
 * The parenthesis with a count is wider than the 348 px column at 390, so each
 * half is held in its own token, whole, and the line may break between them;
 * on a clean day the markup has no break.
 */
const SEP_BREAK = `${SEP.trimEnd()}</span> <span class="keep">`;

/** One country's row in the footer's first column, marked where it is this page. */
function drawCountryRow(link: NavLink, place: FooterPlace): string {
  return `<li><a class="tap-min" href="${escapeAttribute(resolveSiteUrl(link.path))}"${composeCountryMark(link, place)}>${escapeHtml(link.label)}</a></li>`;
}

/** The rows of the footer's data column: the data page, the route's own JSON, the repository and the licence. */
function drawDataRows(facts: FooterFacts, place: FooterPlace): string {
  return [
    `<li><a class="tap-min" href="${escapeAttribute(resolveSiteUrl(DATA_PATH))}">${escapeHtml(DATA_FOOTER_ROW)}</a></li>`,
    // Only where there is a route to serve: the other pages render the column
    // without it rather than linking a file that is not theirs.
    place.jsonPath ? `<li><a class="tap-min" href="${escapeAttribute(resolveSiteUrl(place.jsonPath))}">${escapeHtml(ROUTE_AS_JSON)}</a></li>` : "",
    `<li>${drawOutboundLink(facts.repository, REPOSITORY_FOOTER_ROW)}</li>`,
    `<li>${drawOutboundLink(facts.licenceUrl, sayLicenceFooterRow(facts.licenceName))}</li>`,
  ].filter(Boolean).join("");
}

/** The watch's last run, in its held parenthesis, with the unread count where there is one; nothing where it never ran. */
function drawLastRun(facts: FooterFacts): string {
  if (!facts.lastRun) return "";
  return ` <span class="keep">(${escapeHtml(LAST_RUN)} <time datetime="${escapeAttribute(facts.lastRun)}">${escapeHtml(facts.lastRun)}</time>${
    facts.unread ? `${SEP_BREAK}${escapeHtml(sayUnreadLabel(facts.unread))}` : ""})</span>`;
}

/** One end of the read range: its day, in bold. */
const drawReadDay = (day: string): string => `<b><time datetime="${escapeAttribute(day)}">${escapeHtml(day)}</time></b>`;

/** The footer's last line: the mark, the licences and the owner, then the health signal. */
function drawFooterLine(facts: FooterFacts): string {
  return `<div class="line">
      <span><a class="mark tap-min" href="${escapeAttribute(resolveSiteUrl("/"))}">${drawSeal()}${escapeHtml(PRODUCT_NAME)}</a>${SEP}<span class="keep">${
    escapeHtml(CODE_LICENCE)}</span>${SEP}<span class="keep">${escapeHtml(sayDataLicence(facts.licenceName))}</span>${SEP}<span class="keep">${
    escapeHtml(sayCopyrightNotice(facts.year, facts.owner))}</span></span>
      <span>${drawReadRange(drawReadDay(facts.read.oldest), drawReadDay(facts.read.newest))}${SEP}${
    escapeHtml(NO_LONGER_UPDATED)}${drawLastRun(facts)}${SEP}<span class="keep">${escapeHtml(sayDatasetVersionLabel(facts.datasetVersion))}</span></span>
    </div>`;
}

export function drawSiteFooter(
  countries: NavLink[], facts: FooterFacts, place: FooterPlace = {},
): string {
  return `<footer class="site-foot">
    <p class="disclaimer">${escapeHtml(facts.disclaimer)}</p>
    <div class="cols">
      <div class="col">
        <h3>${escapeHtml(COUNTRIES)}</h3>
        <ul>${countries.map((link) => drawCountryRow(link, place)).join("")}
          <li class="act"><a class="tap-min" href="${
    escapeAttribute(resolveSiteUrl(place.checkPath ?? "/"))}">${escapeHtml(CHECK_YOURS)}</a></li>
        </ul>
      </div>
      <div class="col">
        <h3>${escapeHtml(THE_DATA)}</h3>
        <ul>${drawDataRows(facts, place)}</ul>
      </div>
      <div class="col">
        <h3>${escapeHtml(FEEDBACK)}</h3>
        <ul>
          <li><a class="tap-min" href="${escapeAttribute(resolveSiteUrl(FEEDBACK_PATH))}">${escapeHtml(FEEDBACK_FOOTER_ROW)}</a></li>
          <li>${drawOutboundLink(facts.sponsor, SPONSOR_FOOTER_ROW)}</li>
        </ul>
      </div>
    </div>
    ${drawFooterLine(facts)}
  </footer>`;
}
