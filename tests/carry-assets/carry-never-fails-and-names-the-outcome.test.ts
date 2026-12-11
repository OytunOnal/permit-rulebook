import { describe, expect, it } from "vitest";
import { ATTESTED_REASONS, DECLINED, LIVE_PAGE_REASONS, carryAssets } from "../../scripts/carry-assets/carry.mjs";
import { openBuildDirectoryInMemory } from "./build-directory-in-memory.js";
import { readAnnotations, readFixedClock, runFlowInProcess, listLogLines } from "./carry-runs.js";
import {
  CSS, CSS_NAME, DIGESTS, JS, JS_NAME, makeDigestListAnswer, makeDigestListBytes, makeLiveDeployAnswers, makePageAnswer,
} from "./deploy-fixtures.js";
import { drawLivePageOfSize } from "./live-page.js";
import { readLiveAnswerInMemory, openLiveSiteInMemory } from "./live-site-in-memory.js";

/**
 * The carry's flow — the carrier that lets a cached page still find its
 * assets — against an in-memory live site and build directory, on a fixed
 * clock, with no socket or disk anywhere: that it never fails the deploy, and
 * that it says which of the three outcomes happened.
 *
 * Why the step exists is written once in `scripts/carry-assets/carry.mjs`'s
 * own header, and its ceilings in `live-deploy/ceilings.mjs` beside it. That
 * it never fails is the promise the deploy rests on. What it carries, and from
 * where, is the other `carry-*.test.ts` files'; what the live site over HTTP
 * does is the `live-site-over-http*.test.ts` files'.
 *
 * Every case runs the flow in this process (`runFlowInProcess`).
 */

const readLastLine = (out: string): string => listLogLines(out).at(-1) ?? "";
const measureLongestLine = (out: string): number => Math.max(...listLogLines(out).map((line) => line.length));

async function expectNoLineOfItsOwn(): Promise<void> {
  // In Actions a line beginning `::` is a workflow command, and this step
  // prints values it did not write. Only someone who can already set the
  // environment can reach this — the page's own strings cannot, because a
  // reference with whitespace in it never becomes a name — so it is the
  // printing that holds rather than the trust: whatever this step is
  // handed, it says on one line.
  const build = openBuildDirectoryInMemory();
  const run = await runFlowInProcess("http://host.invalid/\r\n::error::title=pwn::injected", build);
  expect(run.status, run.out).toBe(0);
  const commands = run.out.split("\n").filter((line) => line.startsWith("::"));
  // The step's own annotation is a workflow command and is allowed to be
  // one; a line the value wrote is not.
  expect(commands.every((line) => line.startsWith("::warning::")), run.out).toBe(true);
  expect(run.out, "the injected text was dropped instead of being shown on one line").toContain("injected");
}

async function expectLongReferenceBounded(): Promise<void> {
  // Every refusal prints a bounded head of the reference, so a page cannot
  // put as many 400-character lines in a deploy's log as it can name
  // references. A log nobody can read is the same as no log.
  const long = `https://evil.example/_astro/${"a".repeat(400)}.js`;
  const live = openLiveSiteInMemory({ "/": makePageAnswer([long]) });
  const build = openBuildDirectoryInMemory();
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    expect(live.asked, "a refused reference cost a request").toEqual(["/"]);
    expect(measureLongestLine(run.out), run.out).toBeLessThan(200);
    // Still refused for what it is, and its line still recognisable as the
    // reference it refused.
    expect(run.result?.declined, run.out).toEqual([expect.objectContaining({ reason: DECLINED.foreignOrigin })]);
    expect(run.out).toContain("evil.example");
  } finally { live.close(); }
}

async function expectLongContentTypeBounded(): Promise<void> {
  // The same rule one population over: a `content-type` is the origin's
  // string, not the page's, bounded by nothing but Node's header limit and
  // reachable up to twenty times in one run. `flattenToOneLine` means it cannot forge
  // a workflow command, so the whole of the cost would be a deploy log
  // nobody can read — which is exactly what `shortenForLog` exists to stop.
  const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
  // The body is the real one, so the refusal turns on the type alone.
  answers[`/_astro/${CSS_NAME}`] = { type: `x-${"a".repeat(6000)}`, body: CSS };
  const live = openLiveSiteInMemory(answers);
  const build = openBuildDirectoryInMemory();
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    expect(build.assetNames()).toEqual([]);
    expect(measureLongestLine(run.out), run.out).toBeLessThan(200);
    // Still refused for its type, and its line still recognisable as the type
    // it refused.
    expect(run.result?.problems, run.out)
      .toEqual([expect.objectContaining({ reason: ATTESTED_REASONS.notCarriable, name: CSS_NAME })]);
    expect(run.out, run.out).toContain("x-aaa");
  } finally { live.close(); }
}

