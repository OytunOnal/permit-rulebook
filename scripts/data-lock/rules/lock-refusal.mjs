// @level domain
/**
 * A refusal of the lock's rules: a value of the wrong shape, named by the
 * declared code of the rule it breaks, never by the value itself. Its kind,
 * not its text, tells a caller it is a refusal and not a bug; its words are
 * the run module's CLI's (`scripts/data-lock-run/refusal/cli-refusal.mjs`).
 */

/** What the lock's rules refused, by the act refused: a refusal's context code, worded by the CLI before its reason. */
export const REFUSAL_CONTEXTS = Object.freeze({
  chosenCommit: "chosen-commit",
  builtCommit: "built-commit",
  lockedCommit: "locked-commit",
  pinnedLock: "pinned-lock",
});

/**
 * An error that is a declared refusal: `reason` is a code of one of the
 * declared sets, `context` the code of what was refused. Its message is the
 * two codes alone.
 */
export class LockRefusal extends Error {
  constructor(reason, context) {
    super(context === undefined ? reason : `${context}: ${reason}`);
    this.name = "LockRefusal";
    this.reason = reason;
    this.context = context;
  }
}
