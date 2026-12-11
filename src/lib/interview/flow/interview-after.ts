// @level application
/**
 * The interview's decisions: from the state it stands in and one gesture of
 * the reader's, the next state and everything the interview does about it —
 * the screen, the lines above it, how the screen meets the reader, the beat,
 * the save and the history move. Pure, so every decision is tested in Node; the entry and the
 * drawing parts apply the result, and the drawing reads what is runtime (the
 * screen's width, reduced motion, the DOM) itself.
 *
 * One masthead, one writer: a question screen carries no masthead of its own
 * here, only whether the interview has started, so no path back into the
 * interview (Start over, an edit, the browser's Back) can leave a claim about
 * a comparison standing. A verdict's masthead is
 * the verdict's.
 */
import type { BrowserMove } from "../../interview-history/interview-history.js";
import type { RecordToKeep, StoredRecord } from "../../record.js";
import type { Arrival, ArrivalFacts, RecordOnArrival } from "../../arrival.js";

/** The reader's answers, by field. */
type Answers = RecordOnArrival["answers"];

/**
 * What the interview reads of the rules: the port its entry fills from the
 * data package, so this level imports nothing outside the project.
 */
export interface InterviewRules {
  /** The questions the rules still ask of these answers, in the order they ask them. */
  questionsLeft(answers: Answers): readonly { field: string }[];
  /** What the address's arrival does to the record. */
  arrivalOn(search: string, record: RecordOnArrival): Arrival;
  /** The record replayed against the rules as they stand, and the answers the replay set aside. */
  replayedRecord(answers: Answers, order: readonly string[]): { answers: Answers; order: string[]; setAside: string[] };
}

/** Where the interview stands between gestures. */
export interface InterviewState {
  answers: Answers;
  /** The answered fields, in the order they were asked. */
  asked: string[];
  /** The answered field being reconsidered, from a ledger row or from Back. */
  editing: string | null;
  /** What lasts of the arrival: the route that sorts first in every verdict. */
  arrivalRouteId: string | null;
}

/** The interview before the record is read. */
export const EMPTY_INTERVIEW: InterviewState = { answers: {}, asked: [], editing: null, arrivalRouteId: null };

/** The record as the store kept it. */
export type KeptRecord = Pick<StoredRecord, "answers" | "history">;

/** Every gesture that moves the interview. */
export type Gesture =
  /** The page opened: the kept record, and the address's search. */
  | { kind: "loaded"; record: KeptRecord; search: string }
  /** An answer to the question on screen; `recordedAs` is the words the next
   * screen says were recorded, where the control can commit a row that is not
   * the text in the box. */
  | { kind: "answered"; value: string; recordedAs?: string }
  /** A ledger row's ✎. */
  | { kind: "editedRow"; field: string }
  /** The screen's Back, where the history said to show this question in place. */
  | { kind: "back"; field: string }
  /** Keep this answer. */
  | { kind: "kept" }
  /** Start over, and the address's search, which arrives again. */
  | { kind: "restarted"; search: string }
  /** The browser moved onto one of the interview's entries. */
  | ({ kind: "browserMoved" } & BrowserMove);

/** The screen a gesture leads to: a question, or the verdict. `started` says
 * which standing promise a question screen's masthead carries. */
export type InterviewScreen = { kind: "question"; field: string; started: boolean } | { kind: "verdict" };

/** The lines a screen says once, above what it draws. */
export interface InterviewLines {
  /** What an arrival did, on the first screen only. */
  arrival: ArrivalFacts | null;
  /** How many answers a return brought back, on the question or the verdict it resumes on. */
  resumed: number | null;
  /** The answers an edit's replay set aside, named on the screen it leads to. */
  setAside: string[];
  /** What the country picker just committed, on the question after it. */
  justRecorded: { field: string; label: string } | null;
}

/**
 * How a drawn screen meets the reader: a reveal or a landing (GLOSSARY:
 * Reveal / landing), or neither. Each names what the gesture asks for; the
 * drawing turns it into a scroll with the width it reads.
 */
