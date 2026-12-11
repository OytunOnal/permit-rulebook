import { describe, expect, it } from "vitest";
import { FOR_KIND, sayAsksFor, sayWhoRoutesAreForLine } from "../src/lib/copy/route-page.js";
import { criterionPhrase, evaluate, notices, type Dataset, type Profile } from "permit-rulebook-data";
import { escapeHtml } from "../src/lib/escape-html.js";
import { decideArrival, sortArrivalRouteFirst } from "../src/lib/arrival.js";
import { makeRoutePage } from "../src/lib/route-page/make-route-page.js";
import { listRouteAddresses, type RouteAddress } from "../src/lib/slug.js";
import { formatDatasetDay, formatIsoDay } from "../src/lib/copy/frame.js";
import { makeInterviewPage } from "../src/lib/make-interview-page.js";
import { findNoPermitNeededNotice } from "./no-permit-needed-notice.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";
import { arrivalReads } from "../src/lib/data-package.js";

/** The German Blue Card's page address in the given dataset; throws when the dataset no longer carries it. */
function findBlueCardAddress(data: Dataset): RouteAddress {
  const address = listRouteAddresses(data).find((a) => a.route.id === "de-blue-card-general");
  if (!address) throw new Error("the dataset no longer carries the German Blue Card's page");
  return address;
}

/** Checks the German Blue Card page says who it is for before its first rule, and its first rule card is the authority's notice. */
function expectWhoForSaidBeforeTheFirstRule(): void {
  const page = makeRoutePage(SHIPPED_DATASET, findBlueCardAddress(SHIPPED_DATASET), PINNED_WATCH_STATE);
  const notice = findNoPermitNeededNotice(SHIPPED_DATASET);
  // The notice is a dataset value like any other: quote, source, read date.
  expect(notice.kind).toBe("no-permit-needed");
  expect(page.html.indexOf(sayWhoRoutesAreForLine("Germany")))
    .toBeLessThan(page.html.indexOf('<article class="rule">'));
  // And its own sentence, with its quote, is the first rule card — not a
  // footnote at the bottom of seven rules she does not need.
  const firstCard = page.html.slice(
    page.html.indexOf('<article class="rule">'),
    page.html.indexOf("</article>"),
  );
  expect(firstCard).toContain(FOR_KIND);
  expect(firstCard).toContain(notice.body);
  expect(firstCard).toContain(notice.source.quote);
  expect(firstCard).toContain(notice.source.retrieved_at);
}

describe("the Irish reader on a German page", () => {
  it("the page says who it is for before the first rule, in the authority's words", expectWhoForSaidBeforeTheFirstRule);

  it("the call to action leads to the notice, not to a rejection", () => {
    const page = makeRoutePage(SHIPPED_DATASET, findBlueCardAddress(SHIPPED_DATASET), PINNED_WATCH_STATE);
    expect(page.html).toContain('href="/?route=de-blue-card-general"');

    // What the interview does with that link for an Irish reader: the
    // destination goes on the record, and the passport answers with a notice
    // that REPLACES the results rather than a screen of closed routes.
    const { record } = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=de-blue-card-general", record: { answers: {}, order: [] } });
    expect(record.answers["destination"]).toBe("de");
    const answers: Profile = { ...record.answers, citizenship: "IE" };

    const replacing = notices(SHIPPED_DATASET, answers).filter((n) => n.kind === "no-permit-needed");
    expect(replacing.length).toBe(1);
    const results = evaluate(SHIPPED_DATASET, answers).filter((r) => r.country === "DE");
    // Nothing open and nothing within reach — which is exactly the screen the
    // notice takes over, so she is told she needs no permit rather than shown
    // eight routes that are shut.
    expect(results.filter((r) => r.status !== "hold").length).toBe(0);
  });
});

/**
 * The card about the passport borrows the notice's words only with its quote:
 * a card with a quote of its own says its own line over it, and the page's
 * stamp counts that quote (#505, Q575, Q581).
 */
