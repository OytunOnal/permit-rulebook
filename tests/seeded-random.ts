/** A generator of numbers in [0, 1) that gives the same run for the same seed,
 * so a test over generated inputs fails the same way each time it runs. */
export function makeSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
