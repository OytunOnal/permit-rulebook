import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { PHONE, walkSite } from "../scripts/browser/browser.mjs";
import dataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";
import { escapeAttribute } from "../src/lib/escape-html.js";
import * as counter from "../src/lib/traffic-counter.js";
import { skipReason, warnNotWalked } from "./browser-walk.js";
import { drawInterviewFrameAlone } from "./frame-alone.js";
import { MOVES_EARLY_AND_ON_A_TAP, tapAndWaitUntilAtRest, waitUntilItsEarlyMoveIsReported } from "./layout-shifts.js";
import { runInThrowawayFolder } from "./throwaway-folder.js";

/**
 * The browser walk (`walkSite`, from `scripts/browser/browser.mjs`), over
 * fixture pages served from a throwaway folder per case: what a walker sees of the
 * width it was promised, of the pages' errors, of the requests it answers or
 * refuses, and of the shifts of the page it ends on.
 */

const skipped = skipReason();
if (skipped) warnNotWalked("THE BROWSER WALK", skipped);

/** A phone's viewport, as every fixture page but one declares it. */
const VIEWPORT_META = '<meta name="viewport" content="width=device-width, initial-scale=1">';

/** What a page that throws throws, so the walk's errors can be looked for it. */
const THROWN = "thrown by the first page";

/** What a walker that gives up throws, so the walk's failure can be looked for it. */
const WALKER_GAVE_UP = "the walker gave up";

/** How many errors the walk keeps (ruling 6 on #275). */
const ERRORS_KEPT = 100;
/** How many a page logs: past the cap by half. */
const ERRORS_LOGGED = 150;

/** Whether Cloudflare's script ran on the page: it sets `__cfBeacon` from its tag; an empty script sets nothing. */
const COUNTER_RAN = 'typeof window.__cfBeacon === "object"';

/** In the page: the statuses its requests to `address` were answered with, as its own resource timing reads them,
 * as JSON. */
function readAnswerStatusesInPage(address: string): string {
  return JSON.stringify((performance.getEntriesByType("resource") as PerformanceResourceTiming[])
    .filter((e) => e.name === address).map((e) => e.responseStatus));
}
/** The statuses the page's reports to the counter were answered with, read in the page. */
const REPORT_ANSWERS = `(${readAnswerStatusesInPage})(${JSON.stringify(counter.TRAFFIC_COUNTER_REPORTS)})`;

/** How many requests a page aborts on each path to its own origin and the counter: the race between a page dropping a request and the walk answering it showed in 114 of 300. */
const ABORTED = 300;
/** How many it aborts at once to another origin, after the ones sent one at a time: few enough that every refusal, each an error, is kept under the walk's 100. */
const ABORTED_OUTSIDE = 30;
/** The longest delay before an abort the one-at-a-time requests reach: far past a refusal's few milliseconds, few enough doublings (13) to keep their errors under the walk's 100. */
const ABORT_DELAY_CEILING_MS = 4096;

/** What the fixture pages' scripts note on `window`, for a walk to wait on. */
type Noted = { __aborted: boolean; __opened: Window | null; __fetched: boolean };

/** In the page: sends `count` requests to its own origin and as many reports to `reports`, aborts each soon after
 * it is sent, and notes in `window.__aborted` once all have settled. */
function abortOwnRequestsInPage(count: number, reports: string): void {
  const sent: Promise<unknown>[] = [];
  const abortSoon = (address: string, init: RequestInit) => {
    const controller = new AbortController();
    sent.push(fetch(address, { ...init, signal: controller.signal }).catch(() => {}));
    setTimeout(() => controller.abort(), 0);
  };
  for (let i = 0; i < count; i++) {
    abortSoon("/quiet.html?n=" + i, {});
    abortSoon(reports + "?n=" + i, { method: "POST", body: "{}" });
  }
  void Promise.all(sent).then(() => { (window as unknown as Noted).__aborted = true; });
}

/**
 * In the page: sends requests to the address its query names as `outside`,
 * one at a time, each aborted twice as late as the last from 1 ms up to
 * `ceilingMs`, until the page sees the walk's answer before an abort; then
 * `burst` more at once, each aborted at once; and notes in `window.__aborted`
 * once they have settled. A request settles on "walk answered" when the page
 * saw the walk's answer (its refusal reaches the page as a TypeError) before
 * its abort, else on "abort first"; an "abort first" request may still have
 * reached the walk.
 */
