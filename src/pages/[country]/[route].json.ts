// @level presentation
import type { APIRoute } from "astro";
// The watch's own record of its last run: the one input of this page that moves without a person.
import watchState from "permit-rulebook-data/watch/state.json";
import { listRouteAddresses } from "../../lib/slug.js";
import { makeRoutePage } from "../../lib/route-page/make-route-page.js";
import { respondWithJson } from "../../lib/json-response.js";
import { dataset } from "../../lib/valid-dataset.js";

/**
 * The data door, one route wide.
 *
 * The route exactly as the dataset holds it — every quote, every read date,
 * every history entry — not a re-typing of what the page shows, so a reader
 * can consume the record the route page draws.
 */
export async function getStaticPaths() {
  return listRouteAddresses(dataset).map((address) => ({
    params: { country: address.countrySlug, route: address.routeSlug },
    props: { json: makeRoutePage(dataset, address, watchState).json },
  }));
}

// Serves the record getStaticPaths built for this address, so the file holds what the route page draws.
export const GET: APIRoute = ({ props }) => respondWithJson(props.json);