async function expectUnwritableDistSurvived(): Promise<void> {
  const live = openLiveSiteInMemory(makeLiveDeployAnswers({ [CSS_NAME]: CSS }));
  // A build whose `_astro/` cannot be listed or written into, the way a
  // `dist/` holding `_astro` as a FILE refuses. That the disk adapter leaves
  // such a path as it was is `build-directory-on-disk.test.ts`'s.
  const build = openBuildDirectoryInMemory({}, { refusing: ["listBuiltAssets", "writeCarriedAsset", "writeDigestList"] });
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    // And it left nothing behind in the build it could not fill — not even
    // the digest list, which it could not honestly write either: the assets
    // it would describe are behind the same unreadable path.
    expect(build.assetNames()).toEqual([]);
    expect([...build.besidePage.keys()]).toEqual([]);
    expect(run.result?.digestList.status, run.out).toBe("failed");
    expect(run.result?.problems, run.out).toEqual([expect.objectContaining({ reason: ATTESTED_REASONS.unwritable, name: CSS_NAME })]);
  } finally { live.close(); }
}

async function expectOversizedPageRefused(): Promise<void> {
  // The ceiling on the page is the ceiling on reading its names, and it is
  // the page's own: a page is an index.html, today 11,569 bytes, and 512 KB
  // is not an asset's 4 MB.
  const live = openLiveSiteInMemory({ "/": { type: "text/html; charset=utf-8", body: Buffer.from(drawLivePageOfSize(1024 * 1024), "utf8") } });
  const build = openBuildDirectoryInMemory();
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    // Read and refused: the list was never even asked for.
    expect(live.asked).toEqual(["/"]);
    expect(build.assetNames()).toEqual([]);
  } finally { live.close(); }
}

/**
 * Four hundred references, because the ceiling counts what is asked for
 * rather than what is carried: counted the other way, 400 references that
 * all 404 would cost 401 requests and 401 printed lines — a tampered page
 * turned into a request generator against our own origin and an unbounded
 * Actions log. What a page can make this step do is measured in requests,
 * so both shapes are measured the same way: the page, the digest list, and
 * then at most twenty assets.
 */
const manyNames = Array.from({ length: 400 }, (_, i) => `index.${String(i).padStart(8, "0")}.css`);
const many = Object.fromEntries(manyNames.map((name) => [name, CSS]));

async function expectTwentyAssetsAtMost(): Promise<void> {
  const live = openLiveSiteInMemory(makeLiveDeployAnswers(many));
  const build = openBuildDirectoryInMemory();
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    // The page, the list, then twenty assets, and not a request more.
    expect(live.asked).toHaveLength(22);
    expect(build.assetNames()).toHaveLength(20);
  } finally { live.close(); }
}

async function expectTwentyAtMostWhenAll404(): Promise<void> {
  const answers = makeLiveDeployAnswers(many);
  for (const name of manyNames) delete answers[`/_astro/${name}`];
  const live = openLiveSiteInMemory(answers);
  const build = openBuildDirectoryInMemory();
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    expect(live.asked).toHaveLength(22);
    expect(build.assetNames()).toEqual([]);
    // One line per request it spent, one for the rest, one summary — not one
    // line per reference a stranger's page happened to name.
    expect(listLogLines(run.out).length, run.out).toBeLessThanOrEqual(25);
  } finally { live.close(); }
}

/**
 * What an origin cannot make this step do to the deploy. Two kinds of case,
 * and both end the same way: exit 0, nothing written that should not be, and a
 * line naming what was left behind.
 *
 * The failures it survives — a `dist/` it cannot write into, a value that
 * would start a line of its own — and the ceilings that bound what a page may
 * cost: how large a page may be, how much of the log it may fill, and how many
 * requests it may spend. What an answer over HTTP cannot make it do is the
 * `live-site-over-http*.test.ts` files'.
 */