export type Meeting =
  /** The first paint: the browser's own scroll, and no focus taken. */
  | "untouched"
  /** A browser move onto the page's first screen, or onto the verdict: the scroll the browser restores. */
  | "browser-restored"
  /** A browser move onto a later question: on a narrow screen, the landing once the browser has restored its scroll. */
  | "land-after-restore"
  /** An answer, or Keep: on a narrow screen the landing; on a wide one, the reveal. */
  | "land-or-reveal"
  /** An edit, from a ledger row or Back in place: the ledger folds, then an answer's landing or reveal. */
  | "fold-ledger-land-or-reveal"
  /** Start over: the page's top, as a cold load opens it, on every width. */
  | "page-top"
  /** A verdict a gesture drew: the reveal of its masthead, and the focus on its headline. */
  | "reveal-masthead";

/** Where "Keep this answer" goes: the first question still asked, or the verdict. */
export type KeepTarget = { kind: "question"; field: string } | { kind: "verdict" };

/** One call on the interview's history, in the order the entry makes them. */
export type HistoryCall =
  | { call: "pushScreen"; field: string | null }
  | { call: "replaceScreen"; field: string | null }
  | { call: "startOver" };

/** What a gesture leads to. */
export interface InterviewStep {
  state: InterviewState;
  screen: InterviewScreen;
  /** Where the screen's "Keep this answer" goes, on an edit screen; null on any other screen, which has no Keep. */
  keepGoesTo: KeepTarget | null;
  lines: InterviewLines;
  meeting: Meeting;
  /** Whether the question card it draws takes the beat (#86). */
  beat: boolean;
  /** The record to keep, which replaces the stored one whole; "clear" on Start over, which
   * leaves nothing on the device; or null when it is untouched. */
  save: RecordToKeep | "clear" | null;
  history: HistoryCall[];
}

/** A screen that says nothing once above what it draws: the lines every gesture starts from. */
const NO_LINES: InterviewLines = { arrival: null, resumed: null, setAside: [], justRecorded: null };

/** How a screen was reached: what its meeting, its beat and its history move follow from. */
interface Reach {
  questionMeeting: Meeting;
  verdictMeeting: Meeting;
  /** Whether a question card drawn this way takes the beat: every gesture's
   * but Start over's, which opens the interview as a cold load does. */
  beat: boolean;
  /** The call a question screen makes on the history; none while the browser moves or before it opens. */
  questionCall: "pushScreen" | "replaceScreen" | null;
  /** The call a verdict makes: one entry on top of the last question's, so Back goes to that question. */
  verdictCall: "pushScreen" | null;
}

/** The page's first paint: the browser's own scroll, no beat, and no history call, since the history opens on it. */
const FIRST_PAINT: Reach = {
  questionMeeting: "untouched", verdictMeeting: "untouched", beat: false, questionCall: null, verdictCall: null,
};
/** An answer, or Keep: one entry per question screen, and answering moves forward. */
const BY_ANSWER: Reach = {
  questionMeeting: "land-or-reveal", verdictMeeting: "reveal-masthead", beat: true,
  questionCall: "pushScreen", verdictCall: "pushScreen",
};
/** A ledger row's ✎, or Back in place: the question stands on the entry it replaces. */
const BY_EDIT: Reach = {
  questionMeeting: "fold-ledger-land-or-reveal", verdictMeeting: "reveal-masthead", beat: true,
  questionCall: "replaceScreen", verdictCall: "pushScreen",
};
/** Start over: the first question stands on the entry it replaces, at the page's top, and takes no
 * beat, since nothing on a screen the reader did not reach by answering refuses their first click. */
