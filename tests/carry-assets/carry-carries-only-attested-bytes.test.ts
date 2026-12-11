import { describe, expect, it } from "vitest";
import { ATTESTED_REASONS, DECLINED, LIST_REFUSALS, carryAssets } from "../../scripts/carry-assets/carry.mjs";
import { hashSha256Hex } from "../../scripts/sha256-digest.mjs";
import { openBuildDirectoryInMemory } from "./build-directory-in-memory.js";
import { readFixedClock, runFlowInProcess, runFlowOnSiteInMemory } from "./carry-runs.js";
import {
  CSS, CSS_NAME, DIGESTS, HEADER, JS, JS_NAME, makeDigestListAnswer, makeDigestListBytes, makeLiveDeployAnswers,
  makePageAnswer, hashSha256,
} from "./deploy-fixtures.js";
import { readLiveAnswerInMemory, openLiveSiteInMemory } from "./live-site-in-memory.js";

/**
 * The carry's flow against an in-memory live site and build directory, on a
 * fixed clock, run in this process (`runFlowInProcess`): which bytes it takes
 * as attested. What it takes forward is
 * `carry-takes-the-live-generation-forward.test.ts`'s.
 */

/**
 * The authority for a carried byte: the digest list, and what it is and is not
 * worth. That reading is written once, in `scripts/carry-assets/generation/digest-list.mjs`
 * under "What makes a carried byte trustworthy", and it is not repeated here
 * — the measurements that argue for each case are in the case.
 *
 * What these assert is which bodies are written, which are refused, and how
 * few requests a refusal costs. The refusals that turn on how an answer was
 * framed over HTTP are `live-site-over-http.test.ts`'s.
 *
 * One name over several blocks, each held to the lint's length for a function.
 */
const ATTESTED = "the carrier carries only what our own previous build attested to";

describe(ATTESTED, () => {
  it("publishes the digest list this build's assets will be checked against", async () => {
    // Even when the live site has no deploy at all: the list is for the next
    // deploy, whatever this one finds.
    const live = openLiveSiteInMemory({});
    const build = openBuildDirectoryInMemory({ [CSS_NAME]: CSS, [JS_NAME]: JS });
    try {
      const result = await carryAssets({ origin: live.url, buildDirectory: build, liveAnswerFor: readLiveAnswerInMemory, now: readFixedClock, digestOf: hashSha256Hex });
      // The publish comes back as data, the count of names the list holds.
      expect(result.digestList).toEqual({ status: "published", count: 2 });
    } finally { live.close(); }
    expect(build.besidePage.get(DIGESTS)).toBe(
      `${HEADER}\n${hashSha256(CSS)}  ${CSS_NAME}\n${hashSha256(JS)}  ${JS_NAME}\n`,
    );
  });

  it("publishes this build's digest list as part of the step, before it carries anything into the build", async () => {
    // The list describes what this build BUILT, so it is written before a
    // carried file lands in `_astro/` — and it is published whether or not
    // anything is carried, because the next deploy's whole check is this file.
    const { build } = await runFlowOnSiteInMemory(makeLiveDeployAnswers({ [CSS_NAME]: CSS }), { [JS_NAME]: JS });
    expect(build.assetNames()).toEqual([CSS_NAME, JS_NAME].sort());
    // This build's own asset, and not the one it carried a moment later.
    expect(build.besidePage.get(DIGESTS)).toBe(`${HEADER}\n${hashSha256(JS)}  ${JS_NAME}\n`);
  });
});

describe(ATTESTED, () => {
  it("carries nothing when the live deploy published no digest list", async () => {
    // A live deploy with no list is one this carries nothing from; it still
    // publishes the list the deploy after it will read.
    const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
    delete answers[`/${DIGESTS}`];
    const { run, asked, build } = await runFlowOnSiteInMemory(answers);
    expect(build.assetNames()).toEqual([]);
    // It asked for the list and stopped there: not one asset was fetched.
    expect(asked).toEqual(["/", `/${DIGESTS}`]);
    // On the list's own 404, and not on the clock: a list request that times
    // out leaves `asked` exactly as this does, under another reason.
    expect(run.result?.problems, run.out).toEqual([{ reason: LIST_REFUSALS.notPublished, status: 404 }]);
  });

  it("carries nothing when the digest list does not parse", async () => {
    // A list cut mid-line — a proxy that truncated it, a half-written file.
    const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
    answers[`/${DIGESTS}`] = makeDigestListAnswer(makeDigestListBytes({ [CSS_NAME]: CSS }).subarray(0, HEADER.length + 20));
    const { run, asked, build } = await runFlowOnSiteInMemory(answers);
    expect(build.assetNames()).toEqual([]);
    expect(asked).toEqual(["/", `/${DIGESTS}`]);
    // On the cut line, and not on the clock.
    expect(run.result?.problems, run.out).toEqual([
      expect.objectContaining({ reason: LIST_REFUSALS.unreadable, listRefusal: expect.objectContaining({ refused: "not-a-digest-line" }) }),
    ]);
  });
});

