// @level presentation
/**
 * `npm run data:pin`'s report line of what `pinData` in the `data-lock` module
 * returned; its options are read by `lock-and-clone-options.mjs`. It reads,
 * runs and prints nothing; `run-pin.mjs` returns what it makes.
 *
 *   npm run data:pin [-- --lock <path>] [-- --clone <path>]
 *
 * `--lock` names another lock file to write, which must exist already;
 * `--clone` another data clone to read. With neither, the site's own data
 * clone is pinned into its own lock.
 */
/** What the command prints to stdout, one JSON line, and the code it exits with: always 0. */
export function makePinReport(pinned) {
  const msg = pinned.previousSha === pinned.sha ? "data.lock already at this commit" : "data.lock updated";
  return {
    out: [JSON.stringify({ level: "info", msg, was: pinned.previousSha, now: pinned.sha, dataset_version: pinned.datasetVersion })],
    exitCode: 0,
  };
}
