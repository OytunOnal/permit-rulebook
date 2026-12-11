// @level presentation
import type { APIRoute } from "astro";
import { composeRobotsTxt } from "../lib/sitemap.js";

/**
 * `/robots.txt`. It holds nothing back; it exists to say so, and to name the
 * sitemap, which is how a crawler learns about pages nothing outside the site
 * links to.
 */
export const GET: APIRoute = () =>
  new Response(composeRobotsTxt(), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
