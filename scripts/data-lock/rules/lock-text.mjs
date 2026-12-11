// @level domain
/**
 * The lock's text: its `sha=` line, the data commit the site is built
 * against, and its `dataset_version=` line, the version that commit carried.
 * It reads and writes text only; the lock's file is `lock-file.mjs`'s.
 */
import { LockRefusal, REFUSAL_CONTEXTS } from "./lock-refusal.mjs";

/**
 * The values of `lockText`'s lines that start with `key=`, in order, each the
 * rest of its line: the one reader of a lock's `key=` line. `key` is one of
 * the lock's own keys, never outside text.
 */
function readKeyLineValues(lockText, key) {
  return [...lockText.matchAll(new RegExp(`^${key}=(.*)$`, "gm"))].map((match) => match[1]);
}

/** A full commit sha, the only form a lock names. */
const FULL_SHA = /^[0-9a-f]{40}$/;

/** Whether `value` is a full commit sha, 40 lower-case hex characters: the sha-shape check every rule of the module asks. */
export function isFullSha(value) {
  return FULL_SHA.test(value);
}

/** Why a data clone's HEAD is refused, its code: the HEAD is no commit of 40 lower-case hex. It names the rule, never the value. */
export const CLONE_HEAD_REFUSAL = "clone-head-not-a-sha";

/** `head`, a data clone's HEAD, checked: it refuses any but a full commit sha, the only form a lock names (a sha256 repository's is 64). */
export function checkCloneHead(head) {
  if (!isFullSha(head)) throw new LockRefusal(CLONE_HEAD_REFUSAL, REFUSAL_CONTEXTS.builtCommit);
  return head;
}

/** A dataset version, the only form a lock names: the data's dataset file stamps its day as YYYY.MM.DD. */
const DATASET_VERSION = /^[0-9]{4}\.[0-9]{2}\.[0-9]{2}$/;

/** Whether `value` is a dataset version, a string of the form YYYY.MM.DD: the version-shape check every reader of a version asks. */
export function isDatasetVersion(value) {
  return typeof value === "string" && DATASET_VERSION.test(value);
}

/** What the lock's text says: its sha and its dataset version, each its first non-empty line's value, trimmed, or "" when it has none. */
export function parseLock(text) {
  const readValue = (key) => readKeyLineValues(text, key).find((found) => found !== "")?.trim() ?? "";
  return { sha: readValue("sha"), datasetVersion: readValue("dataset_version") };
}

/** Why a lock's sha is refused, its code: the lock names no single 40-hex sha. It names the rule, never the value, which is a stranger's text. */
export const LOCKED_SHA_REFUSAL = "lock-names-no-single-sha";

/**
 * The lock's one sha, checked: it refuses a lock whose `sha=` lines are not
 * exactly one, naming a full commit sha as it stands, since a second line
 * would hand on a second value.
 */
export function readLockedSha(text) {
  const shas = readKeyLineValues(text, "sha");
  if (shas.length !== 1 || !isFullSha(shas[0])) throw new LockRefusal(LOCKED_SHA_REFUSAL, REFUSAL_CONTEXTS.lockedCommit);
  return shas[0];
}

/**
 * Why a pinned lock is refused, by the value of the wrong shape, each a
 * code: a commit not 40 lower-case hex, a dataset version not YYYY.MM.DD, a
 * lock without exactly one `sha=` and one `dataset_version=` line. A refusal
 * names the rule, never the value: the value is a stranger's text.
 */
export const PIN_REFUSALS = Object.freeze({
  commit: "pinned-commit-not-a-sha",
  datasetVersion: "pinned-version-not-a-dataset-version",
  lock: "lock-lines-not-one-each",
});

/** Whether `lockText` holds exactly one of each line pinning writes over, a `sha=` line and a `dataset_version=` line. */
const hasOneOfEachLockLine = (lockText) =>
  readKeyLineValues(lockText, "sha").length === 1 && readKeyLineValues(lockText, "dataset_version").length === 1;

/**
 * `lockText` with its `sha=` line naming `sha` and its `dataset_version=` line
 * naming `datasetVersion`; every other line kept. It refuses a `sha` not 40
 * lower-case hex, a `datasetVersion` not YYYY.MM.DD, and a lock without
 * exactly one of each line: a missing line could not be pinned, a second
 * one would keep its old value beside the written one. So no lock of the
 * wrong shape is written.
 */
export function pinLockText(lockText, { sha, datasetVersion }) {
  if (!isFullSha(sha)) throw new LockRefusal(PIN_REFUSALS.commit, REFUSAL_CONTEXTS.pinnedLock);
  if (!isDatasetVersion(datasetVersion)) throw new LockRefusal(PIN_REFUSALS.datasetVersion, REFUSAL_CONTEXTS.pinnedLock);
  if (!hasOneOfEachLockLine(lockText)) throw new LockRefusal(PIN_REFUSALS.lock, REFUSAL_CONTEXTS.pinnedLock);
  return lockText
    .replace(/^sha=.*$/m, `sha=${sha}`)
    .replace(/^dataset_version=.*$/m, `dataset_version=${datasetVersion}`);
}
