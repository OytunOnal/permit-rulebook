import { describe, expect, it } from "vitest";
import { siteBase } from "../scripts/site-base.mjs";

/**
 * The path the harness drives the site under, read off SITE_URL. A SITE_URL
 * that is no URL must stop the run: read as the root, it drives a site that is
 * not there and every check fails for a reason none of them names.
 */
describe("siteBase", () => {
  it("is empty when SITE_URL is unset", () => {
    expect(siteBase("")).toBe("");
  });

  it("is the subpath, without its trailing slash", () => {
    expect(siteBase("https://oytunonal.github.io/permit-rulebook/")).toBe("/permit-rulebook");
  });

  it("refuses a SITE_URL that is no URL, naming it", () => {
    expect(() => siteBase("permitrulebook.com/permit-rulebook/")).toThrow(/SITE_URL/);
  });
});
