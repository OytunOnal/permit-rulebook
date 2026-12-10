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
 * Every reason this phase leaves an asset behind with, declared once: it
 * judges with them and `scripts/cli-carry-assets.mjs` words them, reaching
 * them through the carry's entry. A problem is `{ reason, ...the values its
 * words need }`, the values named beside each.
 */
export const ATTESTED_REASONS = Object.freeze({
  /** `{ name, why }`, the asset and why the origin gave no answer. */
  unanswered: "asset-unanswered",
  /** `{ name, status }`, the asset and the status it answered. */
  notOk: "asset-not-ok",
  /** `{ name, contentType }`, the asset and the type it answered as, "" for none. */
  notCarriable: "asset-not-carriable",
  /** `{ name, why }`, the asset and why its body could not be read. */
  bodyUnread: "asset-body-unread",
  /** `{ name }`, the asset that answered 200 with no bytes. */
  emptyBody: "asset-empty-body",
  /** `{ name, byteCount, digest, recordedDigest }`, the bytes' count and digest, and the digest the list recorded. */
  digestMismatch: "asset-digest-mismatch",
  /** `{ name, error }`, the asset and what the build directory threw on its write. */
  unwritable: "asset-unwritable",
  /** `{ names, ceiling }`, the names not asked for once the run had asked its ceiling. */
  pastCeiling: "assets-past-ceiling",
  /** `{ names, budgetMs }`, the names not asked for once the run's budget was spent. */
  pastBudget: "assets-past-budget",
});

/**
 * The phase that carries: every name the live `page` needs and `digests`
 * attests to, fetched, checked and written into the build's `_astro/` (named
 * only, under `dryRun`). Returns what it carried, and in `problems` why each one
 * left behind was, as `ATTESTED_REASONS`' problems. The ceiling counts what was
 * asked of the origin, not the wins.
 */
export async function carryAttestedAssets(page, digests, run) {
  const carried = [];
  const problems = [];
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
    if (!asset.ok) { problems.push({ ...asset.problem, name }); continue; }
    if (!run.dryRun) {
      try {
        run.buildDirectory.writeCarriedAsset(name, asset.bytes);
      } catch (error) {
        problems.push({ reason: ATTESTED_REASONS.unwritable, name, error });
        continue;
      }
    }
    carried.push({ name, bytes: asset.bytes.length, sha256: asset.digest });
  }
  // One each, however many names are behind them.
  if (overCeiling.length) problems.push({ reason: ATTESTED_REASONS.pastCeiling, names: overCeiling, ceiling: MAX_ASSETS });
  if (overBudget.length) problems.push({ reason: ATTESTED_REASONS.pastBudget, names: overBudget, budgetMs: run.budgetMs });
  return { carried, problems };
}

/**
 * The bytes the origin answers at `url`, once its status, its type, its length
 * and its digest have all passed, with that digest — or, in `problem`, the
 * reason they did not and the values it was decided on.
 *
 * A 0-byte file would publish a 200 that answers nothing under a name the
 * deploy swears by — the defect this step exists to fix, with no console error
 * to find it by. It is refused before it is even hashed.
 */
async function attestedAssetOf(url, recordedDigest, answerWithinBudget) {
  const refused = (problem) => ({ ok: false, problem });
  const asset = await answerWithinBudget(url, MAX_ASSET_BYTES);
  if (!asset.ok) return refused({ reason: ATTESTED_REASONS.unanswered, why: asset.why });
  if (asset.status !== 200) return refused({ reason: ATTESTED_REASONS.notOk, status: asset.status });
  const type = asset.contentType.split(";")[0].trim().toLowerCase();
  if (!CARRIABLE.test(type)) return refused({ reason: ATTESTED_REASONS.notCarriable, contentType: type });
  const body = await asset.readBody();
  if (!body.ok) return refused({ reason: ATTESTED_REASONS.bodyUnread, why: body.why });
  if (body.bytes.length === 0) return refused({ reason: ATTESTED_REASONS.emptyBody });
  const digest = digestOf(body.bytes);
  if (digest !== recordedDigest)
    return refused({ reason: ATTESTED_REASONS.digestMismatch, byteCount: body.bytes.length, digest, recordedDigest });
  return { ok: true, bytes: body.bytes, digest };
}