describe("the carrier cannot fail the deploy", () => {
  it("prints nothing that can become a line of its own in the deploy log", expectNoLineOfItsOwn);
  it("keeps a reference a page names out of the log's length as well as out of the network", expectLongReferenceBounded);
  it("keeps the content type an origin answers with out of the log's length too", expectLongContentTypeBounded);
  it("survives a dist it cannot write into", expectUnwritableDistSurvived);
  it("refuses a live page over its 512 KB ceiling before asking for anything else", expectOversizedPageRefused);
  it("asks for twenty assets at most, however many the page names", expectTwentyAssetsAtMost);
  it("asks for twenty at most when every one of them 404s, and prints a bounded list", expectTwentyAtMostWhenAll404);
});

async function expectUnreadPageSaysWhy(): Promise<void> {
  const stopped = openLiveSiteInMemory({ "/": { status: 503, type: "text/html", body: Buffer.from("down") } });
  try {
    const run = await runFlowInProcess(stopped.url, openBuildDirectoryInMemory());
    expect(run.status, run.out).toBe(0);
    expect(run.out, run.out).toMatch(/^could not carry the live page \S+: answered 503$/m);
    expect(readAnnotations(run.out), run.out).toMatch(/still finds its assets: the live page \S+: answered 503$/m);
  } finally { stopped.close(); }
}

async function expectPastCeilingNamedOnce(): Promise<void> {
  const offHost = Array.from({ length: 25 }, (_, i) => `https://elsewhere.example/_astro/x${i}.css`);
  const live = openLiveSiteInMemory({ "/": makePageAnswer(offHost) });
  try {
    const run = await runFlowInProcess(live.url, openBuildDirectoryInMemory());
    expect(run.status, run.out).toBe(0);
    expect(run.result?.problems, run.out).toEqual([{ reason: LIVE_PAGE_REASONS.referencesPastCeiling, count: 5 }]);
  } finally { live.close(); }
}

async function expectQuietOnlyWhenAllBuilt(): Promise<void> {
  const live = openLiveSiteInMemory(makeLiveDeployAnswers({ [CSS_NAME]: CSS }));
  const build = openBuildDirectoryInMemory({ [CSS_NAME]: CSS });
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    // It read the page and found nothing to do: one request, the quiet outcome.
    expect(live.asked).toEqual(["/"]);
    expect(run.result?.outcome, run.out).toEqual({ kind: "nothing to do" });
  } finally { live.close(); }
}

async function expectEveryEarlyReturnAnnotated(): Promise<void> {
  // When the step could not look, it does not know whether the window is
  // open, and that is exactly when it has to say so — on every return before
  // the page has been read, not only on the ones after.
  const stopped = openLiveSiteInMemory({ "/": { status: 503, type: "text/html", body: Buffer.from("down") } });
  const flood = openLiveSiteInMemory({ "/": { type: "text/html; charset=utf-8", body: Buffer.from(drawLivePageOfSize(1024 * 1024), "utf8") } });
  try {
    const cases: [string, string][] = [
      ["no origin at all", ""],
      ["a value that is not an address", "ftp://permitrulebook.com/"],
      ["an address that does not parse", "http://["],
      ["a host that answers nothing", "http://127.0.0.1:1"],
      ["a page that answers 503", stopped.url],
      ["a page over the 512 KB ceiling", flood.url],
    ];
    for (const [label, value] of cases) {
      const build = openBuildDirectoryInMemory();
      const run = await runFlowInProcess(value, build);
      expect(run.status, `${label}: ${run.out}`).toBe(0);
      // Not quiet, and which of the three it is: it could not look, so it does
      // not claim to know what a reader will find.
      expect(run.result?.outcome.kind, `${label}: ${run.out}`).toBe("could not look");
    }
    // The seventh return is the export's own: no build directory at all,
    // which the entry reaches only on a blank `--dist`, so `looked` is where
    // that path is measured.
    const live = openLiveSiteInMemory(makeLiveDeployAnswers({ [CSS_NAME]: CSS }));
    try {
      expect((await carryAssets({ origin: live.url, liveAnswerFor: readLiveAnswerInMemory, now: readFixedClock })).looked).toBe(false);
    } finally { live.close(); }
  } finally { stopped.close(); flood.close(); }
}

