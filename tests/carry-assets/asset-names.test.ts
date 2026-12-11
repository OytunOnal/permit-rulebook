import { describe, expect, it } from "vitest";
import { carryAssets, type LiveAnswerFor } from "../../scripts/carry-assets/carry.mjs";
import { hashSha256Hex } from "../../scripts/sha256-digest.mjs";
import { openBuildDirectoryInMemory } from "./build-directory-in-memory.js";
import { readFixedClock } from "./carry-runs.js";
import { drawLivePage, drawLivePageOfSize } from "./live-page.js";

/**
 * Which references in a live page are this deploy's assets, read off the
 * carry's record: what it calls already built and needed, and what it left
 * unserved or refused. What the running step fetches, prints and annotates
 * for each answer is the `carry-*.test.ts` files'.
 */

/** An https origin, so a plaintext reference on its own host is a foreign scheme. */
const ORIGIN = "https://example.test/";

/**
 * A live site that answers `html` for the page at `ORIGIN` and nothing else,
 * handing the body over whatever the ceiling: these cases are about reading a
 * page, and the ceiling on one is `carry-never-fails-and-names-the-outcome.test.ts`'s.
 */
const servePage = (html: string): LiveAnswerFor => async (url) => (url === ORIGIN
  ? { ok: true, status: 200, contentType: "text/html; charset=utf-8", readBody: async () => ({ ok: true, bytes: Buffer.from(html, "utf8") }) }
  : { ok: false, why: "nothing answers here" });

/** The carry over `html`, into a build that already holds `have`. */
const carryOverPage = (html: string, have: string[] = []) => carryAssets({
  origin: ORIGIN,
  buildDirectory: openBuildDirectoryInMemory(Object.fromEntries(have.map((name) => [name, Buffer.alloc(0)]))),
  liveAnswerFor: servePage(html),
  now: readFixedClock,
  digestOf: hashSha256Hex,
});

describe("which references in a live page are this deploy's assets", () => {
  it("keeps only the names under our own origin, and hands back every reference it refused", async () => {
    // The parsing rule itself, where the three foreign shapes can be read one
    // beside the other. What the running step does with them is the case on
    // another host, another scheme or no host, in
    // `carry-fetches-from-our-origin-only.test.ts`.
    const refs = [
      "https://evil.example/_astro/absolute.js",
      // A protocol-relative reference inherits the page's scheme, so only the
      // host makes this one foreign — and the host is enough.
      "//evil.example/_astro/relative.js",
      // Same host, plaintext: the scheme is part of the origin, and an https
      // site whose page names an http asset is a page to distrust.
      "http://example.test/_astro/plaintext.js",
      "/_astro/index.HHHHHHHH.css",
    ];
    // The one name kept is already built, so the run ends on the page and
    // what it declined is the page's references and nothing after them.
    const record = await carryOverPage(drawLivePage(refs).toString("utf8"), ["index.HHHHHHHH.css"]);
    expect(record.alreadyBuilt).toEqual(["index.HHHHHHHH.css"]);
    expect(record.needed).toEqual([]);
    // Refused by name: every reference that did not become a name is handed
    // back, so the step can print it and nothing is dropped in silence. All
    // three name a host that is not ours, which is the bucket that predicts no
    // request to our origin and therefore no annotation — where they resolve
    // is what decides that, so a case about the three foreign shapes is also
    // the case that says `unserved` stays empty for them.
    //
    // They come back whole: the bound on a printed reference is
    // `shortenForLog`'s, applied where the line is worded. Where it is
    // MEASURED is on the running step, in
    // `carry-never-fails-and-names-the-outcome.test.ts`, against a
    // 430-character reference that takes the same refusal branch as these.
    expect(record.declined.map(({ ref }: { ref: string }) => ref)).toEqual(refs.slice(0, 3));
    expect(record.problems).toEqual([]);
    expect(record.unserved).toEqual([]);
  });
});

