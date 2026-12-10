// @level domain
/**
 * The traffic counter's site id.
 *
 * Cloudflare Web Analytics is cookieless and stores nothing about a visitor: it
 * records the page view, the address, the referrer and the country, and nothing
 * a reader answered here — the interview never sends an answer anywhere, and
 * this does not change that (human decision, 2026-09-08). The token is a public
 * site id that identifies the site to Cloudflare, not a secret: it ships inside
 * the page, as Cloudflare's own snippet does.
 */
export const TRAFFIC_COUNTER_TOKEN = "50d203a6cbed4e3a84ba3629843d6ac9";

/** Where the beacon comes from, named once so a test can allow exactly it. */
export const TRAFFIC_COUNTER_SCRIPT = "https://static.cloudflareinsights.com/beacon.min.js";

/** Where the beacon reports to — the one other address this site talks to. */
export const TRAFFIC_COUNTER_REPORTS = "https://cloudflareinsights.com/cdn-cgi/rum";
