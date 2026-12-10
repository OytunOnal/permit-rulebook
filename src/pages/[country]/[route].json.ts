// @level presentation
import type { APIRoute } from "astro";
import rawDataset from "permit-rulebook-data/data/dataset.json";
import { assertValidDataset } from "permit-rulebook-data/validate";
import { routeAddresses } from "../../lib/slug.js";
import { routePage } from "../../lib/route-page/route-page.js";

/**
 * The data door, one route wide.
 *
 * The route exactly as the dataset holds it — every quote, every read date,
 * every history entry — not a re-typing of what the page shows, so a reader
 * can consume the record the route page draws.
 */
export async function getStaticPaths() {
  const dataset = assertValidDataset(rawDataset);
  return routeAddresses(dataset).map((address) => ({
    params: { country: address.countrySlug, route: address.routeSlug },
    props: { json: routePage(dataset, address).json },
  }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(`${JSON.stringify(props.json, null, 2)}\n`, {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
