// @level infrastructure
/** The six in-page probes `measure-taps.mjs` hands to `readInPage`. */

// The six functions below run in the page, not here: `readInPage` carries their
// source text into it, so each reads nothing from this module but its arguments.

/** An element's words on one line, cut to `cap` characters (all of them without one). */
export function readTextInPage(el, cap) {
  return (el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, cap);
}

/** The width the page laid out at, the width it scrolls to, and the tap token as the stylesheet declares it. */
export function measureWidthsInPage() {
  return {
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    tapMin: getComputedStyle(document.documentElement).getPropertyValue("--tap-min").trim(),
  };
}

/** How many controls the screen shows, and each one shorter than `floor`: its height in whole px and its words,
 * read by `readText`. */
export function measureControlsInPage(floor, readText) {
  const controlsUnderFloor = [];
  let controls = 0;
  for (const el of document.querySelectorAll("a, button, summary, input, select, [role='button'], [role='option']")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    controls++;
    // Half a pixel of slack: a box laid at fractional pixels a hair under the floor reaches it on screen.
    // 34 characters name the control on its failure line; the rest of a long label adds nothing.
    if (r.height + 0.5 < floor) controlsUnderFloor.push({ heightPx: Math.round(r.height), words: readText(el, 34) });
  }
  return { controls, controlsUnderFloor };
}

/**
 * How many lines each Strip on screen takes, and each line that opens on a
 * separator. The Strip wraps between its parts. A part that starts a line
 * below the first, its left edge at the Strip's own, must not have a
 * separator drawn in front of it: a line that opens on a dot reads as a stray
 * mark. Each such line is its separator and its part's words, read by
 * `readText`.
 */
export function measureStripLinesInPage(readText) {
  const stripLineCounts = [];
  const stripLinesStartingWithADot = [];
  for (const strip of document.querySelectorAll(".strip")) {
    const stripBox = strip.getBoundingClientRect();
    if (stripBox.width === 0 && stripBox.height === 0) continue;
    const parts = [...strip.children].map((part) => ({ part, box: part.getBoundingClientRect() }));
    if (parts.length === 0) continue;
    const firstLineTop = Math.min(...parts.map(({ box }) => box.top));
    let lineCount = 1;
    for (const { part, box } of parts) {
      // 1 px either way: boxes laid at fractional pixels round apart by up to
      // one, which is neither a different edge nor a different line.
      const isLineStart = Math.abs(box.left - stripBox.left) <= 1 && box.top > firstLineTop + 1;
      if (!isLineStart) continue;
      lineCount++;
      const beforeContent = getComputedStyle(part, "::before").content;
      const drawsSeparatorInFront = beforeContent !== "none" && beforeContent !== "normal" && beforeContent !== '""';
      // 34 characters, as for a control: enough to name the part on its failure line.
      if (drawsSeparatorInFront) stripLinesStartingWithADot.push({ separator: beforeContent, words: readText(part, 34) });
    }
    stripLineCounts.push(lineCount);
  }
  return { stripLineCounts, stripLinesStartingWithADot };
}

/** How many of each control a seed can require are on screen, by its name,
 * from `selectorsByName`; each a control the floor above already measures. */
export function countRequiredControlsInPage(selectorsByName) {
  const counts = {};
  for (const [name, selector] of Object.entries(selectorsByName)) counts[name] = document.querySelectorAll(selector).length;
  return { requiredControlCounts: counts };
}

/**
 * Whether the screen draws a notice, and whether it draws the feedback line.
 * A result a notice answers outright draws its notices and no body under
 * them; every result that compares routes ends its body on the feedback line.
 */
export function readResultBodyInPage() {
  return {
    drawsNotice: document.querySelector("#main article.notice") !== null,
    drawsFeedbackLine: document.querySelector("#main p.say") !== null,
  };
}
