import { describe, expect, it } from "vitest";
import { readSiteBase } from "../scripts/read-site-base.mjs";

/**
 * The path the harness drives the site under, read off SITE_URL. A SITE_URL
 * that is no URL must stop the run: read as the root, it drives a site that is
 * not there and every check fails for a reason none of them names.
 */
describe("readSiteBase", () => {
  it("is empty when SITE_URL is unset", () => {
    expect(readSiteBase("")).toBe("");
  });

  it("is the subpath, without its trailing slash", () => {
    expect(readSiteBase("https://oytunonal.github.io/permit-rulebook/")).toBe("/permit-rulebook");
  });

  it("refuses a SITE_URL that is no URL, saying first how to set it and never echoing the value", () => {
    const refused = "permitrulebook.com/permit-rulebook/";
    expect(() => readSiteBase(refused)).toThrow(/^Set SITE_URL /);
    expect(() => readSiteBase(refused)).not.toThrow(refused);
  });
});