async function expectLeftBehindAnnotated(): Promise<void> {
  // Carrying one name of two is a normal outcome, and the one left behind is
  // still a 404 for a reader holding that page: the page names two, the list
  // names one, one is carried and one left behind.
  const stale = "index.STALE001.css";
  const shared = "index.SHARED02.js";
  const answers = makeLiveDeployAnswers({ [stale]: CSS, [shared]: JS });
  answers[`/${DIGESTS}`] = makeDigestListAnswer(makeDigestListBytes({ [shared]: JS }));
  const live = openLiveSiteInMemory(answers);
  const build = openBuildDirectoryInMemory();
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    expect(build.assetNames()).toEqual([shared]);
    // The one it did carry is not what the reader is missing, so only the
    // stale one is.
    expect(run.result?.outcome, run.out).toEqual({ kind: "still missing", noReferenceMatched: false, lacking: [stale], unserved: [] });
  } finally { live.close(); }
}

async function expectStrayReferenceNoDisagreement(): Promise<void> {
  // "The page and the list are from different deploys" is decided on the
  // page's WHOLE reference set against the list — those are the two things
  // that either describe the same deploy or do not. On the ordinary deploy
  // that changed neither asset, both real names are already built, so one
  // stray reference would otherwise be the whole of what is needed.
  const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS, [JS_NAME]: JS });
  answers["/"] = makePageAnswer([`/_astro/${CSS_NAME}`, `/_astro/${JS_NAME}`, "/_astro/../../pwn.css"]);
  const live = openLiveSiteInMemory(answers);
  const build = openBuildDirectoryInMemory({ [CSS_NAME]: CSS, [JS_NAME]: JS });
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    expect(run.result?.problems, "a healthy deploy was called a disagreement between two generations").toEqual([]);
    expect(build.assetNames()).toEqual([CSS_NAME, JS_NAME].sort());
    // It still says what it could not carry: the reader's page asks for a
    // name nothing here can account for.
    expect(run.result?.outcome, run.out).toEqual({
      kind: "still missing", noReferenceMatched: false, lacking: [], unserved: [expect.objectContaining({ ref: "/_astro/../../pwn.css" })],
    });
  } finally { live.close(); }
}

async function expectEmptyPageNotQuiet(): Promise<void> {
  // A proxy notice, a maintenance page or an error page answered 200 must
  // not be granted the silence of a healthy deploy on evidence nothing
  // validated. Our own `/` always names assets; a live page that names none
  // is not this site's deploy answering.
  const live = openLiveSiteInMemory({
    "/": { type: "text/html; charset=utf-8", body: Buffer.from("<!DOCTYPE html><html><body>back soon</body></html>", "utf8") },
  });
  const build = openBuildDirectoryInMemory({ [CSS_NAME]: CSS });
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    expect(live.asked, run.out).toEqual(["/"]);
    // Not quiet, and which outcome this is: the page was read, so the step
    // does not claim it could not look.
    expect(run.result?.outcome, `a page with nothing in it ended as quiet as a healthy deploy: ${run.out}`)
      .toEqual({ kind: "still missing", noReferenceMatched: true, lacking: [], unserved: [] });
  } finally { live.close(); }
}

async function expectFailedPublishAnnotated(): Promise<void> {
  // On a deploy whose page names are all already built, a failed publish
  // printed as a plain line would read exactly like a healthy run — while
  // the NEXT deploy is guaranteed to carry nothing, which is the window this
  // step exists to close.
  const live = openLiveSiteInMemory(makeLiveDeployAnswers({ [CSS_NAME]: CSS }));
  // This build already has every name the live page references, so there is
  // nothing to carry, nothing missing and nothing else for the step to say.
  // Writing the list is refused, so the publish is the one thing that fails.
  const build = openBuildDirectoryInMemory({ [CSS_NAME]: CSS }, { refusing: ["writeDigestList"] });
  try {
    const run = await runFlowInProcess(live.url, build);
    expect(run.status, run.out).toBe(0);
    expect(live.asked, "the run had nothing to carry, which is what hid this").toEqual(["/"]);
    expect(readAnnotations(run.out), run.out).toContain(DIGESTS);
    // The flow hands the failure back as data, the error the build threw,
    // and the words are the step's.
    expect(run.result?.digestList, run.out).toEqual({ status: "failed", error: new Error("ENOTDIR: not a directory, writeDigestList") });
  } finally { live.close(); }
}