async function abortOutsideRequestsInPage(ceilingMs: number, burst: number): Promise<void> {
  const outside = new URLSearchParams(location.search).get("outside")!;
  let sentCount = 0;
  const sendAndAbortAfter = (ms: number) => {
    const controller = new AbortController();
    const settled = fetch(outside + "?n=" + sentCount++, { mode: "no-cors", signal: controller.signal });
    setTimeout(() => controller.abort(), ms);
    return settled.then(() => "walk answered", (e: Error) => (e.name === "AbortError" ? "abort first" : "walk answered"));
  };
  let ms = 1;
  while (ms <= ceilingMs && (await sendAndAbortAfter(ms)) === "abort first") ms *= 2;
  await Promise.all(Array.from({ length: burst }, () => sendAndAbortAfter(0)));
  (window as unknown as Noted).__aborted = true;
}

/** In the page: on a tap of `#open`, opens the address its query names as `open` in a new tab, noted in
 * `window.__opened`. */
function openTheGivenAddressOnATapInPage(): void {
  document.getElementById("open")!.addEventListener("click", () => {
    (window as unknown as Noted).__opened = window.open(new URLSearchParams(location.search).get("open")!);
  });
}

/** In the frame's page: on a tap of `#open`, opens `/quiet.html` in a new tab, noted on the page around the frame. */
function openAPageFromTheFrameOnATapInPage(): void {
  document.getElementById("open")!.addEventListener("click", () => { (top as unknown as Noted).__opened = open("/quiet.html"); });
}

/** In the page: fetches the address its query names as `fetch`, and notes in `window.__fetched` once it settles. */
function fetchTheGivenAddressInPage(): void {
  void fetch(new URLSearchParams(location.search).get("fetch")!, { mode: "no-cors" })
    .catch(() => {})
    .finally(() => { (window as unknown as Noted).__fetched = true; });
}

/** The fixture pages, by file name, and the icon Chrome asks every site for, so its absence is no error. */
const PAGES = {
  "favicon.ico": "",
  "no-viewport-meta.html": "<!doctype html><html><head></head><body><p>no viewport meta</p></body></html>",
  "throws.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><script>throw new Error(${JSON.stringify(THROWN)});</script></body></html>`,
  "quiet.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><p>nothing happens here</p></body></html>`,
  "moves.html": MOVES_EARLY_AND_ON_A_TAP,
  "logs-many.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><script>
for (let i = 0; i < ${ERRORS_LOGGED}; i++) console.error("logged error " + i);
window.__logged = true;
</script></body></html>`,
  "counted.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><p>counted</p>${
    drawInterviewFrameAlone(dataset as unknown as Dataset).closing}</body></html>`,
  "aborts.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><p>aborts its requests</p><script>
(${abortOwnRequestsInPage})(${ABORTED}, ${JSON.stringify(counter.TRAFFIC_COUNTER_REPORTS)});
</script></body></html>`,
  // An abort can come before its request leaves the page, so the walk never
  // sees it: the requests sent one at a time, each aborted twice as late as the
  // last, end once the page sees the walk's answer before its abort, so at
  // least one reached the walk on every run (#455); past the ceiling they stop,
  // and the case fails on its own precondition. The burst after them, aborted
  // at once, lands most of its aborts while the walk holds the request paused,
  // where a second refusal would come from.
  "aborts-outside.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><p>aborts its requests to another origin</p><script>
(${abortOutsideRequestsInPage})(${ABORT_DELAY_CEILING_MS}, ${ABORTED_OUTSIDE});
</script></body></html>`,
  "opens-outside.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><button id="open">open</button><script>
(${openTheGivenAddressOnATapInPage})();
</script></body></html>`,
  // A tap on the frame lands in the frame's document, so the page around it never reports a first input.
  "opens-from-a-frame.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><iframe id="frame" style="width:300px;height:200px;border:0" srcdoc="${
    escapeAttribute(`<button id=open style='position:fixed;inset:0;width:100%;height:100%'>open</button><script>(${openAPageFromTheFrameOnATapInPage})();</script>`)
  }"></iframe></body></html>`,
  "fetches-outside.html": `<!doctype html><html><head>${VIEWPORT_META}</head><body><p>fetches the address it is given</p><script>
(${fetchTheGivenAddressInPage})();
</script></body></html>`,
};

