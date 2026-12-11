// @level main
/**
 * The `check` subcommand, `npm run data:check`, the green's first step: reads
 * the lock and the data clone to check with `lock-and-clone-options.mjs`, asks the
 * `data-lock` module how the clone falls short of the lock, and returns the
 * report `cli-data-check.mjs` makes of it.
 */
import { findCloneShortfall, readLockAndClone } from "../../data-lock/data-lock.mjs";
import { readOptionsRefusingMissing } from "../refusal/run-refusals.mjs";
import { parseLockAndCloneOptions } from "../options/lock-and-clone-options.mjs";
import { makeDataCheckReport } from "./cli-data-check.mjs";

/** The check run on the arguments after `check`, as its report; an option with no value is refused as `readOptionsRefusingMissing` says. */
export function runCheck(argv) {
  const lockAndClone = readLockAndClone(readOptionsRefusingMissing(() => parseLockAndCloneOptions(argv)));
  return makeDataCheckReport(lockAndClone, findCloneShortfall(lockAndClone));
}
