// @level presentation
/**
 * The `--lock` and `--clone` options `data:pin` and `data:check` share, read
 * from the command's arguments. It reads, runs and prints nothing.
 */
import { findOptionValue } from "../../find-option-value.mjs";

/** The options from the command's arguments: the lock after `--lock` and the clone after `--clone`, each left out when not given. */
export function parseLockAndCloneOptions(argv) {
  const lockPath = findOptionValue(argv, "--lock");
  const clonePath = findOptionValue(argv, "--clone");
  return {
    ...(lockPath === undefined ? {} : { lockPath }),
    ...(clonePath === undefined ? {} : { clonePath }),
  };
}