const BY_RESTART: Reach = {
  questionMeeting: "page-top", verdictMeeting: "reveal-masthead", beat: false,
  questionCall: "replaceScreen", verdictCall: "pushScreen",
};
/** The browser's Back or Forward onto a later screen: the browser restores the scroll, then the landing. */
const BY_BROWSER: Reach = {
  questionMeeting: "land-after-restore", verdictMeeting: "browser-restored", beat: true,
  questionCall: null, verdictCall: null,
};
/** The browser's move onto the page's first screen, which keeps the top of the page as a cold load does. */
const BY_BROWSER_ONTO_FIRST: Reach = { ...BY_BROWSER, questionMeeting: "browser-restored" };

/**
 * The step a gesture leads to. Null where it changes nothing: a ledger row
 * whose answer is not on the record, or an answer with no question on screen.
 */
export function stepInterview(rules: InterviewRules, state: InterviewState, gesture: Gesture): InterviewStep | null {
  switch (gesture.kind) {
    case "loaded":
      return stepAfterLoad(rules, gesture);
    case "answered":
      return stepAfterAnswer(rules, state, gesture);
    case "editedRow":
      if (!state.asked.includes(gesture.field)) return null;
      return stepOnto(rules, BY_EDIT, { state: { ...state, editing: gesture.field } });
    case "back":
      return stepOnto(rules, BY_EDIT, { state: { ...state, editing: gesture.field } });
    case "kept":
      return stepOnto(rules, BY_ANSWER, { state: { ...state, editing: null } });
    case "restarted":
      return stepAfterRestart(rules, gesture.search);
    case "browserMoved":
      return stepAfterBrowserMove(rules, state, gesture);
  }
}

/**
 * Start over. A shared or borrowed computer must not hand the next person a
 * stranger's salary, so the stored record goes with the screen, and Back
 * must not undo it: the entries go with the record. Then the address arrives
 * again on the empty record, as the load does, so the screen matches the
 * address the reader is on: its country back on the record with its line, its
 * route sorting first. The stored record is cleared on every address, so the
 * device keeps nothing of the reader: the arrival's record lives on screen,
 * and the next answer saves it as every answer does.
 */
function stepAfterRestart(rules: InterviewRules, search: string): InterviewStep {
  const { state, lines } = arriveOn(rules, search, { answers: {}, order: [] });
  const step = stepOnto(rules, BY_RESTART, { state, lines });
  return { ...step, save: "clear", history: [{ call: "startOver" }, ...step.history] };
}

/** The interview an address's arrival leaves on `record`, and the arrival line where it moved it. */
function arriveOn(rules: InterviewRules, search: string, record: RecordOnArrival): Required<Onto> {
  const arrival = rules.arrivalOn(search, record);
  const state: InterviewState = {
    answers: arrival.record.answers, asked: arrival.record.order, editing: null, arrivalRouteId: arrival.arrivalRouteId,
  };
  return { state, lines: { ...NO_LINES, arrival: arrival.line } };
}

/**
 * The browser moved onto one of the interview's entries: the screen that
 * entry was showing, with everything answered since still on the record —
 * back is a step, not an undo. The verdict is drawn as it stands, and the
 * screen writes no entry of its own.
 */
function stepAfterBrowserMove(
  rules: InterviewRules, state: InterviewState, move: Extract<Gesture, { kind: "browserMoved" }>,
): InterviewStep {
  const reach = move.ontoFirstScreen ? BY_BROWSER_ONTO_FIRST : BY_BROWSER;
  if (move.field === null) return stepOntoVerdict(reach, { state: { ...state, editing: null } });
  return stepOnto(rules, reach, { state: { ...state, editing: move.field } });
}

/**
 * The page opened. The kept record is replayed against the rules as they
 * stand, then the address's arrival is applied to it; the record is saved
 * once, when the arrival moved it. A returning reader is told they returned
 * on the screen the first paint brings them to, a question or the verdict,
 * and not where an arrival line already narrates what came back — one
 * sentence about it, not two.
 */
