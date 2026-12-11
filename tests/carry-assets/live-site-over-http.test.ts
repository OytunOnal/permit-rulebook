import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { fetchLiveAnswerOverHttp } from "../../scripts/live-site-over-http.mjs";
import { runEntryAsChildProcess } from "./carry-runs.js";
import {
  CSS, CSS_NAME, listAstroFiles, makeDistHolding, expectRefusedOver, makeLiveDeployAnswers, hashSha256, sweepTemporary,
} from "./deploy-fixtures.js";
import { serveStandInOrigin, type HttpAnswer } from "./stand-in-origin.js";

/**
 * The live site read over HTTP, on a real local server: what only an HTTP
 * exchange can show about the bytes. The request asks for `identity` and an
 * answer that declares another encoding is refused, a declared length is
 * held to what arrived, and bytes are counted as bytes. Why each of these is
 * so is written in `scripts/live-site-over-http.mjs`.
 *
 * Most cases drive the real entry as a child process (`runEntryAsChildProcess`)
 * against a local stand-in for the live origin (`stand-in-origin.ts`) — the
 * deploy's own command, with the reader it passes — so the exit code is an
 * assertion. The one that reads a body in several chunks, and the ones that
 * hold a body to its encoding, its declared length and the ceiling, call the
 * reader the entry passes, in this process, on a timeout of their own. The
 * bounds an answer over HTTP is held to — the one origin, the ceiling, the
 * budget — are `live-site-over-http-bounds.test.ts`'s. What the carry decides
 * about each answer is the flow's, in the `carry-*.test.ts` files, against an
 * in-memory live site.
 */

afterEach(sweepTemporary);

/** The run asks the origin for `identity` on every request, and carries what it asked for. */
async function expectIdentityAsked(): Promise<void> {
  // What the live host answers each way, and why that matters, is the
  // reading in `scripts/live-site-over-http.mjs`, at
  // `readBodyWithin`. It is not what makes a carried byte trustworthy — the
  // digest list is — but it is what makes the file on disk the file rather
  // than an archive of it.
  const live = await serveStandInOrigin(makeLiveDeployAnswers({ [CSS_NAME]: CSS }));
  const dist = makeDistHolding();
  try {
    const run = await runEntryAsChildProcess(live.url, ["--dist", dist]);
    expect(run.status, run.out).toBe(0);
    expect(listAstroFiles(dist)).toEqual([CSS_NAME]);
    expect(live.acceptEncoding).toEqual(["identity", "identity", "identity"]);
  } finally { live.close(); }
}

/** An answer that declares gzip is refused unread, and nothing is carried. */
async function expectEncodedAnswerRefused(): Promise<void> {
  // The refusal the `identity` reading argues for, on the asset it was
  // measured with.
  const asset = Buffer.alloc(104_000, 0x61);
  const answers: Record<string, HttpAnswer> = makeLiveDeployAnswers({ [CSS_NAME]: asset });
  answers[`/_astro/${CSS_NAME}`] = { type: "text/css; charset=utf-8", body: asset, gzip: true };
  const live = await serveStandInOrigin(answers);
  const dist = makeDistHolding();
  try {
    const run = await runEntryAsChildProcess(live.url, ["--dist", dist]);
    expect(run.status, run.out).toBe(0);
    expect(listAstroFiles(dist)).toEqual([]);
    expect(run.out).toContain(CSS_NAME);
    // Refused unread, on the encoding it declared — 104,000 bytes of 'a'
    // compress to 342 on the wire, so this case holds the attack's size
    // without ever draining it. See `expectRefusedOver`.
    expectRefusedOver(run.out, "gzip-encoded", "reading the encoding it declared");
  } finally { live.close(); }
}