describe(ATTESTED, () => {
  it("refuses the whole run when the list describes none of the names the page needs", async () => {
    // A proxy holding one and not the other, or a deploy that landed between
    // the two fetches: the page names a generation the list does not describe
    // at all, so there is nothing here this step can check any byte against.
    // The measurement is the decision, not the wording: it spent no request on
    // an asset, and it named what it could not check.
    const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
    answers[`/${DIGESTS}`] = makeDigestListAnswer(makeDigestListBytes({ "index.ZZZZZZZZ.css": CSS }));
    const { run, asked, build } = await runFlowOnSiteInMemory(answers);
    expect(build.assetNames()).toEqual([]);
    expect(asked).toEqual(["/", `/${DIGESTS}`]);
    // On the two generations disagreeing, and not on the clock.
    expect(run.result?.problems, run.out).toEqual([{ reason: LIST_REFUSALS.otherDeploy, names: [CSS_NAME] }]);
  });

  it("leaves behind only the name the list lacks, and carries the ones it attests to", async () => {
    // A page reference `/_astro/../../pwn.css` normalises to `pwn.css`, which
    // no list of ours carries. A name the list lacks is that name not carried;
    // NONE of the needed names being in the list is the page and the list
    // coming from different deploys, which is the case above. So this one
    // measures the split: the two attested names are fetched and written, the
    // third is never requested, and the line that names it is not the line
    // that refuses a run.
    const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS, [JS_NAME]: JS });
    answers["/"] = makePageAnswer([`/_astro/${CSS_NAME}`, `/_astro/${JS_NAME}`, "/_astro/../../pwn.css"]);
    const { run, asked, build } = await runFlowOnSiteInMemory(answers);
    expect(build.assetNames()).toEqual([CSS_NAME, JS_NAME].sort());
    // `pwn.css` cost no request: it is declined for resolving off this
    // deploy's path, not fetched, and nothing refused the run.
    expect(asked).toEqual(["/", `/${DIGESTS}`, `/_astro/${CSS_NAME}`, `/_astro/${JS_NAME}`]);
    expect(run.result?.declined, run.out).toEqual([expect.objectContaining({ reason: DECLINED.offPath, ref: "/_astro/../../pwn.css" })]);
    expect(run.result?.problems, run.out).toEqual([]);
  });
});

describe(ATTESTED, () => {
  it("holds the list to the same rule for a name as the carrier does", async () => {
    // One rule, spelled once, in `generation/asset-names.mjs`: the carrier's plain name
    // and the list's line pattern are the same pattern.
    //
    // Measured from both ends of the same name: the page's reader refuses it,
    // and so does the list's, which fails the list whole.
    const naming = openLiveSiteInMemory({ "/": makePageAnswer(["/_astro/.."]) });
    try {
      const record = await carryAssets({ origin: naming.url, buildDirectory: openBuildDirectoryInMemory(), liveAnswerFor: readLiveAnswerInMemory, now: readFixedClock, digestOf: hashSha256Hex });
      expect([...record.alreadyBuilt, ...record.needed], "the page's reader took `..` as a name").toEqual([]);
    } finally { naming.close(); }
    const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
    answers[`/${DIGESTS}`] = makeDigestListAnswer(Buffer.from(`${HEADER}\n${hashSha256(CSS)}  ..\n${hashSha256(CSS)}  ${CSS_NAME}\n`, "utf8"));
    const live = openLiveSiteInMemory(answers);
    const build = openBuildDirectoryInMemory();
    try {
      const run = await runFlowInProcess(live.url, build);
      expect(run.status, run.out).toBe(0);
      expect(build.assetNames()).toEqual([]);
      // The list failed to parse, so not one asset was asked for.
      expect(live.asked).toEqual(["/", `/${DIGESTS}`]);
      // On the line the list's own reader refused, and not on the clock.
      expect(run.result?.problems, run.out).toEqual([
        expect.objectContaining({ reason: LIST_REFUSALS.unreadable, listRefusal: expect.objectContaining({ refused: "not-a-digest-line", line: 2 }) }),
      ]);
    } finally { live.close(); }
  });
});

describe(ATTESTED, () => {
  it("refuses an empty body even when the list attests to exactly those nought bytes", async () => {
    // A 0-byte file published under the previous generation's name answers
    // 200 with nothing — worse than the 404 this step exists to fix, and
    // silent.
    //
    // The digest is what refuses a wrong body, so the way to measure that the
    // empty one is refused for being EMPTY is to take the digest out of the
    // argument: the list here names sha256 of nothing, the body is nothing,
    // and the two agree. Everything else about this answer is in order. It is
    // still not written.
    const empty = Buffer.alloc(0);
    const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
    answers[`/${DIGESTS}`] = makeDigestListAnswer(makeDigestListBytes({ [CSS_NAME]: empty }));
    answers[`/_astro/${CSS_NAME}`] = { type: "text/css", body: empty };
    const { run, asked, build } = await runFlowOnSiteInMemory(answers);
    // It went all the way to the asset and came back with nothing written.
    expect(asked).toEqual(["/", `/${DIGESTS}`, `/_astro/${CSS_NAME}`]);
    expect(build.assetNames()).toEqual([]);
    // For being empty, which is the whole of this case — the digest agrees
    // here, so emptiness is the only verdict left that is about the body.
    expect(run.result?.problems, run.out).toEqual([{ reason: ATTESTED_REASONS.emptyBody, name: CSS_NAME }]);
  });
});
