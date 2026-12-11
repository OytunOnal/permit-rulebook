// @level main
/**
 * The `pin-built` subcommand, the pin job's write step, `pinned`: reads the built commit
 * and dataset version from the step's environment (`cli-pin-built.mjs`),
 * writes them into the lock of the site in the working folder through the
 * `data-lock` module, and returns the report of what it wrote. It refuses,
 * before the lock is written and before any report exists, a commit or a
 * version of the wrong shape. It never commits or pushes: the step after it
 * does, in shell.
 */
import { PIN_REFUSALS, pinBuiltCommit } from "../../data-lock/data-lock.mjs";
import { parsePinBuiltOptions, makePinBuiltReport } from "./lib/cli-pin-built.mjs";

/** Why the deploy's write of the lock is refused: the reasons a pinned lock is refused for, a value unset by the workflow included, since "" has neither shape. */
export const PIN_BUILT_REFUSALS = PIN_REFUSALS;

/** The built commit and version written into the lock on the process's environment, as its report; it takes no arguments. */
export function runPinBuilt() {
  return makePinBuiltReport(pinBuiltCommit(parsePinBuiltOptions(process.env)));
}
