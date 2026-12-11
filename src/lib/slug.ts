// @level presentation
import type { Country, Dataset, Route } from "permit-rulebook-data";

/**
 * The address of a route page.
 *
 * `/germany/eu-blue-card-general` — the country as a person names it, the route
 * as the authority names it. Not the dataset ids (`de-blue-card-general`),
 * which are keys, not words: a URL a stranger sees in a search result is a
 * user-facing string like any other, and a two-letter storage prefix is a fact
 * about us.
 *
 * The slug is derived from the route's own name, with anything the authority
 * put in brackets — the local-language name, the statute number — dropped: it
 * is there to disambiguate on a card, and it makes an unreadable URL. What
 * remains has to be unique inside its country, which `listRouteAddresses` proves
 * rather than assumes; a collision would silently overwrite one route's page
 * with another's at build time.
 *
 * Accents are decomposed and their marks dropped, so a French route name is
 * still addressable if one ever escapes its brackets.
 */
const DIACRITICS = /\p{M}/gu;

/**
 * Brackets come off from the inside out. A single pass over `\([^)]*\)` stops
 * at the first closing bracket, so "Researcher (Directive (EU) 2016/801)" would
 * keep its tail and address itself by a directive number nobody searches for.
 */
const stripBrackets = (s: string): string => {
  let out = s;
  for (;;) {
    const next = out.replace(/\([^()]*\)/g, " ");
    if (next === out) return next.replace(/[()]/g, " ");
    out = next;
  }
};

const slugify = (s: string): string =>
  stripBrackets(s.normalize("NFD").replace(DIACRITICS, ""))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const composeCountrySlug = (country: Country): string => slugify(country.name);

/**
 * A route's address: its own `slug` where it has pinned one, and its name
 * otherwise.
 *
 * The name is for the reader and changes when it reads badly. The address is
 * a promise to everyone who linked to it, so a pinned slug holds it still.
 */
export const composeRouteSlug = (route: Route): string => route.slug ?? slugify(route.name);

export const composeRoutePath = (country: Country, route: Route): string =>
  `/${composeCountrySlug(country)}/${composeRouteSlug(route)}`;

/**
 * The country's own page — the directory the route pages already live in.
 *
 * It is the address a person shortens a route's URL to, and the one a crawler
 * climbs to, so something must be served there. No trailing slash, so it is written the way every other internal
 * path here is written and reaches `resolveSiteUrl()` the same shape.
 */
export const composeCountryPath = (country: Country): string => `/${composeCountrySlug(country)}`;

/** The interview's address scoped to this country: where "Check yours" leads from its pages. */
export const composeCountryCheckPath = (country: Country): string => `/?country=${country.code.toLowerCase()}`;

/** The interview's address scoped to this route: where a route page's "Check yours" leads. */
export const composeRouteCheckPath = (route: Route): string => `/?route=${route.id}`;

/**
 * A country page's address. It lives beside the route pages' addresses, not in
 * the country page, so the 404 and the sitemap read it without importing a page
 * (#323).
 */
export interface CountryAddress {
  country: Country;
  slug: string;
  path: string;
}

/** Every country page this dataset produces. Four at launch. */
export function listCountryAddresses(dataset: Dataset): CountryAddress[] {
  return dataset.countries.map((country) => ({
    country,
    slug: composeCountrySlug(country),
    path: composeCountryPath(country),
  }));
}

/**
 * A country's link: its page's path, under the country's own name. The
 * header, the footer and the 404 each link the countries by it — the first of
 * the two clicks that reach every route page. Generated here rather than
 * written into a template, so a fifth country is linked the day it lands in
 * the dataset.
 */
export interface CountryLink {
  path: string;
  label: string;
}

export function listCountryLinks(dataset: Dataset): CountryLink[] {
  return listCountryAddresses(dataset).map(({ country, path }) => ({ path, label: country.name }));
}

/** The data door: this one route, as the dataset holds it. */
export const composeRouteJsonPath = (country: Country, route: Route): string =>
  `${composeRoutePath(country, route)}.json`;

export interface RouteAddress {
  country: Country;
  route: Route;
  countrySlug: string;
  routeSlug: string;
  path: string;
}

/**
 * Every route page this dataset produces, addressed. Throws on a collision:
 * two routes sharing an address is one route with no page, and a build that
 * ships twenty-two pages where it promised twenty-three should not be quiet
 * about it.
 */
export function listRouteAddresses(dataset: Dataset): RouteAddress[] {
  const seen = new Map<string, string>();
  const out: RouteAddress[] = [];
  for (const country of dataset.countries)
    for (const route of country.routes) {
      const address = {
        country, route,
        countrySlug: composeCountrySlug(country),
        routeSlug: composeRouteSlug(route),
        path: composeRoutePath(country, route),
      };
      const clash = seen.get(address.path);
      if (clash)
        throw new Error(
          `two routes want the same page: ${clash} and ${route.id} both address ${address.path}`,
        );
      seen.set(address.path, route.id);
      out.push(address);
    }
  return out;
}