describe("which references in a live page are this deploy's assets", () => {
  it("hands back each declined reference with its reason code and the whole values its line names", async () => {
    // The words for each code are the log's; what comes back here is the
    // decision alone, unbounded, so the bound is applied where it is printed.
    const longName = `${"a".repeat(129)}.css`;
    const foreign = `https://evil.example/_astro/${"b".repeat(40)}.js`;
    const record = await carryOverPage(
      drawLivePage(["http://[/_astro/x.css", foreign, `/_astro/${longName}`, "/_astro/a%20b.css", "/_astro/../real.css"]).toString("utf8"),
    );
    const unserved = [
      { reason: "name-too-long", ref: `/_astro/${longName}`, name: longName },
      { reason: "not-plain-name", ref: "/_astro/a%20b.css" },
      { reason: "off-path", ref: "/_astro/../real.css", path: "/real.css", target: "/_astro/real.css" },
    ];
    expect(record.declined).toEqual([
      { reason: "not-a-url", ref: "http://[/_astro/x.css" },
      { reason: "foreign-origin", ref: foreign, origin: "https://evil.example" },
      ...unserved,
    ]);
    expect(record.unserved).toEqual(unserved);
  });
});

describe("which references in a live page are this deploy's assets", () => {
  it("reads a quoted `/_astro/` path wherever the page holds it, not only in an attribute", async () => {
    // The boundary as the code draws it. The pattern is a quoted string with
    // no whitespace in it and `/_astro/` inside; it knows nothing about
    // attributes, so a name a page holds in a comment or in an inline script
    // is read exactly as a `href` is, while an unquoted one is not read at
    // all. What each direction of that error costs the carry is
    // `readAssetNames`'s "What shapes this reads, and what it does not".
    const record = await carryOverPage(
      "<!DOCTYPE html><html><head>"
      + "<!-- <link rel=\"stylesheet\" href=\"/_astro/ghost.css\"> -->"
      + "<script>const u = \"/_astro/inscript.js\";</script>"
      + "<link rel=\"stylesheet\" href=\"/_astro/real.css\">"
      + "</head><body>an unquoted /_astro/bare.css</body></html>",
      ["ghost.css", "inscript.js", "real.css"],
    );
    expect(record.alreadyBuilt, "the reader saw an attribute and not the page").toEqual(["ghost.css", "inscript.js", "real.css"]);
    // The unquoted one would be needed, as this build does not have it.
    expect(record.needed).toEqual([]);
    // Nothing is said about any of them: the two the page did not mean to
    // serve are indistinguishable here from the one it did.
    expect(record.unserved).toEqual([]);
    expect(record.declined).toEqual([]);
    expect(record.problems).toEqual([]);
  });
});

describe("which references in a live page are this deploy's assets", () => {
  it("reads a page at its ceiling in time that grows with the page, not with its square", async () => {
    // Reading the names out of a page runs after the body is in hand, and the
    // run's budget sizes only request timeouts, so nothing can interrupt it:
    // it has to be linear in the page. Why is written in `readAssetNames`;
    // this asserts the SHAPE, which is the part only a running clock shows.
    //
    // A clock is the instrument because there is no other one here: the cost is
    // CPU inside the run, and nothing it returns differs when it is slow. So
    // the margin carries the honesty instead. Four times the page is about four
    // times the work when the cost is linear and sixteen times when it is
    // quadratic, and the bound sits between them, at eight. Each page is
    // carried three times and the fastest run is the measurement — a loaded
    // runner can only add time to a run, never take it away — and the
    // hundred-millisecond floor keeps timer noise from deciding a case about a
    // shape. On these two exact pages a quadratic reading takes about 96 ms and
    // 1,684 ms and a linear one 4 ms and 17 ms, so a quadratic reading fails
    // this bound, at 1,684 ms against 768 ms.
    const quarter = drawLivePageOfSize(128 * 1024);
    const whole = drawLivePageOfSize(512 * 1024);
    const measureFastest = async (html: string): Promise<{ ms: number; names: number }> => {
      let ms = Number.POSITIVE_INFINITY;
      let names = 0;
      for (let run = 0; run < 3; run += 1) {
        const began = Date.now();
        names = (await carryOverPage(html)).needed.length;
        ms = Math.min(ms, Date.now() - began);
      }
      return { ms, names };
    };
    const small = (await measureFastest(quarter)).ms;
    const large = await measureFastest(whole);
    // The cost is per distinct name kept, so this is only measuring a shape if
    // the page holds thousands of them.
    expect(large.names, `a ${whole.length}-byte page held ${large.names} names`).toBeGreaterThan(9_000);
    expect(large.ms, `${whole.length} bytes took ${large.ms} ms; ${quarter.length} bytes took ${small} ms`)
      .toBeLessThan(Math.max(small * 8, 100));
  });
});
