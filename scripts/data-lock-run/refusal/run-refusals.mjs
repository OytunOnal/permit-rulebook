// @level main
/**
 * The run module's own declared refusals: a command line or a step the lock's
 * rules never see, refused as the `data-lock` module refuses, with a
 * `LockRefusal` naming a reason code of `RUN_REFUSALS`, so the run entry
 * prints them in its one error line, in the words `cli-refusal.mjs` gives.
 */
import { LockRefusal } from "../../data-lock/data-lock.mjs";
import { OptionMissing } from "../../find-option-value.mjs";

/**
 * Why a run is refused before the lock's rules are asked, each a code: no
 * subcommand named, `--lock` or `--clone` with no path, no `GITHUB_OUTPUT`
 * file. A reason names the rule, never a value.
 */
export const RUN_REFUSALS = Object.freeze({
  subcommand: "no-subcommand",
  lockPath: "lock-option-no-path",
  clonePath: "clone-option-no-path",
  stepOutputs: "no-step-outputs-file",
});

/** What the run module refused, by the act refused: a refusal's context code, worded by the CLI before its reason. */
export const RUN_REFUSAL_CONTEXTS = Object.freeze({
  commandLine: "command-line",
  stepOutputs: "step-outputs",
  buildRead: "build-read",
});

/** The reason an option given with no value is refused for, by the option; a Map, since the option is the command line's text. */
const MISSING_OPTION_REFUSALS = new Map([["--lock", RUN_REFUSALS.lockPath], ["--clone", RUN_REFUSALS.clonePath]]);

/**
 * What `readOptions` returns; an `OptionMissing` it throws for an option of
 * `MISSING_OPTION_REFUSALS` is refused as a `LockRefusal` with that option's
 * reason, and any other error is thrown on as it is.
 */
export function readOptionsRefusingMissing(readOptions) {
  try {
    return readOptions();
  } catch (error) {
    const reason = error instanceof OptionMissing ? MISSING_OPTION_REFUSALS.get(error.option) : undefined;
    if (reason === undefined) throw error;
    throw new LockRefusal(reason, RUN_REFUSAL_CONTEXTS.commandLine);
  }
}
