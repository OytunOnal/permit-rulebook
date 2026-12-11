// @level infrastructure
/**
 * The path the site is served under, for anything that drives it.
 *
 * The build reads it from SITE_URL (see `astro.config.mjs`); so must the
 * harness, or it drives a site that is not there. On 2026-09-08 CI built under
 * `https://oytunonal.github.io/permit-rulebook/` and every browser check failed
 * at once: the static server mounted `dist/` at the root, so every stylesheet
 * and script 404'd and the pages measured as unstyled; and `astro dev`, which
 * serves only under its base, answered 404 at `/`, so the readiness probe never
 * saw it come up and timed out after ninety seconds.
 *
 * Returns "" at a domain root and "/permit-rulebook" under a subpath — no
 * trailing slash, so `${base}${path}` is always right. A SITE_URL that is no
 * URL throws, saying how to set it and not echoing its value: read as the
 * root, it would drive a site that is not there.
 */
export function readSiteBase(siteUrl = process.env.SITE_URL) {
  if (!siteUrl) return "";
  if (!URL.canParse(siteUrl)) {
    throw new Error("Set SITE_URL to the site's full address, such as https://permitrulebook.com/, or unset it: its value is not a URL.");
  }
  return new URL(siteUrl).pathname.replace(/[/]+$/, "");
}

/** A full URL for a site path, under whatever base is in force. */
export function composeAbsoluteUrl(origin, base, path) {
  return `${origin}${base}${path.startsWith("/") ? path : `/${path}`}`;
}