/**
 * An address on another origin than the served folder's `127.0.0.1:<port>`:
 * the same server named `localhost`, so a walk that does not refuse it
 * reaches it without the network.
 */
const moveToAnotherOrigin = (inSite: string): string => {
  const address = new URL(inSite);
  address.hostname = "localhost";
  return address.href;
};

/** In the page: whether the tab it opened, `window.__opened`, has left its blank page: its page is readable from
 * here until another origin's, or the error page of a refused load, stands in it. */
function hasTheOpenedTabLeftItsBlankPageInPage(): boolean {
  try {
    void (window as unknown as { __opened: Window }).__opened.location.href;
    return false;
  } catch {
    return true;
  }
}

/** A walker that opens the page logging many errors and returns once it has logged them all. */
const openTheManyErrors: Parameters<typeof walkSite>[1] = async ({ page, url }) => {
  await page.goto(url("/logs-many.html"));
  await page.waitUntil("window.__logged === true", "the page never finished logging");
};

/** `body` run on a throwaway folder holding the fixture pages, removed after. */
const runInAFolderOfThePages = (body: (folder: string) => Promise<void>): Promise<void> =>
  runInThrowawayFolder(async (folder) => {
    for (const [name, html] of Object.entries(PAGES)) writeFileSync(join(folder, name), html);
    await body(folder);
  });

/** The message a walk failed with, or "" when it did not fail. */
const readFailure = (walked: Promise<unknown>): Promise<string> => walked.then(() => "", (e: Error) => e.message);

/** A walker that opens one fixture page and returns once it has drawn. */
const openOnePage = (path: string): Parameters<typeof walkSite>[1] => async ({ page, url }) => { await page.goto(url(path)); };

describe.skipIf(skipped !== null)("the browser walk's width check", () => {
  it("a phone walk over a page with no viewport meta fails, naming the screen's width and the page's", () => runInAFolderOfThePages(async (folder) => {
    const failure = await readFailure(walkSite({ site: { folder }, screen: PHONE }, openOnePage("/no-viewport-meta.html")));
    expect(failure).toContain("390");
    expect(failure).toContain("980");
  }), 60000);

  it("a phone walk that moves from a page with the viewport meta to one without fails, naming both widths", () => runInAFolderOfThePages(async (folder) => {
    const failure = await readFailure(walkSite({ site: { folder }, screen: PHONE }, async ({ page, url }) => {
      await page.goto(url("/quiet.html"));
      await page.goto(url("/no-viewport-meta.html"));
    }));
    expect(failure).toContain("390");
    expect(failure).toContain("980");
  }), 60000);
});

describe.skipIf(skipped !== null)("the browser walk's errors", () => {
  it("a page that throws fails the walk with the error listed, and with errors expected the walk returns it", () => runInAFolderOfThePages(async (folder) => {
    const failure = await readFailure(walkSite({ site: { folder }, screen: PHONE }, openOnePage("/throws.html")));
    expect(failure).toContain(THROWN);
    const { errors } = await walkSite({ site: { folder }, screen: PHONE, errorsExpected: true }, openOnePage("/throws.html"));
    expect(errors.map((e) => e.message).join("\n")).toContain(THROWN);
  }), 60000);

  it("a walker that throws fails the walk with the pages' errors listed under its own failure, each with its address", () => runInAFolderOfThePages(async (folder) => {
    const failure = await readFailure(walkSite({ site: { folder }, screen: PHONE }, async ({ page, url }) => {
      await page.goto(url("/throws.html"));
      throw new Error(WALKER_GAVE_UP);
    }));
    expect(failure).toContain(WALKER_GAVE_UP);
    expect(failure).toContain(`/throws.html: exception: Error: ${THROWN}`);
  }), 60000);

  it("the walk keeps the first errors up to its cap and says how many more there were", () => runInAFolderOfThePages(async (folder) => {
    const leftOut = ERRORS_LOGGED - ERRORS_KEPT;
    const failure = await readFailure(walkSite({ site: { folder }, screen: PHONE }, openTheManyErrors));
    expect(failure.split("\n").filter((line) => line.includes("logged error")).length).toBe(ERRORS_KEPT);
    expect(failure).toContain(`${leftOut} more`);
    const walked = await walkSite({ site: { folder }, screen: PHONE, errorsExpected: true }, openTheManyErrors);
    expect(walked.errors.map((e) => e.message)).toEqual(
      Array.from({ length: ERRORS_KEPT }, (_, i) => `console.error: logged error ${i}`));
    expect(walked.errorsLeftOut).toBe(leftOut);
  }), 60000);

  it("a walk that throws on its first page and navigates to a quiet second fails, naming the first page's address and the error", () => runInAFolderOfThePages(async (folder) => {
    let first = "";
    const failure = await readFailure(walkSite({ site: { folder }, screen: PHONE }, async ({ page, url }) => {
      first = url("/throws.html");
      await page.goto(first);
      await page.goto(url("/quiet.html"));
    }));
    expect(failure).toContain(`${first}: exception: Error: ${THROWN}`);
  }), 60000);
});

