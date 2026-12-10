// @level presentation
import type { APIRoute } from "astro";
import rawDataset from "permit-rulebook-data/data/dataset.json";
import { assertValidDataset } from "permit-rulebook-data/validate";
import { jsonResponse } from "../lib/json-response.js";

/**
 * The whole dataset, as the site serves it: the same file the pages are built
 * from, validated at this boundary like every other door.
 */
export const GET: APIRoute = () => jsonResponse(assertValidDataset(rawDataset));
