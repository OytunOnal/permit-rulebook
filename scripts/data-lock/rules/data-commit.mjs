// @level domain
/**
 * Which data commit a deploy run builds, and the folder it checks the data
 * out into: chosen once, in the workflow's `data-commit` job, and handed on.
 *
 * A push, a pull request or a manual run builds the lock's commit: rerunning
 * a green deploy rebuilds what deployed, and no data commit can break a
 * deploy that changed nothing on the site. The schedule and the data watch's
 * dispatch exist to build the newest data, so their first attempt builds the
 * data master's newest commit or the dispatch's payload, and the pin job
 * writes into the lock whatever that run deployed. A full rerun keeps its
 * event's name, so it chooses again here and builds the lock's commit; a
 * rerun of the failed jobs does not choose again, and keeps the first
 * attempt's commit.
 *
 * Every value it returns comes from a file a pull request may change or from
 * an event's payload, and each becomes a step output, where a second line
 * would be a second output: each is checked for its shape before it is
 * returned, and a value of the wrong shape is refused with a reason from
 * `CHOOSE_COMMIT_REFUSALS`, never echoed.
 */
import { LockRefusal, REFUSAL_CONTEXTS } from "./lock-refusal.mjs";
import { isFullSha, LOCKED_SHA_REFUSAL, readLockedSha } from "./lock-text.mjs";

/** A data folder the build may check out into and work in: the shape the manifest's folder has always had. */
const PLAIN_FOLDER = /^[a-z0-9-]+$/;

/**
 * Why no data commit is chosen, by the value of the wrong shape, each a code:
 * a manifest naming no plain data folder, a lock naming no single 40-hex sha,
 * a chosen commit not 40 hex. A refusal names the rule, never the value.
 */
export const CHOOSE_COMMIT_REFUSALS = Object.freeze({
  dataFolder: "data-folder-not-plain",
  lock: LOCKED_SHA_REFUSAL,
  chosenCommit: "chosen-commit-not-a-sha",
});

/** The folder the data is checked out into: the last part of the manifest's path for the data package, refused unless a plain name. */
function nameDataFolder(dependencyPath) {
  // The last part of a `/`-separated path, as posix's basename reads it, kept here so this domain file imports nothing outside.
  const folder = dependencyPath.replace(/\/+$/, "").split("/").pop() ?? "";
  if (!PLAIN_FOLDER.test(folder)) throw new LockRefusal(CHOOSE_COMMIT_REFUSALS.dataFolder, REFUSAL_CONTEXTS.chosenCommit);
  return folder;
}

/** The commit a run of `eventName`, attempt `runAttempt`, builds; the newest master is asked only when it is the one. */
function chooseSha({ eventName, runAttempt, payloadSha }, lockedSha, askNewestMasterSha) {
  if (runAttempt !== "1") return lockedSha;
  if (eventName === "schedule") return askNewestMasterSha();
  if (eventName === "repository_dispatch") return payloadSha;
  return lockedSha;
}

/**
 * The data a run builds: `dir`, the folder it checks the data out into;
 * `locked`, the lock's commit; `sha`, the commit it builds. It refuses, before
 * returning any, a manifest folder that is not a plain name, a lock that does
 * not name one 40-hex sha, and a chosen commit that is not 40 hex.
 * @param {{ dependencyPath: string, lockText: string, eventName: string, runAttempt: string, payloadSha: string }} run
 * @param {() => string} askNewestMasterSha asks the data master's newest commit; called only on a schedule's first attempt
 * @returns {{ dir: string, locked: string, sha: string }}
 */
export function decideDataCommit(run, askNewestMasterSha) {
  const dir = nameDataFolder(run.dependencyPath);
  const locked = readLockedSha(run.lockText);
  const sha = chooseSha(run, locked, askNewestMasterSha);
  if (!isFullSha(sha)) throw new LockRefusal(CHOOSE_COMMIT_REFUSALS.chosenCommit, REFUSAL_CONTEXTS.chosenCommit);
  return { dir, locked, sha };
}