describe.skipIf(skipped !== null)("the browser walk's traffic counter", () => {
  it("a page loading the counter, walked with no option, runs an empty script in its place and returns with no error", () => runInAFolderOfThePages(async (folder) => {
    const { returned, errors } = await walkSite({ site: { folder }, screen: PHONE }, async ({ page, url }) => {
      await page.goto(url("/counted.html"));
      await page.waitUntilAtRest();
      return page.evaluate(COUNTER_RAN);
    });
    expect(returned, "Cloudflare's script ran on a walk that asked for none").toBe(false);
    expect(errors).toEqual([]);
  }));

  it("a page loading the counter, walked with Cloudflare's copy and its requests kept, shows the copy's report POST for this site, answered inside the browser", () => runInAFolderOfThePages(async (folder) => {
    const walk = { site: { folder }, screen: PHONE, network: true, trafficCounter: "cloudflare's copy" } as const;
    const { returned } = await walkSite(walk, async ({ page, url }) => {
      await page.goto(url("/counted.html"));
      await page.waitUntilAtRest();
      const answers = JSON.parse(await page.evaluate(REPORT_ANSWERS)) as number[];
      return { ran: await page.evaluate(COUNTER_RAN), answers, sent: page.readRequests() };
    });
    expect(returned.ran, "the copy of Cloudflare's script did not run").toBe(true);
    const reports = returned.sent.filter((r) => r.url === counter.TRAFFIC_COUNTER_REPORTS && r.method === "POST");
    expect(reports.length, "the copy sent no report").toBeGreaterThan(0);
    const report = JSON.parse(reports[0]!.postData) as { siteToken?: unknown };
    expect(report.siteToken, "the report does not count this site").toBe(counter.TRAFFIC_COUNTER_TOKEN);
    expect(returned.answers, "the report was not answered inside the browser").toContain(204);
  }));
});

/** The addresses of `errors`, each with how many errors it holds. */
const countErrorsByAddress = (errors: { address: string }[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const { address } of errors) counts.set(address, (counts.get(address) ?? 0) + 1);
  return counts;
};

describe.skipIf(skipped !== null)("the browser walk's outside requests", () => {
  it("a page fetching an address on another origin fails its walk: one of its errors, under that address", () => runInAFolderOfThePages(async (folder) => {
    let outside = "";
    const walked = await walkSite({ site: { folder }, screen: PHONE, errorsExpected: true }, async ({ page, url }) => {
      const inSite = url("/quiet.html");
      outside = moveToAnotherOrigin(inSite);
      expect(new URL(outside).origin, "the outside address is on the site's own origin").not.toBe(new URL(inSite).origin);
      await page.goto(`${url("/fetches-outside.html")}?fetch=${encodeURIComponent(outside)}`);
      await page.waitUntil("window.__fetched === true", "the page's fetch never settled");
    });
    expect(countErrorsByAddress(walked.errors).get(outside), JSON.stringify(walked.errors)).toBe(1);
  }));

  it("a page opening an address on another origin in a new tab fails its walk: one of its errors, under that address", () => runInAFolderOfThePages(async (folder) => {
    let outside = "";
    const walked = await walkSite({ site: { folder }, screen: PHONE, errorsExpected: true }, async ({ page, url }) => {
      outside = moveToAnotherOrigin(url("/quiet.html"));
      await page.goto(`${url("/opens-outside.html")}?open=${encodeURIComponent(outside)}`);
      await page.tapOn("#open");
      // The new tab's page is readable from here until another origin's, or
      // the error page of a refused load, stands in it.
      await page.waitUntil(`(${hasTheOpenedTabLeftItsBlankPageInPage})()`, "the new tab never left its blank page");
    });
    expect(countErrorsByAddress(walked.errors).get(outside), JSON.stringify(walked.errors)).toBe(1);
  }));
});

