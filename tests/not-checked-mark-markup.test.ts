import { describe, expect, it } from "vitest";
import { resolveSiteUrl } from "../src/lib/site.js";
import { marksOn, situationScreen, writtenStateOf } from "./situation-marks.js";

/**
 * The not-checked mark's markup as question 2 draws it, whole, and the
 * written state's door to the same page: the guard the mark's data shape
 * stands under (ruling 19).
 */
describe("s19 — the interview knows which situations a destination's scored routes ask", () => {
  it("the mark's markup on question 2, whole, and the written state's door to the same page (guard, ruling 19)", () => {
    expect(marksOn(situationScreen("fr")).research).toBe(
      "Not checked for France yet — Talent — researcher (chercheur) is quoted, not checked: "
      + `<a href="${resolveSiteUrl("/france/talent-researcher")}">read it here</a>.`,
    );
    expect(writtenStateOf({ destination: "fr", situation: "research" })?.door?.href).toBe(resolveSiteUrl("/france/talent-researcher"));
  });
});
