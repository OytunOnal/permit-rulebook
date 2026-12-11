// @level application
import { readAssetNames } from "../generation/asset-names.mjs";
import { MAX_ASSETS, MAX_PAGE_BYTES } from "./ceilings.mjs";

/**
 * Every reason this phase leaves something behind with, declared once: it
 * judges with them and `scripts/cli-carry-assets.mjs` words them, reaching
 * them through the carry's entry. A problem is `{ reason, ...the values its
 * words need }`, the values named beside each.
 */
export const LIVE_PAGE_REASONS = Object.freeze({
  /** `{ pageUrl, why }`, the page asked for and why there was no answer. */
  pageUnanswered: "page-unanswered",
  /** `{ pageUrl, status }`, the page asked for and the status it answered. */
  pageNotOk: "page-not-ok",
  /** `{ pageUrl, why }`, the page asked for and why its body could not be read. */
  pageBodyUnread: "page-body-unread",
  /** `{ count }`, how many declined references were past the ceiling. */
  referencesPastCeiling: "references-past-ceiling",
});

/**
 * The phase that reads the live page at `pageUrl`: the names it references
 * that are this deploy's assets, which of them this build already has and
 * which it needs, every reference it declined, and whether it got as far as
 * looking. Its `problems` are `LIVE_PAGE_REASONS`' problems.
 *
 * The reasons differ reference by reference, so the declined ones stay lines
 * rather than a folded list — but there is the same bottom to how many a page
 * can print as to how many it can fetch. A reference that resolves off this
 * deploy is reported the same way: it is a reference this step declined, and
 * the line says why, which is what the reader is going to run into. It is
 * also kept apart in `unserved` for the verdict: it resolves under OUR OWN
 * origin to something this deploy does not publish, so it is a request the
 * reader's browser makes to our host and a 404 it gets back. The rest name
 * another host, which answers for itself, or resolve nowhere at all, which is
 * a request no browser makes either.
 */
export async function readLivePageAssetNames(pageUrl, run) {
  const unread = { names: [], from: pageUrl, declined: [], unserved: [], alreadyBuilt: [], needed: [], looked: false };
  const page = await run.answerWithinBudget(pageUrl, MAX_PAGE_BYTES);
  if (!page.ok) return { ...unread, problems: [{ reason: LIVE_PAGE_REASONS.pageUnanswered, pageUrl, why: page.why }] };
  if (page.status !== 200) return { ...unread, problems: [{ reason: LIVE_PAGE_REASONS.pageNotOk, pageUrl, status: page.status }] };
  const html = await page.readBody();
  if (!html.ok) return { ...unread, problems: [{ reason: LIVE_PAGE_REASONS.pageBodyUnread, pageUrl, why: html.why }] };

  const references = readAssetNames(html.bytes.toString("utf8"), pageUrl);
  // The declined references the log names, each with its reason; their lines
  // come before every problem, so the beyond-the-ceiling line opens `problems`.
  const allDeclined = [...references.refused, ...references.unserved];
  const declined = allDeclined.slice(0, MAX_ASSETS);
  const problems = [];
  if (allDeclined.length > MAX_ASSETS)
    problems.push({ reason: LIVE_PAGE_REASONS.referencesPastCeiling, count: allDeclined.length - MAX_ASSETS });

  const alreadyBuilt = [];
  const needed = [];
  for (const name of references.names) {
    // Already in this build: no request, so no cost, so no ceiling.
    if (run.buildDirectory.isBuilt(name)) alreadyBuilt.push(name);
    else needed.push(name);
  }
  // `looked`: this run now knows what a reader holding the live page will ask
  // for, so what it says at the end is about those names rather than about not
  // having looked.
  const unserved = [...references.unserved];
  return { names: references.names, from: pageUrl, declined, problems, unserved, alreadyBuilt, needed, looked: true };
}
