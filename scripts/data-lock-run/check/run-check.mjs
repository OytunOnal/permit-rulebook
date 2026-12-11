// @level main
/**
 * The `check` subcommand, `npm run data:check`, the green's first step: reads
 * the lock and the data clone to check with `lock-and-clone-options.mjs`, asks the
 * `data-lock` module how the clone falls short of the lock, and returns the
 * report `cli-data-check.mjs` makes of it.
 */
import { findCloneShortfall, readLockAndClone } from "../../data-lock/data-lock.mjs";
import { optionsRefusingMissing } from "../refusal/run-refusals.mjs";
import { lockAndCloneOptionsOf } from "../options/lock-and-clone-options.mjs";
import { dataCheckReportOf } from "./cli-data-check.mjs";

/** The check run on the arguments after `check`, as its report; an option with no value is refused as `optionsRefusingMissing` says. */
export function runCheck(argv) {
  const lockAndClone = readLockAndClone(optionsRefusingMissing(() => lockAndCloneOptionsOf(argv)));
  return dataCheckReportOf(lockAndClone, findCloneShortfall(lockAndClone));
}
