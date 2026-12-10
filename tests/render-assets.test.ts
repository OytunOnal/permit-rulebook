import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderAssets } from "../scripts/render-assets.mjs";

/**
 * A render whose Chrome fails leaves no page folder behind in the temp folder.
 * Node itself stands in for a Chrome that fails: it refuses `--headless`.
 */

/** The folder a render in this process lays its pages in. */
const PAGE_FOLDER = join(tmpdir(), `permit-rulebook-assets-${process.pid}`);

const saved = { CHROME_PATH: process.env.CHROME_PATH };
let outDir = "";

beforeEach(() => {
  outDir = mkdtempSync(join(tmpdir(), "permit-rulebook-render-"));
  process.env.CHROME_PATH = process.execPath;
});

afterEach(() => {
  if (saved.CHROME_PATH === undefined) delete process.env.CHROME_PATH;
  else process.env.CHROME_PATH = saved.CHROME_PATH;
  rmSync(outDir, { recursive: true, force: true });
  rmSync(PAGE_FOLDER, { recursive: true, force: true });
});

describe("a render whose Chrome fails", () => {
  it("throws and leaves no page folder behind", () => {
    expect(existsSync(PAGE_FOLDER), `${PAGE_FOLDER} is there before the render`).toBe(false);
    expect(() => renderAssets({ facts: {}, cardHtml: "", cardSize: { width: 1200, height: 630 }, outDir })).toThrow();
    expect(existsSync(PAGE_FOLDER)).toBe(false);
  });
});
