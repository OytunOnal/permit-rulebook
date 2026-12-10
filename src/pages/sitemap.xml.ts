// @level presentation
import type { APIRoute } from "astro";
import { sitemapXml } from "../lib/sitemap.js";
import { dataset } from "../lib/valid-dataset.js";

/**
 * `/sitemap.xml`, listing the pages generated from the rules, which nothing
 * outside the site links to. Built from the dataset in `lib/sitemap.ts`, so it
 * cannot fall out of step with the pages the same dataset produces.
 */
export const GET: APIRoute = () =>
  new Response(sitemapXml(dataset), {
    headers: { "content-type": "application/xml; charset=utf-8" },
  });
