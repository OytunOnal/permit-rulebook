import { beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { expectAtLeastTheFewestPages } from "./fewest-pages.js";
import { drawInterviewFrameAlone } from "./frame-alone.js";
import { POLICY_TAG, readBuiltPages, type ReaderPage } from "./reader-pages.js";
import { warnBuildNotTested, sayWhyNoBuild } from "./why-no-build.js";
import { FIRST_PAINT_SCRIPT } from "../src/lib/first-paint.js";
import { COPY_SCRIPT } from "../src/lib/clipboard.js";
import { TRAFFIC_COUNTER_REPORTS, TRAFFIC_COUNTER_SCRIPT } from "../src/lib/traffic-counter.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The traffic counter is the first third-party script this site runs
 * (2026-09-08). A page with no policy would let anything injected into it talk
 * to anywhere, so every page names what may execute and where it may connect.
 *
 * What this cannot do, said out loud: a meta policy carries no
 * `frame-ancestors` and no `report-uri` — both need a response header, and
 * GitHub Pages sets none on a custom domain. HSTS is in the same position.
 * Those are the human's to add at the edge if the site ever moves behind one.
 */

/** The menu script, read through the frame's entry: the frame keeps it private. */
const MENU_SCRIPT = drawInterviewFrameAlone(SHIPPED_DATASET).menuScript;

/** A script's hash as a policy names it: CSP's `'sha256-…'` source, over the script's UTF-8 bytes. */
const composeHashSource = (source: string): string =>
  `'sha256-${createHash("sha256").update(source, "utf8").digest("base64")}'`;

/** Why the built pages cannot be read here, or null when they can. */
const noBuild = sayWhyNoBuild("dist/");

/**
 * The policy as SHIPPED. It is read off a built page rather than recomputed
 * here: the builder returns nothing under `astro dev`, whose own injected
 * scripts it would block, and a test process is a dev environment
 * (2026-09-08).
 */
const readShippedPolicy = (pages: ReaderPage[]): string => {
  const home = pages.find((p) => p.where === "/index.html");
  expect(home, "nothing is built — run npm run build").toBeDefined();
  const found = POLICY_TAG.exec(home!.html);
  expect(found, "the built home page carries no policy").toBeTruthy();
  // What the BROWSER sees: the attribute is escaped on the way out, and
  // entities are decoded on the way in.
  return found![1]!
    .split("&#39;").join("'")
    .split("&quot;").join(String.fromCharCode(34))
    .split("&amp;").join("&");
};

/** Checks every page carries the home page's policy, byte for byte as shipped. */
function expectTheSamePolicyEverywhere(pages: ReaderPage[]): void {
  // Compared as SHIPPED — the escaped attribute, byte for byte — so a page
  // that ships a different policy fails whatever the entities look like.
  const home = pages.find((p) => p.where === "/index.html")!;
  const asShipped = POLICY_TAG.exec(home.html)![0];
  for (const page of pages)
    expect(page.html, `${page.where} has no policy`).toContain(asShipped);
}

/** Checks the policy names the counter's two hosts and nothing else off this site. */
function expectOnlyTheCounterOffSite(pages: ReaderPage[]): void {
  const policy = readShippedPolicy(pages);
  expect(policy).toContain(`script-src 'self' ${TRAFFIC_COUNTER_SCRIPT}`);
  expect(policy).toContain(`connect-src 'self' ${new URL(TRAFFIC_COUNTER_REPORTS).origin}`);
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("object-src 'none'");
  expect(policy).toContain("form-action 'none'");
  // No wildcard anywhere, and no unsafe script.
  expect(policy).not.toContain("*");
  expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
  expect(policy).not.toContain("'unsafe-eval'");
}

/** Checks one page's inline scripts: each one that runs is hashed in the policy, each one that does not is a data block. */
function expectInlineScriptsHashed(page: ReaderPage, policy: string): void {
  const inline = [...page.html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g)];
  for (const [, attributes, source] of inline) {
    const type = /type="([^"]*)"/.exec(attributes ?? "")?.[1];
    const isTypeTheBrowserDoesNotRun = type && type !== "module" && type !== "text/javascript";
    if (isTypeTheBrowserDoesNotRun) {
      // A data block earns its exemption by being one: parseable data, with
      // nothing in it that could run if a browser changed its mind.
      expect(type, `${page.where}: an inline script of an unexpected type`).toBe("application/ld+json");
      expect(() => JSON.parse(source!), `${page.where}: a data block that is not data`).not.toThrow();
      continue;
    }
    expect(policy, `${page.where}: an inline script the policy does not hash`).toContain(composeHashSource(source!));
  }
}

