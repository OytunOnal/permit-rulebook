import type { Dataset } from "permit-rulebook-data";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";

/** The rendered route page, by the address a person reads it at, on the pinned
 * watch state. Throws where no page is built at that address. */
export function drawRoutePageAt(dataset: Dataset, address: string): string {
  const page = makeRoutePages(dataset, PINNED_WATCH_STATE).find((p) => p.path.includes(address));
  if (!page) throw new Error(`precondition: a route page is built at ${address}`);
  return page.html;
}
