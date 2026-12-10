import { expect } from "vitest";

/** The fewest pages a walk over the whole site may read: fewer means it read a
 * partial build or a builder that drew nothing, and passes on what it never saw.
 * Well under the 38 the site ships (2026-12), so a route leaving the dataset
 * turns no walk red. */
export const FEWEST_PAGES_THE_SITE_SHIPS = 26;

/** Checks `pages` holds at least the fewest pages the site ships, failing with `tooFew`. */
export function expectAtLeastTheFewestPages(pages: readonly unknown[], tooFew: string): void {
  expect(pages.length, tooFew).toBeGreaterThanOrEqual(FEWEST_PAGES_THE_SITE_SHIPS);
}
