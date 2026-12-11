import { describe, expect, it } from "vitest";
import { findProblems, makeTapReport } from "../scripts/tap-check/tap-check.mjs";

/**
 * The tap check's rule, run on measured screens written here by hand: what
 * fails a screen, as the problems it returns, and the exit code the report
 * makes of them. The measuring itself needs a build and Chrome; nothing here
 * does.
 */

/** A result that compares routes, measured clean on a phone: every control at the floor, one Strip line, and the Steps line it was seeded to draw. */
const CLEAN_RESULT = {
  name: "/ (results, all four countries)",
  kind: "drawn",
  floorPx: 44,
  innerWidth: 390,
  scrollWidth: 390,
  tapMin: "44px",
  controls: 30,
  controlsUnderFloor: [],
  isOverflowing: false,
  stripLineCounts: [1],
  stripLinesStartingWithADot: [],
  requiredControls: ["Steps line"],
  requiredControlCounts: { "Steps line": 2, "More quotes control": 1 },
  isResult: true,
  isAnsweredByNotice: false,
  questionAskedIfAny: null,
};

describe("a measured screen's problems", () => {
  it("a control under the tap floor is one, carrying its height and its words", () => {
    const screen = { ...CLEAN_RESULT, controlsUnderFloor: [{ heightPx: 38, words: "Start over" }] };
    expect(findProblems(screen)).toEqual([{ kind: "under-floor", heightPx: 38, words: "Start over" }]);
  });

  it("a result seeded to draw the Steps line, drawing none, is missing that control", () => {
    const screen = { ...CLEAN_RESULT, requiredControlCounts: { "Steps line": 0, "More quotes control": 1 } };
    expect(findProblems(screen)).toEqual([{ kind: "missing-control", controlName: "Steps line" }]);
  });

  it("a clean screen has none", () => {
    expect(findProblems(CLEAN_RESULT)).toEqual([]);
  });
});

describe("the tap report's exit code", () => {
  it("is 1 when a screen has a problem and 0 when every screen is clean", () => {
    const screenWithControlUnderFloor = { ...CLEAN_RESULT, controlsUnderFloor: [{ heightPx: 38, words: "Start over" }] };
    expect(makeTapReport({ isBuilt: true, viewportWidth: 390, screens: [CLEAN_RESULT, screenWithControlUnderFloor] }).exitCode).toBe(1);
    expect(makeTapReport({ isBuilt: true, viewportWidth: 390, screens: [CLEAN_RESULT, CLEAN_RESULT] }).exitCode).toBe(0);
  });
});
