// @level presentation
import type { APIRoute } from "astro";
import { respondWithJson } from "../lib/json-response.js";
import { dataset } from "../lib/valid-dataset.js";

/**
 * The whole dataset, as the site serves it: the same file the pages are built
 * from, validated at this boundary like every other door.
 */
export const GET: APIRoute = () => respondWithJson(dataset);