function stepAfterLoad(rules: InterviewRules, gesture: Extract<Gesture, { kind: "loaded" }>): InterviewStep {
  const replayed = rules.replayedRecord(gesture.record.answers, gesture.record.history);
  const { state, lines } = arriveOn(rules, gesture.search, replayed);
  const resumes = !lines.arrival && state.asked.length > 0;
  const step = stepOnto(rules, FIRST_PAINT, { state, lines: { ...lines, resumed: resumes ? state.asked.length : null } });
  return { ...step, save: lines.arrival ? buildRecordToKeep(rules, state) : null };
}

/**
 * An answer to the question on screen goes on the record, and the next
 * screen is drawn. An edited answer keeps its place in the order; everything
 * after it survives unless the flow no longer asks it, and what does not
 * survive is named on the next screen (#137).
 */
function stepAfterAnswer(
  rules: InterviewRules, state: InterviewState, gesture: Extract<Gesture, { kind: "answered" }>,
): InterviewStep | null {
  const field = findFieldOnScreen(rules, state);
  if (field === null) return null;
  const answers: Answers = { ...state.answers, [field]: gesture.value };
  const replayed = state.editing
    ? rules.replayedRecord(answers, state.asked)
    : { answers, order: [...state.asked, field], setAside: [] };
  const next: InterviewState = { ...state, answers: replayed.answers, asked: replayed.order, editing: null };
  const justRecorded = gesture.recordedAs === undefined ? null : { field, label: gesture.recordedAs };
  const lines = { ...NO_LINES, setAside: replayed.setAside, justRecorded };
  const step = stepOnto(rules, BY_ANSWER, { state: next, lines });
  return { ...step, save: buildRecordToKeep(rules, next) };
}

/** The question on screen: the one being edited, or the next one the rules
 * still ask; null on the verdict. */
function findFieldOnScreen(rules: InterviewRules, state: InterviewState): string | null {
  return state.editing ?? rules.questionsLeft(state.answers)[0]?.field ?? null;
}

/** A state to draw, and the lines its screen says once. */
interface Onto {
  state: InterviewState;
  lines?: InterviewLines;
}

/** The question the state puts on screen — the one being edited, or the next
 * one the rules still ask — or the verdict when nothing is left to ask. */
function stepOnto(rules: InterviewRules, reach: Reach, { state, lines = NO_LINES }: Onto): InterviewStep {
  const remaining = rules.questionsLeft(state.answers);
  if (!state.editing && remaining.length === 0) return stepOntoVerdict(reach, { state, lines });
  const field = state.editing ?? remaining[0].field;
  return {
    state, lines, meeting: reach.questionMeeting, beat: reach.beat, save: null,
    screen: { kind: "question", field, started: state.asked.length > 0 },
    keepGoesTo: state.editing ? findKeepTarget(remaining) : null,
    history: reach.questionCall ? [{ call: reach.questionCall, field }] : [],
  };
}

/** Where Keep goes from an edit: what `kept` puts on screen once the edit is
 * let go, with the same answers and so the same questions left. */
function findKeepTarget(remaining: readonly { field: string }[]): KeepTarget {
  return remaining.length ? { kind: "question", field: remaining[0].field } : { kind: "verdict" };
}

/** The verdict. The commit banner belongs to the question after a commit,
 * and the verdict is not it. */
function stepOntoVerdict(reach: Reach, { state, lines = NO_LINES }: Onto): InterviewStep {
  return {
    state, lines: { ...lines, justRecorded: null }, meeting: reach.verdictMeeting, beat: false, save: null,
    screen: { kind: "verdict" }, keepGoesTo: null,
    history: reach.verdictCall ? [{ call: reach.verdictCall, field: null }] : [],
  };
}

/** What a save keeps, with the one bit the verdict implies: whether the
 * interview had nothing left to ask, so the next visit can paint for a
 * verdict before the engine has run. */
function buildRecordToKeep(rules: InterviewRules, state: InterviewState): RecordToKeep {
  return {
    answers: state.answers, history: state.asked, done: rules.questionsLeft(state.answers).length === 0,
  };
}
