/** A generator of numbers in [0, 1) that repeats for a seed, so a case drawing
 * random inputs draws the same ones on every run. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