async function expectThreeOutcomesTold(): Promise<void> {
  // Refusing everything, having no work to do, and never reaching the page
  // each print a last line of their own, because the first evidence of a
  // silent step would otherwise be a reader's unstyled page. Still exit 0 on
  // all three: it never fails the deploy.
  const refusing = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
  refusing[`/_astro/${CSS_NAME}`] = { status: 500, type: "text/html", body: Buffer.from("no") };
  const bad = openLiveSiteInMemory(refusing);
  const idle = openLiveSiteInMemory(makeLiveDeployAnswers({ [CSS_NAME]: CSS }));
  const missing = openBuildDirectoryInMemory();
  const nothingToCarry = openBuildDirectoryInMemory({ [CSS_NAME]: CSS });
  const blind = openBuildDirectoryInMemory();
  try {
    const alarm = await runFlowInProcess(bad.url, missing);
    const quiet = await runFlowInProcess(idle.url, nothingToCarry);
    const unseen = await runFlowInProcess("http://127.0.0.1:1", blind);
    for (const run of [alarm, quiet, unseen]) expect(run.status, run.out).toBe(0);
    expect(missing.assetNames()).toEqual([]);
    const said = [alarm, quiet, unseen].map((run) => readLastLine(run.out));
    expect(new Set(said).size, said.join("\n")).toBe(3);
    // And the loud one names what the reader is going to ask for and not get.
    expect(readAnnotations(alarm.out), alarm.out).toContain(CSS_NAME);
    expect(readAnnotations(quiet.out), quiet.out).toBe("");
    expect(readAnnotations(unseen.out), unseen.out).not.toBe("");
  } finally { bad.close(); idle.close(); }
}

async function expectOutcomeAsData(): Promise<void> {
  // The same three runs, read from the record rather than the log: a
  // rewording of a warning changes none of this.
  const refusing = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
  refusing[`/_astro/${CSS_NAME}`] = { status: 500, type: "text/html", body: Buffer.from("no") };
  const bad = openLiveSiteInMemory(refusing);
  const idle = openLiveSiteInMemory(makeLiveDeployAnswers({ [CSS_NAME]: CSS }));
  const readOutcome = async (origin: string, buildDirectory = openBuildDirectoryInMemory()) =>
    (await runFlowInProcess(origin, buildDirectory)).result?.outcome;
  try {
    expect(await readOutcome(bad.url)).toEqual({ kind: "still missing", noReferenceMatched: false, lacking: [CSS_NAME], unserved: [] });
    expect(await readOutcome(idle.url, openBuildDirectoryInMemory({ [CSS_NAME]: CSS }))).toEqual({ kind: "nothing to do" });
    expect((await readOutcome("http://127.0.0.1:1"))?.kind).toBe("could not look");
  } finally { bad.close(); idle.close(); }
}

/**
 * Which of the three things happened, and whether the deploy log says so.
 *
 * Nothing in this repository reads this step's output, so the run summary is
 * the only place a reader's broken page is ever going to be predicted: the
 * quiet outcome has to be rare and true, and both loud ones have to be loud.
 * When the step ends quiet and when it raises the annotation is one rule,
 * written where the outcome is decided, in
 * `scripts/carry-assets/outcome/outcome.mjs`;
 * these cases measure the flow against it.
 */
describe("the step says which of the three things happened", () => {
  it("says why it could not read the live page, in its line and in the annotation", expectUnreadPageSaysWhy);
  it("names the references past the ceiling it declined unread as one line", expectPastCeilingNamedOnce);
  it("is quiet only when this build already has everything the live page names", expectQuietOnlyWhenAllBuilt);
  it("raises the annotation on every path that gives up before it can look", expectEveryEarlyReturnAnnotated);
  it("raises the annotation for a name it left behind, even when it carried another", expectLeftBehindAnnotated);
  it("does not call a healthy deploy a disagreement over one reference it could never carry", expectStrayReferenceNoDisagreement);
  it("does not end quiet on a 200 page that names none of this deploy's assets", expectEmptyPageNotQuiet);
  it("raises the annotation when this build could not publish its own digest list", expectFailedPublishAnnotated);
  it("tells the three outcomes apart in the deploy log", expectThreeOutcomesTold);
  it("returns the outcome as data, apart from the words that say it", expectOutcomeAsData);
});
