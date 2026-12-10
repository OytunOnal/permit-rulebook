import type { Dataset } from "permit-rulebook-data";
import { routePages } from "../src/lib/route-page/route-page.js";

/** The rendered route page, by the address a person reads it at. Throws where
 * no page is built at that address. */
export function pageAt(dataset: Dataset, address: string): string {
  const page = routePages(dataset).find((p) => p.path.includes(address));
  if (!page) throw new Error(`precondition: a route page is built at ${address}`);
  return page.html;
}
