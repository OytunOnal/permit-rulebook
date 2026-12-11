// @level application
/**
 * The read range: the span of days every sentence the site quotes was read
 * on, values and notices alike (#323). Its newest day is the
 * dataset's one newest read day, which the "Rules read" stamp and the end of
 * the footer's range both print, so they cannot disagree; a notice re-read
 * alone moves it, since a notice is a rule read.
 *
 * The footer says the range rather than the newest date alone: the newest day
 * is the flattering end of a set that starts earlier, and a reader deciding
 * whether to trust a number deserves both ends of it.
 *
 * It reckons on the days alone; the module's entry reads them off the dataset.
 */
export interface ReadRange {
  oldest: string;
  newest: string;
}

/** The newest of `days`, ISO dates, or empty where there are none. */
export function findNewestDay(days: readonly string[]): string {
  return [...days].sort().at(-1) ?? "";
}

/** The read range of `days`, the days every quoted sentence was read on: their oldest and their newest. */
export function reckonReadRange(days: readonly string[]): ReadRange {
  const sorted = [...days].sort();
  return { oldest: sorted[0] ?? "", newest: findNewestDay(sorted) };
}
