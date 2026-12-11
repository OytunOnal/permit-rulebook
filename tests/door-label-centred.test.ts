import { describe, expect, it } from "vitest";
import { DESK, type PageOnSite } from "../scripts/browser/browser.mjs";
import { skipReason, warnNotWalked, walkBuiltSite } from "./browser-walk.js";
import { CARD_DOOR, openOnAFullCard, sayResultsWhere } from "./reader-pages.js";

/**
 * A full result card's door ("Read the rules of this route") is a box of the
 * tap's height whose label sits in its vertical middle, by the padding and
 * line height of `.route-link` (#401, rulings 24 and 28).
 */

/** How far, in px, the label's middle may sit from the box's and still read as centred. */
const CENTRING_TOLERANCE = 2;

/** Reads, in the page, the door `doorSelector` finds, its box and its label's lines: the box's top,
 * height and the tap height it is held to, and the top of the label's first
 * line and the bottom of its last, from a Range over each of its text nodes.
 * Null where the page draws no door. */
function readDoorLaidOutInPage(doorSelector: string): string {
  const door = document.querySelector(doorSelector);
  if (!door) return "null";
  const box = door.getBoundingClientRect();
  const rects: DOMRect[] = [];
  const texts = document.createTreeWalker(door, NodeFilter.SHOW_TEXT);
  for (let text = texts.nextNode(); text; text = texts.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(text);
    rects.push(...[...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0));
  }
  return JSON.stringify({
    label: (door.textContent ?? "").trim(),
    boxTop: box.top, boxHeight: box.height, tapMin: parseFloat(getComputedStyle(door).minHeight),
    lines: rects.length,
    textTop: Math.min(...rects.map((r) => r.top)), textBottom: Math.max(...rects.map((r) => r.bottom)),
  });
}

/** A door as `readDoorLaidOutInPage` reads it, with the results it was read on. */
interface DoorLaidOut {
  where: string;
  label: string;
  boxTop: number;
  boxHeight: number;
  tapMin: number;
  lines: number;
  textTop: number;
  textBottom: number;
}

/** Opens a full card's door and reads it at rest, with the results it is on. */
async function readDoorLaidOut(site: PageOnSite): Promise<DoorLaidOut> {
  const walk = await openOnAFullCard(site, CARD_DOOR);
  await site.page.waitUntilAtRest();
  return { where: sayResultsWhere(walk), ...(JSON.parse(await site.page.evaluate(`(${readDoorLaidOutInPage})(${JSON.stringify(CARD_DOOR)})`)) as Omit<DoorLaidOut, "where">) };
}

const notWalked = skipReason();
if (notWalked) warnNotWalked("the door's label on a full card", notWalked);

describe.skipIf(notWalked !== null)("every screen the module draws", () => {
  it("sets a full result card's door's label in the vertical middle of its box of the tap's height, at the desk", async () => {
    const door = await walkBuiltSite(readDoorLaidOut, DESK);
    expect(door.lines, `precondition, ${door.where}: the door's label is read`).toBeGreaterThan(0);
    expect(door.tapMin, `precondition, ${door.where}: the door is held to a tap height`).toBeGreaterThan(0);
    expect(Math.abs(door.boxHeight - door.tapMin),
      `precondition, ${door.where}: the door's box is ${door.boxHeight.toFixed(2)} px tall, the tap height ${door.tapMin.toFixed(2)} px`)
      .toBeLessThan(0.5);
    const labelMiddle = (door.textTop + door.textBottom) / 2 - door.boxTop;
    expect(Math.abs(labelMiddle - door.boxHeight / 2),
      `${door.where}, "${door.label}": its label's middle is ${labelMiddle.toFixed(2)} px down a ${door.boxHeight.toFixed(2)} px box`)
      .toBeLessThanOrEqual(CENTRING_TOLERANCE);
  }, 600000);
});
