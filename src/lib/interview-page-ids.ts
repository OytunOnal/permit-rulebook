// @level presentation
/**
 * The interview page's element ids, each written once: the page's markup, the
 * drawing, the country search and the first paint's covers all name them from
 * here. It imports nothing, so the client bundle carries only these strings.
 * The stamp's ids are the identity's (`identity.ts`).
 */

/** Every id the interview page's own markup carries, by the part it names. */
export const INTERVIEW_PAGE_IDS = {
  // The masthead.
  headline: "headline",
  subline: "subline",
  // The page around the box.
  stepsLine: "steps-line",
  app: "app",
  main: "main",
  /** The screen's one live region. */
  status: "cstatus",
  // The ledger.
  ledger: "decl",
  ledgerList: "decl-list",
  ledgerCount: "decl-count",
  ledgerSetAside: "decl-set-aside",
  ledgerSetAsideFolded: "decl-set-aside-folded",
  restart: "restart",
} as const;