/** A hand-framed answer whose body is the file is carried, byte for byte. */
async function expectWholeHandFramedAnswerCarried(): Promise<void> {
  // The control for the refusals after it: the same raw socket, the same
  // hand-written headers, a body that IS the file — carried. Whatever those
  // refuse, it is not the framing.
  //
  // The body's SIZE is no part of that decision, so this is the same small
  // stylesheet every other honest case uses. A body in more than one stream
  // chunk would make this the one case whose client waits idle for an
  // origin on the test worker's own event loop, which a loaded runner can
  // push past the step's 10 s clock. The multi-chunk reassembly is proved
  // on a clock the case sets, through the reader the entry passes.
  const answers: Record<string, HttpAnswer> = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
  answers[`/_astro/${CSS_NAME}`] = {
    raw: { headers: ["content-type: text/css", `content-length: ${CSS.length}`], body: CSS },
  };
  const live = await serveStandInOrigin(answers);
  const dist = makeDistHolding();
  try {
    const run = await runEntryAsChildProcess(live.url, ["--dist", dist]);
    expect(run.status, run.out).toBe(0);
    // With the step's own reason, because the only interesting way for a
    // hand-framed answer to fail is one the step will have printed.
    expect(listAstroFiles(dist), run.out).toEqual([CSS_NAME]);
    expect(readFileSync(join(dist, "_astro", CSS_NAME)).equals(CSS), run.out).toBe(true);
  } finally { live.close(); }
}

/** A body cut short with no declared length is refused by its digest. */
async function expectUndescribedBodyRefused(): Promise<void> {
  // With no `content-length` there is no length to check, so 5,000 bytes of
  // a 104,000-byte stylesheet arrive looking whole; the digest is what
  // refuses them.
  const asset = Buffer.alloc(104_000, 0x61);
  const answers: Record<string, HttpAnswer> = makeLiveDeployAnswers({ [CSS_NAME]: asset });
  answers[`/_astro/${CSS_NAME}`] = { raw: { headers: ["content-type: text/css"], body: asset.subarray(0, 5_000) } };
  const live = await serveStandInOrigin(answers);
  const dist = makeDistHolding();
  try {
    const run = await runEntryAsChildProcess(live.url, ["--dist", dist]);
    expect(run.status, run.out).toBe(0);
    expect(listAstroFiles(dist)).toEqual([]);
    expect(run.out).toContain(CSS_NAME);
    // The 104,000 bytes this case is named for live in the digest, not on the
    // wire: 5,000 of them are sent, and the step's verdict is that they are
    // not what the build recorded. See `expectRefusedOver`.
    expectRefusedOver(run.out, `sha256:${hashSha256(asset)}`, "checking the digest the build recorded");
  } finally { live.close(); }
}

/** A body whose declared length lies low is refused by its digest. */
async function expectLowDeclaredLengthRefused(): Promise<void> {
  // undici stops reading at the declaration, so the bytes counted equal the
  // bytes declared for a file that is 5,000 bytes of 104,000; the digest is
  // what refuses it.
  const asset = Buffer.alloc(104_000, 0x61);
  const answers: Record<string, HttpAnswer> = makeLiveDeployAnswers({ [CSS_NAME]: asset });
  answers[`/_astro/${CSS_NAME}`] = { raw: { headers: ["content-type: text/css", "content-length: 5000"], body: asset } };
  const live = await serveStandInOrigin(answers);
  const dist = makeDistHolding();
  try {
    const run = await runEntryAsChildProcess(live.url, ["--dist", dist]);
    expect(run.status, run.out).toBe(0);
    expect(listAstroFiles(dist)).toEqual([]);
    expect(run.out).toContain(CSS_NAME);
    // The origin writes all 104,000; the client stops at the 5,000 it was
    // promised and never waits on the rest, which is why this case can hold
    // the attack's size and the control above cannot. See `expectRefusedOver`.
    expectRefusedOver(run.out, `sha256:${hashSha256(asset)}`, "checking the digest the build recorded");
  } finally { live.close(); }
}

