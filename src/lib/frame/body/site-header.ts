// @level presentation
import {
  CHECK_YOURS, COUNTRIES, FEEDBACK, MENU, MENU_CLOSE, PRODUCT_NAME, SITE_NAV_LABEL, THE_DATA,
} from "../../copy/frame.js";
import { drawSeal } from "../../identity.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import { DATA_PATH, FEEDBACK_PATH, resolveSiteUrl } from "../../site.js";

/**
 * The site header: the identity and the navigation, on every page from here.
 *
 * One string for every page, so every page navigates the same way and a
 * reader can move from one country to another from anywhere.
 *
 * There are no crumbs: the wordmark and the marked country say where you are,
 * and the h1 names the page.
 */

/** Where a page stands in the navigation, so the header can mark it. */
export interface HeaderPlace {
  /** The country whose section this page belongs to, by path. */
  countryPath?: string;
  /** `page` on the country page itself, `true` on a route page under it. */
  current?: "page" | "true";
  /**
   * The page's own address, where the row itself holds it — the interview,
   * `/data/` and `/feedback/` each mark their own word the way a country page
   * marks its country. A country's path
   * never goes here: that one lives inside the disclosure and is marked by
   * `countryPath`.
   */
  here?: string;
}

/** The four countries, plus the two places every page can reach. */
export interface NavLink {
  path: string;
  label: string;
  /** The interview: bordered, because it is the one thing to DO here. */
  action?: boolean;
}

/**
 * The `aria-current` a country's link carries on this page, or nothing: the
 * header's and the footer's mark, so the two cannot disagree.
 */
export function composeCountryMark(link: NavLink, place: HeaderPlace): string {
  const isThisCountry = Boolean(place.countryPath) && link.path === place.countryPath;
  return isThisCountry && place.current ? ` aria-current="${escapeAttribute(place.current)}"` : "";
}

/** The `aria-current` a header link carries on this page, or nothing. */
function composeCurrentMark(link: NavLink, place: HeaderPlace): string {
  const countryMark = composeCountryMark(link, place);
  if (countryMark) return countryMark;
  if (place.here && link.path === place.here) return ' aria-current="page"';
  return "";
}

/** One link in the header's row or its countries' list, marked where it is this page. */
function drawNavItem(link: NavLink, place: HeaderPlace): string {
  return `<a class="tap-min${link.action ? " check" : ""}" href="${escapeAttribute(resolveSiteUrl(link.path))}"${
    composeCurrentMark(link, place)}>${escapeHtml(link.label)}</a>`;
}

/**
 * The four countries under one word, which keeps the row to four items; on a
 * page that belongs to a country the word is that country's own name, so the
 * header says where you are.
 *
 * A `<details>`, so it opens with no script and the keyboard reaches it. The
 * phone menu shows the same four rows under the heading inside it, which is
 * why the heading is markup rather than a second nav: one set of links, and
 * no country name written anywhere twice.
 */
function drawCountriesDisclosure(countries: NavLink[], place: HeaderPlace): string {
  const here = countries.find((c) => c.path === place.countryPath);
  return `<details class="countries"><summary class="tap-min">${
    escapeHtml(here ? here.label : COUNTRIES)}</summary><div class="list"><span class="group">${
    escapeHtml(COUNTRIES)}</span>${countries.map((link) => drawNavItem(link, place)).join("")}</div></details>`;
}

export function drawSiteHeader(countries: NavLink[], place: HeaderPlace = {}): string {
  const drawItem = (link: NavLink): string => drawNavItem(link, place);
  const links = [
    drawCountriesDisclosure(countries, place),
    '<span class="sep" aria-hidden="true"></span>',
    // One name for it: the header says "Check yours" and so does the footer;
    // the page's own button says which country.
    drawItem({ path: "/", label: CHECK_YOURS, action: true }),
    drawItem({ path: DATA_PATH, label: THE_DATA }),
    // The word a reader meets the moment any page opens on a desktop, and one
    // tap behind Menu on a phone.
    drawItem({ path: FEEDBACK_PATH, label: FEEDBACK }),
  ].join("");
  // The button's two words ride on it as attributes: the script that swaps
  // them reads the button and never a word of its own.
  return `<header class="site-head">
      <a class="wordmark tap-min" href="${escapeAttribute(resolveSiteUrl("/"))}">${drawSeal()}${escapeHtml(PRODUCT_NAME)}</a>
      <button class="menu tap-min" type="button" aria-expanded="false" aria-controls="site-nav" data-word-closed="${
    escapeAttribute(MENU)}" data-word-open="${escapeAttribute(MENU_CLOSE)}">${escapeHtml(MENU)}</button>
      <nav class="nav" id="site-nav" aria-label="${escapeAttribute(SITE_NAV_LABEL)}">${links}</nav>
    </header>`;
}