describe("a route page's card about the passport with a quote of its own", () => {
  it("prints its own quote under its own line, never the notice's words or quote, and the stamp counts it", () => {
    const OWN_QUOTE = "This permit is open to nationals of third countries.";
    const bent = structuredClone(SHIPPED_DATASET);
    // The day after every read the copy carries, so only this quote can put it
    // on the stamp, whatever day the watch reads the dataset next.
    const readDays = [...JSON.stringify(bent).matchAll(/"retrieved_at":"(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]!).sort();
    expect(readDays.length, "the copy carries no read day").toBeGreaterThan(0);
    const dayAfterNewest = new Date(`${readDays.at(-1)}T00:00:00Z`);
    dayAfterNewest.setUTCDate(dayAfterNewest.getUTCDate() + 1);
    const ownDay = dayAfterNewest.toISOString().slice(0, 10);
    const address = findBlueCardAddress(bent);
    const passport = address.route.criteria.find((c) => "field" in c && c.field === "citizenship" && c.op !== "not-in");
    const salary = address.route.criteria.find((c) => c.op === "gte");
    if (!passport || salary?.op !== "gte") throw new Error("the German Blue Card no longer carries a card about the passport and a salary");
    expect(passport.source, "the card already carries a quote of its own").toBeUndefined();
    passport.source = { source_url: salary.threshold.source_url, quote: OWN_QUOTE, retrieved_at: ownDay };
    const notice = findNoPermitNeededNotice(bent);
    const page = makeRoutePage(bent, address, PINNED_WATCH_STATE);
    const cards = [...page.html.matchAll(/<article class="rule">[\s\S]*?<\/article>/g)].map((m) => m[0]);
    const card = cards.find((c) => c.includes(FOR_KIND));
    expect(card, "no card about the passport on the page").toBeDefined();
    expect(card).toContain(OWN_QUOTE);
    expect(card).toContain(escapeHtml(sayAsksFor(criterionPhrase(bent, passport))));
    expect(card).not.toContain(escapeHtml(notice.body));
    expect(card).not.toContain(escapeHtml(notice.source.quote));
    expect(page.readDate).toBe(ownDay);
  });
});

describe("arriving from a route page's call to action", () => {
  it("puts the route's country on the record and that route first", () => {
    const arrival = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=nl-orientation-year", record: { answers: {}, order: [] } });
    expect(arrival.arrivalRouteId).toBe("nl-orientation-year");
    expect(arrival.line?.route?.id).toBe("nl-orientation-year");
    expect(arrival.line?.country).toBe("NL");
    expect(arrival.record.answers["destination"]).toBe("nl");

    const answers: Profile = { ...arrival.record.answers, citizenship: "TR" };
    const results = evaluate(SHIPPED_DATASET, answers).filter((r) => r.country === "NL");
    const ordered = sortArrivalRouteFirst(results, arrival.arrivalRouteId);
    expect(ordered[0].route.id).toBe("nl-orientation-year");
    // And nothing else moved: the rest keep the order the engine gave them.
    expect(ordered.slice(1).map((r) => r.route.id))
      .toEqual(results.filter((r) => r.route.id !== "nl-orientation-year").map((r) => r.route.id));
  });

  it("a link that names a country re-scopes an answer for another one", () => {
    // A reader standing on a country's page, pressing that page's own button,
    // is asking about that country.
    const dutch: Profile = { destination: "nl", citizenship: "TR", qualification: "degree" };
    const { record, line } = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=de-blue-card-general", record: { answers: dutch, order: Object.keys(dutch) } });
    expect(line?.movedFromAnotherCountry).toBe(true);
    expect(record.answers["destination"]).toBe("de");
    // Her own answers travel with her; only where she is asking has changed.
    expect(record.answers["citizenship"]).toBe("TR");
    expect(record.answers["qualification"]).toBe("degree");
  });

  it("a route id nothing answers to is ignored, not reported", () => {
    const untouched = { record: { answers: {}, order: [] }, arrivalRouteId: null, line: null };
    expect(decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=de-does-not-exist", record: { answers: {}, order: [] } })).toEqual(untouched);
    expect(decideArrival(arrivalReads, SHIPPED_DATASET, { search: "", record: { answers: {}, order: [] } })).toEqual(untouched);
    const rows = [{ route: { id: "a" } }, { route: { id: "b" } }];
    expect(sortArrivalRouteFirst(rows, null)).toEqual(rows);
  });
});

/** Dates are one format, and it is ISO. */
describe("one date format", () => {
  it("prints a day as ISO, in local time", () => {
    expect(formatIsoDay(new Date(2026, 8, 7))).toBe("2026-09-07");
    expect(formatIsoDay(new Date(2026, 0, 1))).toBe("2026-01-01");
    // Late on the last day of a month in a timezone ahead of UTC, a UTC-based
    // stamp would say tomorrow. The record's date is the reader's day.
    expect(formatIsoDay(new Date(2026, 11, 31, 23, 30))).toBe("2026-12-31");
    // Today too, pinned against a locale that is ISO by definition.
    expect(formatIsoDay(new Date())).toBe(new Date().toLocaleDateString("sv-SE"));
  });

  it("the page carries the element the results stamp is printed into", () => {
    const { body } = makeInterviewPage(SHIPPED_DATASET, PINNED_WATCH_STATE);
    expect(body).toContain('id="stamp-date"');
  });

  it("the dataset version prints as a date, and a schema version does not", () => {
    expect(formatDatasetDay("2026.09.07")).toBe("2026-09-07");
    expect(formatDatasetDay("0.5.0")).toBe("0.5.0");
    expect(formatDatasetDay("2026.9.7")).toBe("2026.9.7");
  });
});
