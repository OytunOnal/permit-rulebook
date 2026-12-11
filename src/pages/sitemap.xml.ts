// @level presentation
import type { APIRoute } from "astro";
// The watch's own record of its last run: the one input of this page that moves without a person.
import watchState from "permit-rulebook-data/watch/state.json";
import { drawSitemapXml } from "../lib/sitemap.js";
import { dataset } from "../lib/valid-dataset.js";

/**
 * `/sitemap.xml`, listing the pages generated from the rules, which nothing
 * outside the site links to. Built from the dataset in `lib/sitemap.ts`, so it
 * cannot fall out of step with the pages the same dataset produces.
 */
export const GET: APIRoute = () =>
  new Response(drawSitemapXml(dataset, watchState), {
    headers: { "content-type": "application/xml; charset=utf-8" },
  });
