// @level application
import { digestOf } from "../generation/digest-list.mjs";
import { MAX_ASSETS, MAX_ASSET_BYTES } from "./ceilings.mjs";

/**
 * What may be written into `dist/_astro/`. A host that has lost a file answers
 * `200` with an HTML page saying so — writing that over a stylesheet would
 * break the very deploy this step exists to save.
 */
const CARRIABLE = /^(?:text\/css|text\/javascript|application\/javascript|application\/ecmascript|text\/ecmascript)$/;

/**
 * Why an asset was left behind: a declared reason and the values it was
 * decided on. The words are `outcome/outcome-lines.mjs`'s `leftBehindProblemOf`.
 *
 * @typedef {{ reason: "unanswered", name: string, why: string }
 *   | { reason: "status", name: string, status: number }
 *   | { reason: "type", name: string, contentType: string }
 *   | { reason: "body-unread", name: string, why: string }
 *   | { reason: "empty-body", name: string }
 *   | { reason: "digest", name: string, byteCount: number, digest: string, recordedDigest: string }
 *   | { reason: "unwritable", name: string, error: unknown }
 *   | { reason: "over-ceiling", names: string[], ceiling: number }
 *   | { reason: "over-budget", names: string[], budgetMs: number }} LeftBehind
 */

/**
 * The phase that carries: every name the live `page` needs and `digests`
 * attests to, fetched, checked and written into the build's `_astro/` (named
 * only, under `dryRun`). Returns what it carried, and in `leftBehind` why each
 * one left behind was. The ceiling counts what was asked of the origin, not the
 * wins.
 *
 * @returns {Promise<{ carried: { name: string, bytes: number, sha256: string }[], leftBehind: LeftBehind[] }>}
 */
export async function carryAttestedAssets(page, digests, run) {
  const carried = [];
  const leftBehind = [];
  let asked = 0;
  const overCeiling = [];
  const overBudget = [];
  for (const name of page.needed.filter((name) => digests.has(name))) {
    if (asked >= MAX_ASSETS) { overCeiling.push(name); continue; }
    if (run.deadline - run.now() <= 0) { overBudget.push(name); continue; }
    asked += 1;
    // Built here, from the origin this run was given — never from the ref.
    const url = new URL(`_astro/${name}`, page.from).href;
    const asset = await attestedAssetOf(url, digests.get(name), run.answerWithinBudget);
    if (!asset.ok) { leftBehind.push({ name, ...asset.refusal }); continue; }
    if (!run.dryRun) {
      try {
        run.buildDirectory.writeCarriedAsset(name, asset.bytes);
      } catch (error) {
        leftBehind.push({ reason: "unwritable", name, error });
        continue;
      }
    }
    carried.push({ name, bytes: asset.bytes.length, sha256: asset.digest });
  }
  // One each, however many names are behind them.
  if (overCeiling.length) leftBehind.push({ reason: "over-ceiling", names: overCeiling, ceiling: MAX_ASSETS });
  if (overBudget.length) leftBehind.push({ reason: "over-budget", names: overBudget, budgetMs: run.budgetMs });
  return { carried, leftBehind };
}

/**
 * The bytes the origin answers at `url`, once its status, its type, its length
 * and its digest have all passed, with that digest — or, in `refusal`, the
 * reason they did not and the values it was decided on.
 *
 * A 0-byte file would publish a 200 that answers nothing under a name the
 * deploy swears by — the defect this step exists to fix, with no console error
 * to find it by. It is refused before it is even hashed.
 */
async function attestedAssetOf(url, recordedDigest, answerWithinBudget) {
  const asset = await answerWithinBudget(url, MAX_ASSET_BYTES);
  if (!asset.ok) return { ok: false, refusal: { reason: "unanswered", why: asset.why } };
  if (asset.status !== 200) return { ok: false, refusal: { reason: "status", status: asset.status } };
  const type = asset.contentType.split(";")[0].trim().toLowerCase();
  if (!CARRIABLE.test(type)) return { ok: false, refusal: { reason: "type", contentType: type } };
  const body = await asset.readBody();
  if (!body.ok) return { ok: false, refusal: { reason: "body-unread", why: body.why } };
  if (body.bytes.length === 0) return { ok: false, refusal: { reason: "empty-body" } };
  const digest = digestOf(body.bytes);
  if (digest !== recordedDigest)
    return { ok: false, refusal: { reason: "digest", byteCount: body.bytes.length, digest, recordedDigest } };
  return { ok: true, bytes: body.bytes, digest };
}
