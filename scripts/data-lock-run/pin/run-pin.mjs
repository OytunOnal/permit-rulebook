// @level main
/**
 * The `pin` subcommand, `npm run data:pin`: reads the lock to write with
 * `lock-and-clone-options.mjs`, pins it through the `data-lock` module, and returns the
 * report `cli-data-pin.mjs` makes of it.
 */
import { pinData } from "../../data-lock/data-lock.mjs";
import { readOptionsRefusingMissing } from "../refusal/run-refusals.mjs";
import { parseLockAndCloneOptions } from "../options/lock-and-clone-options.mjs";
import { makePinReport } from "./cli-data-pin.mjs";

/** `data:pin` run on the arguments after `pin`, as its report; an option with no value is refused as `readOptionsRefusingMissing` says. */
export function runPin(argv) {
  return makePinReport(pinData(readOptionsRefusingMissing(() => parseLockAndCloneOptions(argv))));
}
