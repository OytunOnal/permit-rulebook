// @level domain
/**
 * The tap check's rule: what fails a measured screen, as data. Each problem
 * is one item, its `kind` and what its report line needs; a screen with none
 * is clean. It reads only the screen `measureTaps` handed over.
 */

/** Whether a drawn screen, named after a result, stopped short of the result screen. */
const isDrawnShortOfResult = (screen) => screen.kind === "drawn" && !screen.isResult;

/** Whether a drawn result compares routes, so draws a Strip, and none was found: only a result a notice answers outright has none. */
const isComparisonWithoutStrip = (screen) => {
  const comparesRoutes = screen.kind === "drawn" && screen.isResult && !screen.isAnsweredByNotice;
  return comparesRoutes && screen.stripLineCounts.length === 0;
};

/** The names of the controls a result was seeded to draw and drew none of, so they went unmeasured. */
const findMissingRequiredControls = (screen) =>
  screen.requiredControls.filter((name) => screen.requiredControlCounts[name] === 0);

/**
 * A measured screen's problems, in the order its report lines them: each
 * control under the floor, a sideways scroll, each Strip line opening on a
 * dot, a drawn screen short of its result, a comparison with no Strip, and
 * each control it was seeded to draw and drew none of.
 */
export function findProblems(screen) {
  return [
    ...screen.controlsUnderFloor.map(({ heightPx, words }) => ({ kind: "under-floor", heightPx, words })),
    ...(screen.isOverflowing ? [{ kind: "overflow", pxPastViewport: screen.scrollWidth - screen.innerWidth }] : []),
    ...screen.stripLinesStartingWithADot.map(({ separator, words }) => ({ kind: "strip-line-opens-on-dot", separator, words })),
    ...(isDrawnShortOfResult(screen) ? [{ kind: "short-of-result", questionAskedIfAny: screen.questionAskedIfAny }] : []),
    ...(isComparisonWithoutStrip(screen) ? [{ kind: "comparison-without-strip" }] : []),
    ...findMissingRequiredControls(screen).map((controlName) => ({ kind: "missing-control", controlName })),
  ];
}
