// @level presentation
/**
 * Where this build believes it lives, and where the data behind it lives.
 *
 * Every one of these is a GitHub-side fact the build cannot know: the
 * repositories are renamed by a person, the Pages deployment is switched on by
 * a person, the custom domain is bound by a person. So each is a default with
 * an override, stated here rather than typed into a template — an absolute
 * `og:image` URL guessed in twelve places is twelve places to be wrong.
 *
 * `SITE_URL` comes from `astro.config.mjs`, which reads the `SITE_URL`
 * environment variable; the default below is the domain the identity mock
 * shows in its link preview. A deploy under a different name sets the variable
 * and everything absolute on every page follows it.
 */
const DEFAULT_SITE_URL = "https://permitrulebook.com";

// The deploy's own address when it sets one, else the default, with no trailing slash so a path joins it once.
export const SITE_URL: string = (import.meta.env.SITE ?? DEFAULT_SITE_URL).replace(/[/]+$/, "");

/**
 * The path the site is served under, with no trailing slash: "" at a domain
 * root, "/permit-rulebook" on GitHub Pages. Astro sets `BASE_URL` from the
 * `base` config, which `astro.config.mjs` reads off SITE_URL's own path.
 *
 * Empty in the test runner and in any plain-Node caller, which is the root
 * case and therefore the right default.
 */
const BASE = import.meta.env.BASE_URL.replace(/[/]+$/, "");

/**
 * Every internal URL the site emits goes through here.
 *
 * A root-absolute `/germany/…` is correct at a domain root and broken under a
 * subpath: GitHub Pages serves a project repository at
 * `https://oytunonal.github.io/permit-rulebook/`, where every such link lands
 * outside the site. One helper, so there is one place that can be wrong — and
 * at the root it returns the path unchanged.
 */
export const resolveSiteUrl = (path: string): string => {
  const joined = `${BASE}/${String(path).replace(/^[/]+/, "")}`;
  // A page's address ends in a slash, because that is the address the host
  // serves; a slash-less one answers 301, pointing a crawler at a redirect.
  // A file keeps its name: `/germany/x.json` is not a directory.
  const [pathname, rest = ""] = joined.split(/(?=[?#])/, 2) as [string, string?];
  const isFile = /[.][a-z0-9]+$/i.test(pathname);
  return `${isFile || pathname.endsWith("/") ? pathname : `${pathname}/`}${rest}`;
};

/** The origin alone, for the absolute URLs a link preview reads. */
const ORIGIN = new URL(SITE_URL).origin;

/** An absolute URL for an internal path, base included. */
export const composeAbsoluteUrl = (path: string): string => `${ORIGIN}${resolveSiteUrl(path)}`;

/** The on-site data page — the header's destination and the footer's. */
export const DATA_PATH = "/data";

/** The data page's old address, kept as a sign pointing at it. */
export const STATUS_PATH = "/status";

/** The page a wrong address lands on. */
export const NOT_FOUND_PATH = "/404";

/** The full dataset, as the site serves it. */
export const DATASET_JSON_PATH = "/dataset.json";
/** The country vocabulary the passport question is built from. */
export const COUNTRIES_JSON_PATH = "/countries.json";

/** The page that holds the feedback door: the header's word, the footer's row
 * and the results line all lead here. */
export const FEEDBACK_PATH = "/feedback";

/**
 * The data repository, by the name decision 1 gives it. A rename is done on
 * GitHub by a person; nothing here can do it.
 */
export const REPO_DATA = "https://github.com/OytunOnal/permit-rulebook-data";

/** Where a stranger's first piece of feedback goes — on the product itself, so
 * it has somewhere to land the day the link goes out (decision 4). */
export const TRACKER_URL = `${REPO_DATA}/issues/new/choose`;

/**
 * The address a reader writes to — the one door that needs no account.
 *
 * It is an alias on the site's own domain, routed to the human's inbox by
 * Cloudflare Email Routing. **The routing is the human's to set up, and this
 * name is the proposed one until they say it works**: the gate before the
 * merge is a mail sent to the alias from another address arriving in their
 * inbox, and only then does this constant become the live name
 * (`tests/feedback-page.test.ts`; the decision of 2026-09-16). Until then the branch builds with the
 * name below and does not merge — merge is the deploy, and the deploy names
 * the address.
 *
 * One constant, because it is printed in plain text and linked in two places
 * and written into three `mailto:` templates: an address that is right in four
 * of five of them is an address that loses mail.
 */
export const FEEDBACK_ADDRESS = "feedback@permitrulebook.com";

/**
 * Where each door's button goes: Gmail's compose screen, with the address,
 * the subject and the headings in the query.
 *
 * A `mailto:` opens nothing on a desktop with no mail application, so the
 * button opens Gmail and the `mailto:` is the second link. It is a plain
 * link and a navigation, not a request: the page's policy is not widened for
 * it. Named once, so a test can pin the origin to exactly this.
 */
export const GMAIL_COMPOSE_URL = "https://mail.google.com/mail/";

/**
 * Every route researched and deliberately left out, with the reason. A country
 * index says what it does not hold as well as what it does; until that file has
 * a page of its own, the link goes to the file in the data repository.
 */
export const EXCLUSIONS_URL = `${REPO_DATA}/blob/master/data/exclusions.md`;

/**
 * The issue form for a route or a country we do not hold yet — the tracker's
 * own `new-need` template, so the reader lands on the questions rather than on
 * a blank box.
 */
export const NEW_NEED_URL = `${REPO_DATA}/issues/new?template=new-need.yml`;

/**
 * Sponsorship. Until Sponsors is switched on for the account, GitHub serves
 * its own "not accepting sponsorships" page here, which is the truth of it.
 */
export const SPONSOR_URL = "https://github.com/sponsors/OytunOnal";

/** The dataset licence, linked rather than stated as unlinked text: a door
 * with no handle. */
export const DATA_LICENCE_URL = `${REPO_DATA}/blob/master/data/LICENSE`;

/** The social card, rendered at `SOCIAL_CARD_WIDTH`×`SOCIAL_CARD_HEIGHT` and committed under `public/`. */
export const SOCIAL_CARD_PATH = "/social-card.png";