/**
 * Every inline script that RUNS is hashed. A `type` the browser does not
 * execute — the data page's `application/ld+json` block, which describes the
 * dataset for a crawler — is not a script at all: the HTML parser calls it a
 * data block, never prepares it, and `script-src` never sees it. Measured
 * rather than assumed: the built data page loads in a real browser with zero
 * console errors and no refusal in the log (`npm run smoke`, 2026-09-09),
 * and hashing it would have put a dataset-dependent hash in every page's
 * policy for a string only one page carries.
 */
function expectEveryRunningInlineScriptHashed(pages: ReaderPage[]): void {
  const policy = readShippedPolicy(pages);
  for (const page of pages) expectInlineScriptsHashed(page, policy);
}

/**
 * The one policy names every inline script the site has, and each page runs
 * the ones it needs: three hashes everywhere, because a page with a policy
 * of its own is a page nobody compares (s10); the interview runs the
 * pre-paint script and the menu, /feedback/ the menu and the copy button
 * (s13), every other page the menu alone. Stated as counts so a fourth
 * script, or a page quietly running one it should not, turns this red.
 */
function expectExactlyTheScriptsEachPageNeeds(pages: ReaderPage[]): void {
  const policy = readShippedPolicy(pages);
  const hashes = [...policy.matchAll(/'sha256-[^']*'/g)].map((m) => m[0]);
  expect(hashes.length).toBe(3);
  expect(new Set(hashes)).toEqual(new Set([MENU_SCRIPT, FIRST_PAINT_SCRIPT, COPY_SCRIPT].map(composeHashSource)));
  const scriptsOfPage: Record<string, string[]> = {
    "/index.html": [FIRST_PAINT_SCRIPT, MENU_SCRIPT],
    "/feedback/index.html": [MENU_SCRIPT, COPY_SCRIPT],
  };
  for (const page of pages) {
    const running = [...page.html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => composeHashSource(m[1]!));
    const wanted = scriptsOfPage[page.where] ?? [MENU_SCRIPT];
    expect(running, `${page.where} runs ${running.length} inline scripts`).toEqual(wanted.map(composeHashSource));
  }
}

/** Checks every page loads the counter, and every script it loads from elsewhere is the counter. */
function expectEveryOffSiteScriptIsTheCounter(pages: ReaderPage[]): void {
  for (const page of pages) {
    const offSite = [...page.html.matchAll(/<script[^>]*\ssrc="([^"]*)"/g)].map((m) => m[1]!).filter((src) => src.startsWith("http"));
    expect(offSite, `precondition: the scan finds the counter on ${page.where}`).toContain(TRAFFIC_COUNTER_SCRIPT);
    for (const src of offSite) expect(src, `${page.where}: ${src}`).toBe(TRAFFIC_COUNTER_SCRIPT);
  }
}

if (noBuild) warnBuildNotTested("the built pages' content policy", noBuild);

describe.skipIf(noBuild !== null)("every page states what may run on it", () => {
  // Read only where there is a build: a skipped describe's body still runs, and the read throws without one.
  const pages = noBuild === null ? readBuiltPages() : [];

  beforeAll(() => {
    expectAtLeastTheFewestPages(pages, "nothing is built — run npm run build");
  });

  it("carries the policy, and the same one everywhere", () => {
    expectTheSamePolicyEverywhere(pages);
  });

  it("names the counter's two hosts and nothing else off this site", () => {
    expectOnlyTheCounterOffSite(pages);
  });

  it("hashes every inline script a page actually runs", () => {
    expectEveryRunningInlineScriptHashed(pages);
  });

  it("names exactly three hashes, and each page runs exactly the scripts it needs", () => {
    expectExactlyTheScriptsEachPageNeeds(pages);
  });

  it("and every script it loads from elsewhere is the counter", () => {
    expectEveryOffSiteScriptIsTheCounter(pages);
  });
});
