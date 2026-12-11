// @level application

/**
 * The answers a record holds, each by its field. A shape of its own and not
 * the data package's `Profile`, so the application level imports nothing
 * outside the project; the package's profile is this same shape.
 */
type Answers = Record<string, string>;

/**
 * The interview record, kept where it can survive a reload and nowhere else.
 *
 * It lives in `localStorage`, so Browser Back and a refresh keep the interview:
 * per-browser, never transmitted, and cleared by "Start over" — a shared or
 * borrowed computer must not hand the next person a stranger's salary.
 *
 * Sharing by link is deliberately out of scope: no URL fragment, no server. The consequence — the record does not follow the
 * person to another device — is a chosen limit, not a defect.
 */
export const STORAGE_KEY = "permit-rulebook.record.v1";

/**
 * The key the record was written under before the product took its current name.
 * A key is not a user-facing string, but it is a string in this repository
 * carrying the old name, and the sweep is checked by grep rather than by eye.
 *
 * It is read once and never written: someone who answered questions yesterday
 * comes back today and finds their record where they left it, and the old key
 * goes with the first save. Dropping it silently would throw away a
 * thirteen-question interview to tidy a name.
 */
export const LEGACY_STORAGE_KEY = "visa-navigator.record.v1";

/**
 * The record's contract version.
 *
 * A money answer is a POSITION in the money ladder, so this number has to move
 * whenever what a position MEANS moves — a record read against a ladder it was
 * not written against computes a verdict from a salary nobody declared. The
 * ladder is pooled across all four countries and has not moved, so neither has
 * this. It is a named constant rather than a
 * literal because the tests and scripts that write a record seed it from here.
 */
export const RECORD_VERSION = 1;

/**
 * The longest record read back. The longest today's questions can write is
 * about 1 KB; eight times that leaves the dataset room to grow and still bounds
 * what a crafted record makes the page parse and walk (#25).
 */
export const RECORD_MAX_LENGTH = 8192;

export interface StoredRecord {
  version: typeof RECORD_VERSION;
  answers: Answers;
  /** The fields in the order they were asked, which is the order shown. */
  history: string[];
  /**
   * Whether the interview had nothing left to ask when this was written — the
   * one bit the verdict already implies, said out loud so the page can read
   * it before it paints. A finished record restores straight to the verdict,
   * and the pre-paint script cannot know that from the answers without the
   * engine: it reads this key and nothing else. The screen itself is still
   * computed from the answers when the module lands; a record without this
   * key reads as unfinished, which costs one more masthead swap and nothing
   * else.
   */
  done: boolean;
}

export function serialize(answers: Answers, history: string[], done = false): string {
  return JSON.stringify({ version: RECORD_VERSION, answers, history, done } satisfies StoredRecord);
}

/**
 * What the interview can ask, and the answers it takes: what the record reads
 * of the data package's `Question` — its field and its options' values — as a
 * shape of its own, so the application level imports nothing outside the
 * project. The caller hands over the questions it derived; a change to those
 * two keys in the package fails the type check at that call.
 */
export interface AskedField {
  field: string;
  options: readonly { value: string }[];
}

/**
 * What comes back out. Anything the current dataset no longer asks is dropped:
 * a key written by an older dataset must not resurrect a field the rules have
 * since removed, and the answer to a question nobody will be asked again is not
 * part of the record. An answer the field no longer OFFERS goes the same way:
 * kept, it would sit on the ledger as an answer nobody could pick, scored
 * by no rule and never asked again.
 */
export function restore(raw: string | null, asked: readonly AskedField[]): { answers: Answers; history: string[] } {
  const empty = { answers: {} as Answers, history: [] as string[] };
  if (!raw || raw.length > RECORD_MAX_LENGTH) return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return empty; // a corrupt record is no record; never a crashed page
  }
  if (typeof parsed !== "object" || parsed === null) return empty;
  const record = parsed as Partial<StoredRecord>;
  if (record.version !== RECORD_VERSION) return empty;
  if (typeof record.answers !== "object" || record.answers === null) return empty;
  if (!Array.isArray(record.history)) return empty;

  const known = new Map(asked.map((q) => [q.field, new Set(q.options.map((o) => o.value))]));
  const answers: Answers = {};
  for (const [field, value] of Object.entries(record.answers))
    if (typeof value === "string" && known.get(field)?.has(value)) answers[field] = value;
  const history = record.history.filter(
    (field, i): field is string =>
      typeof field === "string" && answers[field] !== undefined && record.history!.indexOf(field) === i,
  );
  // An answer with no place in the order would never be shown or edited.
  for (const field of Object.keys(answers)) if (!history.includes(field)) delete answers[field];
  return { answers, history };
}

/**
 * The slice of `Storage` the record needs. Storage can be unavailable
 * (private mode, blocked site data) and can throw on the property access
 * itself, so the page may have nothing to hand over — the interview must
 * still run, it just won't survive the tab.
 */
export interface RecordStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** What a save keeps: the answers, the order they were asked in, and whether
 * the interview had nothing left to ask (unfinished when not said). */
export type RecordToKeep = Pick<StoredRecord, "answers" | "history"> & { done?: boolean };

/** Keep what has been answered, and whether that was everything. Nothing
 * answered is nothing to keep: an empty record left behind still says someone
 * was here. */
export function saveRecord(store: RecordStore | null, record: RecordToKeep): void {
  const { answers, history, done = false } = record;
  try {
    if (history.length === 0) store?.removeItem(STORAGE_KEY);
    else store?.setItem(STORAGE_KEY, serialize(answers, history, done));
    // The migration: the old key goes with the first save, or a record left
    // under it would outlive "Start over" and reach the next person.
    store?.removeItem(LEGACY_STORAGE_KEY);
  } catch { /* no storage: the interview still runs, it just won't persist */ }
}

/** "Start over": a shared or borrowed computer must not hand the next person
 * a stranger's salary — under either key. */
export function clearRecord(store: RecordStore | null): void {
  try {
    store?.removeItem(STORAGE_KEY);
    store?.removeItem(LEGACY_STORAGE_KEY);
  } catch { /* nothing to clear */ }
}

/** What the last visit left, filtered to what this dataset still asks. */
export function loadRecord(
  store: RecordStore | null, asked: readonly AskedField[],
): { answers: Answers; history: string[] } {
  let raw: string | null = null;
  try {
    raw = store?.getItem(STORAGE_KEY) ?? store?.getItem(LEGACY_STORAGE_KEY) ?? null;
  } catch { return { answers: {}, history: [] }; }
  return restore(raw, asked);
}