describe.skipIf(skipped !== null)("the browser walk's gestures", () => {
  it("a tap that opens a tab returns though the page never reports its first input", () => runInAFolderOfThePages(async (folder) => {
    const { returned } = await walkSite({ site: { folder }, screen: PHONE }, async ({ page, url }) => {
      await page.goto(url("/opens-from-a-frame.html"));
      await page.waitUntil('document.getElementById("frame").contentDocument?.getElementById("open") != null',
        "the frame's button never drew");
      // The page reports no first input and keeps its document, so only the tab the tap opens can end the tap's wait.
      await page.tapOn("#frame");
      await page.waitUntil('window.__opened?.location.pathname === "/quiet.html"', "the new tab never opened its page");
      return page.evaluate('performance.getEntriesByType("first-input").length');
    });
    expect(returned, "the page reported a first input: the tap did not land in the frame").toBe(0);
  }));
});

describe.skipIf(skipped !== null)("the browser walk's requests a page drops", () => {
  it("a page aborting its requests to its own origin and to the counter before the walk answers them returns no error", () => runInAFolderOfThePages(async (folder) => {
    const { errors } = await walkSite({ site: { folder }, screen: PHONE, errorsExpected: true }, async ({ page, url }) => {
      await page.goto(url("/aborts.html"));
      await page.waitUntil("window.__aborted === true", "the page's aborted requests never settled");
    });
    expect(errors, JSON.stringify(errors.slice(0, 3))).toEqual([]);
  }));

  it("a page aborting its requests to another origin has each refused at most once, under its address", () => runInAFolderOfThePages(async (folder) => {
    const walked = await walkSite({ site: { folder }, screen: PHONE, errorsExpected: true }, async ({ page, url }) => {
      const outside = moveToAnotherOrigin(url("/quiet.html"));
      await page.goto(`${url("/aborts-outside.html")}?outside=${encodeURIComponent(outside)}`);
      await page.waitUntil("window.__aborted === true", "the page's aborted requests never settled");
      return outside;
    });
    expect(walked.errorsLeftOut, "the walk left errors out, which may hide a second line under an address").toBe(0);
    const counts = countErrorsByAddress(walked.errors.filter((e) => e.address.startsWith(walked.returned)));
    expect(counts.size, "no outside request reached the walk to be refused").toBeGreaterThan(0);
    expect([...counts.values()].filter((count) => count > 1), JSON.stringify(walked.errors)).toEqual([]);
  }));
});

describe.skipIf(skipped !== null)("the browser walk's shifts", () => {
  it("a page that shifts without input returns that shift, labelled with its address, and a shift after a real tap is not counted", () => runInAFolderOfThePages(async (folder) => {
    let address = "";
    const { shifts } = await walkSite({ site: { folder }, screen: PHONE }, async ({ page, url }) => {
      address = url("/moves.html");
      await page.goto(address);
      await waitUntilItsEarlyMoveIsReported(page);
      await tapAndWaitUntilAtRest(page, () => page.tapOn("#below"));
    });
    expect(shifts.address).toBe(address);
    expect(shifts.reported.length, `the tap moved nothing: ${JSON.stringify(shifts.reported)}`).toBe(2);
    expect(shifts.counted.map((s) => s.value), "the shifts counted are not the page's own first move")
      .toEqual([shifts.reported[0]!.value]);
  }), 60000);
});