/** A body in several chunks comes back as the bytes that arrived, in order. */
async function expectChunksReassembled(): Promise<void> {
  // `Buffer.concat(chunks, total)` is handed a length the reader counted
  // itself, and a wrong one is not an error: too small truncates the file,
  // too large pads it with zeroes — either way a file of the wrong bytes on
  // disk under a name the deploy swears by.
  //
  // So the body is read through the reader the carry passes, in this process,
  // on a timeout the case sets rather than the step's 10 s budget a loaded
  // runner can push past. It is past one socket read, in three runs of three
  // different lengths and fills, so a reassembly that dropped a chunk,
  // reordered them or mis-counted the total fails on the bytes rather than on
  // the length alone.
  const whole = Buffer.concat([Buffer.alloc(65_536, 0x61), Buffer.alloc(38_463, 0x62), Buffer.from("ü\r\n", "utf8")]);
  const live = await serveStandInOrigin({ "/chunks.css": { type: "text/css", body: whole } });
  try {
    const limits = { byteCeiling: 4 * 1024 * 1024, timeoutMs: 30_000 };
    const answer = await fetchLiveAnswerOverHttp(`${live.url}/chunks.css`, limits);
    if (!answer.ok) throw new Error(`no answer: ${answer.why}`);
    const body = await answer.readBody();
    if (!body.ok) throw new Error(`no body: ${body.why}`);
    expect(body.bytes.length).toBe(whole.length);
    expect(body.bytes.equals(whole), "the reassembled body is not the bytes that arrived").toBe(true);
  } finally { live.close(); }
}

/**
 * The body of the one answer a stand-in origin gives, read through the reader
 * the entry passes, under `byteCeiling`, on a timeout the case sets.
 */
async function readBodyServedAs(answer: HttpAnswer, byteCeiling: number): Promise<{ ok: boolean; why?: string }> {
  const live = await serveStandInOrigin({ "/body.css": answer });
  try {
    const read = await fetchLiveAnswerOverHttp(`${live.url}/body.css`, { byteCeiling, timeoutMs: 30_000 });
    if (!read.ok) throw new Error(`no answer: ${read.why}`);
    return await read.readBody();
  } finally { live.close(); }
}

/** An answer that declares an encoding is refused by the reader, on that encoding. */
async function expectReaderRefusesEncoding(): Promise<void> {
  const body = await readBodyServedAs({ type: "text/css", body: CSS, gzip: true }, 4 * 1024 * 1024);
  expect(body).toEqual({ ok: false, why: "arrived gzip-encoded, which is not the bytes the page asks for" });
}

/** A declared length over the ceiling is refused before a byte is read. */
async function expectReaderRefusesDeclaredOverCeiling(): Promise<void> {
  const raw = { headers: ["content-type: text/css", "content-length: 5000"], body: Buffer.alloc(5_000, 0x61) };
  const body = await readBodyServedAs({ raw }, 1_000);
  expect(body).toEqual({ ok: false, why: "declares 5000 bytes, over the 1000-byte ceiling" });
}

/** With no declared length, the bytes counted are held to the ceiling. */
async function expectReaderRefusesCountedOverCeiling(): Promise<void> {
  const raw = { headers: ["content-type: text/css"], body: Buffer.alloc(5_000, 0x61) };
  const body = await readBodyServedAs({ raw }, 1_000);
  expect(body).toEqual({ ok: false, why: "is over the 1000-byte ceiling" });
}

/** A body that ends short of the length it declared is refused, not handed back short. */
async function expectReaderRefusesBodyShortOfDeclared(): Promise<void> {
  const raw = { headers: ["content-type: text/css", "content-length: 6000"], body: Buffer.alloc(5_000, 0x61) };
  const body = await readBodyServedAs({ raw }, 4 * 1024 * 1024);
  expect(body.ok, JSON.stringify(body)).toBe(false);
}

/**
 * The ceiling is counted in bytes: a body of two-byte characters, past one
 * socket read and with no declared length, is refused under a ceiling its
 * characters fit and its bytes do not, and handed back whole at a ceiling of
 * exactly its bytes.
 */
