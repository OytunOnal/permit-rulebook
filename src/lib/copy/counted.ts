// @level presentation
/**
 * A count and its noun, the noun plural except for one: "1 route", "2 routes".
 * The plural adds an "s" unless the noun's own is given: "2 matches".
 */
export const formatCount = (count: number, noun: string, plural = `${noun}s`): string =>
  `${count} ${count === 1 ? noun : plural}`;
