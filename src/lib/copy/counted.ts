// @level presentation
/**
 * A count and its noun, the noun plural except for one: "1 route", "2 routes".
 * Only for a noun whose plural adds an "s".
 */
export const counted = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? "" : "s"}`;