async function expectReaderCountsBytesNotCharacters(): Promise<void> {
  const characters = 60_000;
  const body = Buffer.from("ü".repeat(characters), "utf8");
  expect(body.length, "ü is two bytes in UTF-8").toBe(2 * characters);
  const raw = { headers: ["content-type: text/css; charset=utf-8"], body };
  const between = characters + 1_000;
  // The reason, or a short word for a body handed back: a 120,000-byte body
  // in a failed assertion's diff is a page of numbers.
  const refused = await readBodyServedAs({ raw }, between);
  expect(refused.ok ? "handed back" : refused.why).toBe(`is over the ${between}-byte ceiling`);
  const exact = await readBodyServedAs({ raw }, body.length);
  if (!exact.ok) throw new Error(`no body at a ceiling of exactly its bytes: ${exact.why}`);
}

/**
 * A declared length the body does not meet is refused with the reader's own
 * sentence where undici lets it through: a 304's `content-length` describes
 * the 200 it stands for, and fetch hands back a 304 with no body at all.
 */
async function expectReaderRefusesBodylessAnswerDeclaringLength(): Promise<void> {
  const raw = { headers: ["content-type: text/css", "content-length: 100"], body: Buffer.alloc(0) };
  const body = await readBodyServedAs({ raw, status: 304 }, 4 * 1024 * 1024);
  expect(body).toEqual({ ok: false, why: "is 0 bytes, not the 100 it declared" });
}

/** Gzip bytes under an `identity` header are refused by their digest. */
async function expectGzipCallingItselfIdentityRefused(): Promise<void> {
  // The header says what the origin chose to say; the bytes are gzip. Nothing
  // in the exchange can tell them apart — the digest can.
  const answers: Record<string, HttpAnswer> = makeLiveDeployAnswers({ [CSS_NAME]: CSS });
  answers[`/_astro/${CSS_NAME}`] = {
    raw: { headers: ["content-type: text/css", "content-encoding: identity"], body: gzipSync(CSS) },
  };
  const live = await serveStandInOrigin(answers);
  const dist = makeDistHolding();
  try {
    const run = await runEntryAsChildProcess(live.url, ["--dist", dist]);
    expect(run.status, run.out).toBe(0);
    expect(listAstroFiles(dist)).toEqual([]);
    expect(run.out).toContain(CSS_NAME);
    // By the digest — the point of the case is that nothing else could have
    // caught it, so the digest is the verdict to assert. See `expectRefusedOver`.
    expectRefusedOver(run.out, `sha256:${hashSha256(CSS)}`, "checking the digest the build recorded");
  } finally { live.close(); }
}

describe("the live site's answers, read over HTTP", () => {
  it("asks the origin for the bytes it is going to write, not a transfer of them", expectIdentityAsked);
  it("carries nothing when the answer arrives encoded, whatever length it declared", expectEncodedAnswerRefused);
  it("carries a hand-framed answer that is whole, so the refusals below are about the bytes",
    expectWholeHandFramedAnswerCarried);
  it("refuses a body the digest list does not describe, when nothing declares a length", expectUndescribedBodyRefused);
  it("refuses a body whose declared length lies low", expectLowDeclaredLengthRefused);
  it("puts a body that arrives in several chunks back together byte for byte", expectChunksReassembled);
  it("the reader refuses a body that declares an encoding, unread", expectReaderRefusesEncoding);
  it("the reader refuses a declared length over the ceiling", expectReaderRefusesDeclaredOverCeiling);
  it("the reader refuses a body counted past the ceiling when nothing declares a length",
    expectReaderRefusesCountedOverCeiling);
  it("the reader refuses a body that ends short of the length it declared", expectReaderRefusesBodyShortOfDeclared);
  it("the reader counts a body's bytes, not its characters, against the ceiling", expectReaderCountsBytesNotCharacters);
  it("the reader refuses an answer with no body that declares a length", expectReaderRefusesBodylessAnswerDeclaringLength);
  it("refuses gzip bytes that call themselves identity", expectGzipCallingItselfIdentityRefused);
});
