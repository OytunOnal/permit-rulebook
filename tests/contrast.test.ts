import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { readText } from "./read-text.js";

/**
 * Body text must clear WCAG AA (4.5:1) on every ground it is set on, the
 * lighter `--color-hold` and `--color-muted` included: `--color-hold` sets the
 * disclosure that stops a reader over-reading "criteria met" ("Also required —
 * not checked here:"). The tokens are read from the stylesheet, so lightening
 * one below the line fails here rather than in front of a reader.
 */

const tokens = readText(fileURLToPath(new URL("../tokens.css", import.meta.url)));

const readTokenValue = (name: string): string => {
  const found = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(tokens);
  expect(found, `--${name} is not a six-digit hex in tokens.css`).toBeTruthy();
  return found![1]!;
};

/** WCAG 2.1 relative luminance and contrast ratio. */
const linearizeChannel = (channelValue: number): number => {
  const fraction = channelValue / 255;
  return fraction <= 0.03928 ? fraction / 12.92 : ((fraction + 0.055) / 1.055) ** 2.4;
};
const measureLuminance = (hex: string): number => {
  const rgb = parseInt(hex.slice(1), 16);
  return 0.2126 * linearizeChannel((rgb >> 16) & 255) + 0.7152 * linearizeChannel((rgb >> 8) & 255) + 0.0722 * linearizeChannel(rgb & 255);
};
const measureContrast = (inkHex: string, groundHex: string): number => {
  const [lighter, darker] = [measureLuminance(inkHex), measureLuminance(groundHex)].sort((x, y) => y - x);
  return (lighter! + 0.05) / (darker! + 0.05);
};

/** Every ground body text is set on. */
const GROUNDS = ["color-bg", "color-card", "color-hold-soft"];

describe("text tokens clear AA on every ground they are set on", () => {
  for (const ink of ["color-hold", "color-muted", "color-ink"])
    it(`--${ink} is at least 4.5:1 everywhere`, () => {
      for (const ground of GROUNDS) {
        const ratio = measureContrast(readTokenValue(ink), readTokenValue(ground));
        expect(
          Math.round(ratio * 100) / 100,
          `--${ink} on --${ground} is ${ratio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
});
