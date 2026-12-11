import { describe, expect, it } from "vitest";
import { carryAssets, LIST_REFUSALS, type BuildDirectory } from "../../scripts/carry-assets/carry.mjs";
import { hashSha256Hex } from "../../scripts/sha256-digest.mjs";
import { openBuildDirectoryInMemory, type BuildInMemory } from "./build-directory-in-memory.js";
import { readFixedClock, runFlowInProcess } from "./carry-runs.js";
import { CSS, CSS_NAME, DIGESTS, HEADER, JS, JS_NAME, makeLiveDeployAnswers, hashSha256 } from "./deploy-fixtures.js";
import { readLiveAnswerInMemory, openLiveSiteInMemory } from "./live-site-in-memory.js";

/**
 * The digest list's format, through the carry: the list a build publishes
 * beside its page, and the reading the next deploy holds a live list to. What
 * the carry does with a list it reads — what it carries, refuses and says —
 * is the two `carry-*.test.ts` files'.
 */

/**
 * The list this build publishes: the carry run with no origin, which refuses
 * to read a page but publishes the list first, whatever happens after.
 */
async function listPublishedBy(buildDirectory: BuildDirectory & Pick<BuildInMemory, "besidePage">): Promise<string | undefined> {
  await carryAssets({ origin: "", buildDirectory, liveAnswerFor: readLiveAnswerInMemory, now: readFixedClock, digestOf: hashSha256Hex });
  return buildDirectory.besidePage.get(DIGESTS);
}

/** A build whose `_astro/` lists `files`, as they are, and writes its list in memory. */
const buildListing = (files: { name: string; bytes: Buffer }[]) => ({ ...openBuildDirectoryInMemory(), listBuiltAssets: () => files });

/**
 * The carry from a live deploy of the CSS and the JS whose digest list is
 * `list`, into an empty build: what it carried and which paths it asked for.
 */
async function carryAgainstList(list: string): Promise<{ carried: string[]; asked: string[] }> {
  const { carried, asked } = await carryWithProblemsAgainstList(list);
  return { carried, asked };
}

/** `carryAgainstList`, with the problems the run's record names and the log the step prints besides. */
async function carryWithProblemsAgainstList(list: string): Promise<{ carried: string[]; asked: string[]; problems: unknown[]; out: string }> {
  const answers = makeLiveDeployAnswers({ [CSS_NAME]: CSS, [JS_NAME]: JS });
  answers[`/${DIGESTS}`] = { type: "text/plain; charset=utf-8", body: Buffer.from(list, "utf8") };
  const live = openLiveSiteInMemory(answers);
  try {
    const { out, result } = await runFlowInProcess(live.url, openBuildDirectoryInMemory());
    if (!result) throw new Error(`the carry threw, which it never may: ${out}`);
    return { carried: result.carried.map(({ name }: { name: string }) => name).sort(), asked: live.asked, problems: result.problems, out };
  } finally { live.close(); }
}

// Each refusal fails the list whole, so the run stops on it: not one asset
// is asked for.
const onlyPageAndList = ["/", `/${DIGESTS}`];

/** A build of the JS, two names the list would refuse and the CSS publishes only the CSS and the JS, sorted. */
async function expectOnlyPlainNamesListedSorted(): Promise<void> {
  const list = await listPublishedBy(buildListing([
    { name: JS_NAME, bytes: JS },
    { name: "..", bytes: CSS },
    { name: "with space.css", bytes: CSS },
    { name: CSS_NAME, bytes: CSS },
  ]));
  expect(list).toBe(`${HEADER}\n${hashSha256(CSS)}  ${CSS_NAME}\n${hashSha256(JS)}  ${JS_NAME}\n`);
}

/**
 * A live list that opens on an error page instead of the header carries
 * nothing, asks for no asset, and says it does not begin with the header: the
 * live side checks no content type, so the header is the only guard.
 */
async function expectAnErrorPageRefusedAsAList(): Promise<void> {
  const { problems, out, ...run } = await carryWithProblemsAgainstList(`<!DOCTYPE html><html><body>not found</body></html>\n${hashSha256(CSS)}  ${CSS_NAME}\n`);
  expect(run).toEqual({ carried: [], asked: onlyPageAndList });
  // The flow hands back the refusal as data; the step words it.
  expect(problems).toEqual([expect.objectContaining({ listRefusal: expect.objectContaining({ refused: "no-header" }) })]);
  expect(problems).toEqual([expect.objectContaining({ reason: LIST_REFUSALS.unreadable })]);
  expect(out).toContain(`could not carry anything: ${DIGESTS}: it does not begin "${HEADER}"`);
}

describe("the digest list's format", () => {
  it("lists the plain names without reading the bytes of a name it leaves out", async () => {
    // A file in `_astro/` whose name the list would refuse is left out, so its
    // bytes are never needed: one that cannot be read must not cost the next
    // deploy the whole list.
    const unreadable = {
      name: "not plain.css",
      get bytes(): Buffer { throw new Error("EPERM: operation not permitted, open 'not plain.css'"); },
    };
    expect(await listPublishedBy(buildListing([{ name: CSS_NAME, bytes: CSS }, unreadable])))
      .toBe(`${HEADER}\n${hashSha256(CSS)}  ${CSS_NAME}\n`);
  });

  it("keeps only the plain names, sorted, so one line can never cost the next deploy the whole list", () => expectOnlyPlainNamesListedSorted());

  it("reads back the list a build writes", async () => {
    // The control for the refusals below: a whole list, as written, is read,
    // and every name it attests to is carried.
    const list = await listPublishedBy(openBuildDirectoryInMemory({ [CSS_NAME]: CSS, [JS_NAME]: JS }));
    const run = await carryAgainstList(list ?? "");
    expect(run.carried).toEqual([CSS_NAME, JS_NAME].sort());
  });

  it("refuses a list whose first line is not the header, so an error page is never read as one", () => expectAnErrorPageRefusedAsAList());

  it("refuses the whole list over one line that is not a sha256 and a name", async () => {
    // Cut mid-line, as a truncated transfer leaves it: the run is refused
    // rather than shrunk.
    const run = await carryAgainstList(`${HEADER}\n${hashSha256(CSS)}  ${CSS_NAME}\n${hashSha256(JS).slice(0, 20)}\n`);
    expect(run).toEqual({ carried: [], asked: onlyPageAndList });
  });

  it("refuses a list that names one file twice", async () => {
    const run = await carryAgainstList(`${HEADER}\n${hashSha256(CSS)}  ${CSS_NAME}\n${hashSha256(JS)}  ${CSS_NAME}\n${hashSha256(JS)}  ${JS_NAME}\n`);
    expect(run).toEqual({ carried: [], asked: onlyPageAndList });
  });
});
