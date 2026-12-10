// @level presentation
import type { APIRoute } from "astro";
import { dataset } from "../lib/valid-dataset.js";

/**
 * The whole dataset, as the site serves it: the same file the pages are built
 * from, validated at this boundary like every other door.
 */
export const GET: APIRoute = () =>
  new Response(`${JSON.stringify(dataset, null, 2)}\n`, {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
