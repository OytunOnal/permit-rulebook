// @level main
/**
 * The `read-built-commit` subcommand, the deploy's build step: reads the data
 * clone the build checked out, from the folder the step's environment names
 * (`cli-read-built-commit.mjs`), through the `data-lock` module, and returns
 * the report of its HEAD and dataset version. It refuses, before any report
 * exists, a step naming no folder, a HEAD that is not 40 hex (the `data-lock`
 * module's check) and a dataset version of the wrong shape.
 */
import { readCloneHeadAndVersion, CLONE_HEAD_REFUSAL, isDatasetVersion, LockRefusal } from "../../data-lock/data-lock.mjs";
import { RUN_REFUSAL_CONTEXTS } from "../refusal/run-refusals.mjs";
import { parseReadBuiltCommitOptions, makeReadBuiltCommitReport } from "./cli-read-built-commit.mjs";

/**
 * Why the build's read is refused, each a code: no `DATA_DIR` folder, a HEAD
 * not 40 hex, no YYYY.MM.DD dataset version in the data. A reason names the
 * rule, never a value, which is the data's or the step's text.
 */
export const READ_BUILT_COMMIT_REFUSALS = Object.freeze({
  dataDir: "no-data-dir",
  head: CLONE_HEAD_REFUSAL,
  datasetVersion: "data-names-no-dataset-version",
});

/** The data clone's commit and dataset version, read on the process's environment, as its report; it takes no arguments. */
export function runReadBuiltCommit() {
  const { dataDir } = parseReadBuiltCommitOptions(process.env);
  // Unset, the folder would resolve to the working folder, the site's own checkout.
  if (dataDir === "") throw new LockRefusal(READ_BUILT_COMMIT_REFUSALS.dataDir, RUN_REFUSAL_CONTEXTS.buildRead);
  const { sha, datasetVersion } = readCloneHeadAndVersion(dataDir);
  if (!isDatasetVersion(datasetVersion)) throw new LockRefusal(READ_BUILT_COMMIT_REFUSALS.datasetVersion, RUN_REFUSAL_CONTEXTS.buildRead);
  return makeReadBuiltCommitReport({ sha, version: datasetVersion });
}
