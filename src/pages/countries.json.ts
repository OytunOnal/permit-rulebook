// @level presentation
import type { APIRoute } from "astro";
import { buildCountriesJson } from "../lib/data-page.js";
import { respondWithJson } from "../lib/json-response.js";

/**
 * The country vocabulary the passport question is built from: 199 issuers and
 * the classes that carry free movement, with the sourced legs behind them.
 */
export const GET: APIRoute = () => respondWithJson(buildCountriesJson());
