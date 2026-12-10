// @level presentation
import { boundedList, oneLine, wordForCount } from "./log-wording.mjs";

/**
 * What the step says about one run, each line through `oneLine`: what it
 * carried, what it could not, the counted line, and the verdict on `outcome`
 * (`carry-assets/outcome/outcome.mjs`'s, where when it ends quiet is decided).
 *
 * Anything but nothing to do is a `::warning::` on the run summary, as the
 * IndexNow step already uses for "nothing sent", and each says which it is.
 * The failed digest publish is annotated where it happens, in the flow's
 * `digestListLines`.
 *
 * The record's `declined` and the outcome's `unserved` arrive worded by the
 * carry (`carry-assets/outcome/declined-lines.mjs`): each declined reference
 * as its line, each unserved one as it is shown.
 */
export function logLinesOf(record, outcome, { dryRun }) {
  const lines = [];
  for (const { name, bytes, sha256 } of record.carried) {
    lines.push(oneLine(`${dryRun ? "would carry" : "carried"} ${name}  ${bytes} bytes  sha256:${sha256}`));
  }
  for (const declined of record.declined) lines.push(oneLine(`could not carry ${declined}`));
  for (const problem of record.problems) lines.push(oneLine(`could not carry ${problem}`));
  // Where the page came from, and only ever the parse: `where` is `from` — set
  // the moment `new URL` succeeds — whenever there is one, so this names a host
  // exactly when a request was built for one. With no parse there is no
  // address to report, so what is printed is the phrase the bail that ended
  // the run chose for itself; the lines above have already said why.
  lines.push(oneLine(
    `${record.carried.length} asset(s) ${dryRun ? "would be carried" : "carried"} `
    + `from ${record.where}, `
    + `${record.alreadyBuilt.length} already in this build, ${record.declined.length + record.problems.length} left behind`,
  ));
  return [...lines, ...verdictLinesOf(outcome)];
}

/** The annotations that say which of the three outcomes happened; none on the quiet one. */
function verdictLinesOf(outcome) {
  if (outcome.kind === "nothing to do") return [];
  if (outcome.kind === "could not look") {
    return [oneLine(
      "::warning::could not read the live page, so this deploy does not know whether a reader holding it"
      + ` still finds its assets: ${outcome.why ?? "no reason was given"}`,
    )];
  }
  const { noReferenceMatched, lacking, unserved } = outcome;
  const lines = [];
  if (noReferenceMatched) {
    lines.push(oneLine(
      "::warning::the live page answered 200 and references none of this deploy's assets"
      + " — every page of ours that is cached names them, so nothing here was checked against a page this site published",
    ));
  }
  if (lacking.length) {
    lines.push(oneLine(
      `::warning::the live page references ${boundedList(lacking)}, which this build does not have`
      + ` — a reader holding that page asks for ${wordForCount(lacking.length, "it", "them")} and gets a 404`,
    ));
  }
  if (unserved.length) {
    const count = unserved.length;
    lines.push(oneLine(
      `::warning::the live page references ${boundedList(unserved)}, which ${wordForCount(count, "does", "do")} not resolve to this deploy's assets`
      + ` — a reader holding that page asks for ${wordForCount(count, "that URL", "those URLs")} and gets a 404, and this step does not carry ${wordForCount(count, "it", "them")}`,
    ));
  }
  return lines;
}
