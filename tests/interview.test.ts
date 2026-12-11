import { describe, expect, it } from "vitest";
import {
  EMPTY_INTERVIEW, stepInterview, bindInterviewRules, type Gesture, type InterviewState, type InterviewStep,
  type KeptRecord,
} from "../src/lib/interview/start-interview.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

const rules = bindInterviewRules(SHIPPED_DATASET);

/** The interview's first question, the same for every reader with nothing on the record. */
const FIRST_FIELD = "destination";
/** A first visit: nothing kept on the device. */
const NO_RECORD: KeptRecord = { answers: {}, history: [] };
/** A screen that says nothing about the return, an arrival, set-aside answers or the answer just recorded. */
const NO_LINES = { arrival: null, resumed: null, setAside: [], justRecorded: null };
/** Germany, an offer, an Indian passport: the next question is the qualification. */
const GERMAN_THREE: KeptRecord = {
  answers: { destination: "de", situation: "offer", citizenship: "IN" }, history: ["destination", "situation", "citizenship"],
};
/** The same reader with a degree Germany has recognised: an answer only Germany asks for. */
const GERMAN_FIVE: KeptRecord = {
  answers: { ...GERMAN_THREE.answers, qualification: "degree", recognition_de: "recognized" },
  history: [...GERMAN_THREE.history, "qualification", "recognition_de"],
};
/** A passport free movement covers: nothing is left to ask, and the verdict is the screen. */
const EU_PASSPORT: KeptRecord = { answers: { destination: "de", citizenship: "PL" }, history: ["destination", "citizenship"] };

/** The step a gesture leads to, where it leads to one. */
function readStepAfter(state: InterviewState, gesture: Gesture): InterviewStep {
  const step = stepInterview(rules, state, gesture);
  if (step === null) throw new Error(`precondition: ${gesture.kind} leads to a step`);
  return step;
}

/** The page opened onto `record` at an address whose search is `search`. */
const openOnto = (record: KeptRecord, search: string): InterviewStep =>
  readStepAfter(EMPTY_INTERVIEW, { kind: "loaded", record, search });

describe("stepInterview: loaded onto no record, or a record still asking", () => {
  it("loaded onto no record: question one, no line, the first paint's landing, no beat, no save, no history move", () => {
    const step = openOnto(NO_RECORD, "");
    expect(step.screen).toEqual({ kind: "question", field: FIRST_FIELD, started: false });
    expect(step.lines).toEqual(NO_LINES);
    expect([step.meeting, step.beat, step.save, step.history]).toEqual(["untouched", false, null, []]);
  });

  it("loaded onto a kept record: the question it resumes on, with the resumed line counting the answers kept", () => {
    const step = openOnto(GERMAN_THREE, "");
    expect(step.screen).toEqual({ kind: "question", field: "qualification", started: true });
    expect(step.lines).toEqual({ arrival: null, resumed: 3, setAside: [], justRecorded: null });
    expect(step.state.asked).toEqual(GERMAN_THREE.history);
    expect([step.meeting, step.beat, step.save, step.history]).toEqual(["untouched", false, null, []]);
  });

  it("loaded onto a kept record with an arrival: the arrival line alone, and the moved record saved once", () => {
    const step = openOnto(GERMAN_THREE, "?country=nl");
    expect(step.lines.arrival?.country).toBe("NL");
    expect(step.lines.resumed, "one line about the return, not two").toBeNull();
    expect(step.save).toEqual({
      answers: { destination: "nl", situation: "offer", citizenship: "IN" }, history: GERMAN_THREE.history, done: false,
    });
    expect(step.screen).toMatchObject({ kind: "question", started: true });
  });

  it("loaded with an arrival that changes nothing: no line, the resumed line, nothing saved", () => {
    const step = openOnto(GERMAN_THREE, "?country=de");
    expect(step.lines.arrival).toBeNull();
    expect(step.lines.resumed).toBe(3);
    expect(step.save).toBeNull();
  });

  it("loaded from a route's address: that route sorts first in every verdict after", () => {
    expect(openOnto(NO_RECORD, "?route=de-blue-card-general").state.arrivalRouteId).toBe("de-blue-card-general");
    expect(openOnto(NO_RECORD, "").state.arrivalRouteId).toBeNull();
  });
});

describe("stepInterview: loaded onto a finished record, or one the rules have moved past", () => {
  it("loaded onto a finished record: the verdict, with the resumed line counting the answers kept, and no history move", () => {
    const step = openOnto(EU_PASSPORT, "");
    expect(step.screen).toEqual({ kind: "verdict" });
    expect(step.lines).toEqual({ arrival: null, resumed: 2, setAside: [], justRecorded: null });
    expect([step.meeting, step.beat, step.save, step.history]).toEqual(["untouched", false, null, []]);
  });

  it("loaded onto a finished record with an arrival that moved it: the verdict with the arrival line alone", () => {
    const step = openOnto(EU_PASSPORT, "?country=nl");
    expect(step.screen).toEqual({ kind: "verdict" });
    expect(step.lines.arrival?.country).toBe("NL");
    expect(step.lines.resumed, "one line about the return, not two").toBeNull();
  });

  it("loaded onto a record the rules have moved past: what they no longer ask is dropped, and not named", () => {
    const step = openOnto({ answers: { ...GERMAN_THREE.answers, nl_recent_grad: "yes" }, history: [...GERMAN_THREE.history, "nl_recent_grad"] }, "");
    expect(step.state.asked).toEqual(GERMAN_THREE.history);
    expect(step.lines.setAside).toEqual([]);
  });
});

describe("stepInterview: answered", () => {
  it("answered: the next question under the header, the beat, the record saved, a new history entry", () => {
    const step = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "answered", value: "degree" });
    expect(step.screen).toEqual({ kind: "question", field: "recognition_de", started: true });
    expect(step.lines).toEqual(NO_LINES);
    expect([step.meeting, step.beat]).toEqual(["land-or-reveal", true]);
    expect(step.save).toEqual({
      answers: { ...GERMAN_THREE.answers, qualification: "degree" }, history: [...GERMAN_THREE.history, "qualification"],
      done: false,
    });
    expect(step.history).toEqual([{ call: "pushScreen", field: "recognition_de" }]);
  });

  it("answered with the words it recorded: the next question says what was recorded", () => {
    const state = openOnto({ answers: { destination: "de", situation: "offer", qualification: "degree" }, history: ["destination", "situation", "qualification"] }, "").state;
    const step = readStepAfter(state, { kind: "answered", value: "IN", recordedAs: "India" });
    expect(step.lines.justRecorded).toEqual({ field: "citizenship", label: "India" });
    expect(step.state.answers["citizenship"]).toBe("IN");
  });

  it("answered the last question: the verdict, its masthead landed on, no beat, one entry on top", () => {
    const state = openOnto({ answers: { destination: "fr" }, history: ["destination"] }, "").state;
    const step = readStepAfter(state, { kind: "answered", value: "none", recordedAs: "None of these" });
    expect(step.screen).toEqual({ kind: "verdict" });
    expect(step.lines.justRecorded, "the commit banner is the next question's, and the verdict is not one").toBeNull();
    expect([step.meeting, step.beat]).toEqual(["reveal-masthead", false]);
    expect(step.save).toMatchObject({ done: true });
    expect(step.history).toEqual([{ call: "pushScreen", field: null }]);
  });

  it("answered on an edit that sets answers aside: the order kept, the rest replayed, the set-aside named once", () => {
    const editing = readStepAfter(openOnto(GERMAN_FIVE, "").state, { kind: "editedRow", field: "destination" }).state;
    const step = readStepAfter(editing, { kind: "answered", value: "nl" });
    expect(step.lines.setAside).toEqual(["recognition_de"]);
    expect(step.state).toMatchObject({ asked: ["destination", "situation", "citizenship", "qualification"], editing: null });
    expect(step.screen).toEqual({ kind: "question", field: "age_band", started: true });
    expect(step.save).toMatchObject({ history: ["destination", "situation", "citizenship", "qualification"] });
    expect(step.history).toEqual([{ call: "pushScreen", field: "age_band" }]);
  });
});

describe("stepInterview: editedRow and back", () => {
  it("editedRow: the question reopened in place, the ledger folded and the card landed, the beat, no save", () => {
    const step = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "editedRow", field: "situation" });
    expect(step.screen).toEqual({ kind: "question", field: "situation", started: true });
    expect(step.state).toMatchObject({ editing: "situation", answers: GERMAN_THREE.answers, asked: GERMAN_THREE.history });
    expect(step.lines).toEqual(NO_LINES);
    expect([step.meeting, step.beat, step.save]).toEqual(["fold-ledger-land-or-reveal", true, null]);
    expect(step.history).toEqual([{ call: "replaceScreen", field: "situation" }]);
  });

  it("editedRow from the verdict: the question it names, never the verdict", () => {
    const step = readStepAfter(openOnto(EU_PASSPORT, "").state, { kind: "editedRow", field: "citizenship" });
    expect(step.screen).toEqual({ kind: "question", field: "citizenship", started: true });
  });

  it("editedRow on a field that is not on the record: nothing happens", () => {
    expect(stepInterview(rules, openOnto(GERMAN_THREE, "").state, { kind: "editedRow", field: "german" })).toBeNull();
  });

  it("back in place: the question the history named, reopened as an edit is", () => {
    const step = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "back", field: "citizenship" });
    expect(step.screen).toEqual({ kind: "question", field: "citizenship", started: true });
    expect(step.state.editing).toBe("citizenship");
    expect([step.meeting, step.beat, step.save]).toEqual(["fold-ledger-land-or-reveal", true, null]);
    expect(step.history).toEqual([{ call: "replaceScreen", field: "citizenship" }]);
  });
});

describe("stepInterview: kept", () => {
  it("kept: the first unanswered question, landed as an answer is, a new history entry, nothing saved", () => {
    const editing = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "editedRow", field: "situation" }).state;
    const step = readStepAfter(editing, { kind: "kept" });
    expect(step.screen).toEqual({ kind: "question", field: "qualification", started: true });
    expect(step.state.editing).toBeNull();
    expect([step.meeting, step.beat, step.save]).toEqual(["land-or-reveal", true, null]);
    expect(step.history).toEqual([{ call: "pushScreen", field: "qualification" }]);
  });

  it("kept on an edit of a finished record: the verdict, one entry on top", () => {
    const editing = readStepAfter(openOnto(EU_PASSPORT, "").state, { kind: "editedRow", field: "citizenship" }).state;
    const step = readStepAfter(editing, { kind: "kept" });
    expect(step.screen).toEqual({ kind: "verdict" });
    expect([step.meeting, step.beat]).toEqual(["reveal-masthead", false]);
    expect(step.history).toEqual([{ call: "pushScreen", field: null }]);
  });
});

/** Where "Keep this answer" goes, said on its label (#56, ruling 6). */
describe("stepInterview: Keep this answer's target", () => {
  it("Keep on an edit with questions left: the first question still asked, where kept lands", () => {
    const editing = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "editedRow", field: "situation" });
    expect(editing.keepGoesTo).toEqual({ kind: "question", field: "qualification" });
    expect(readStepAfter(editing.state, { kind: "kept" }).screen).toMatchObject({ field: "qualification" });
  });

  it("Keep on an edit with nothing left to ask: the verdict, where kept lands", () => {
    const editing = readStepAfter(openOnto(EU_PASSPORT, "").state, { kind: "editedRow", field: "citizenship" });
    expect(editing.keepGoesTo).toEqual({ kind: "verdict" });
    expect(readStepAfter(editing.state, { kind: "kept" }).screen).toEqual({ kind: "verdict" });
  });

  it("a question that is not an edit, and the verdict, have no Keep", () => {
    expect(openOnto(GERMAN_THREE, "").keepGoesTo).toBeNull();
    expect(openOnto(EU_PASSPORT, "").keepGoesTo).toBeNull();
  });
});

describe("stepInterview: restarted", () => {
  it("restarted on /: an empty record, question one, no line, the record cleared, the entries gone", () => {
    const step = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "restarted", search: "" });
    expect(step.screen).toEqual({ kind: "question", field: FIRST_FIELD, started: false });
    expect(step.state).toEqual(EMPTY_INTERVIEW);
    expect(step.lines).toEqual(NO_LINES);
    expect(step.save).toBe("clear");
    expect(step.history).toEqual([{ call: "startOver" }, { call: "replaceScreen", field: FIRST_FIELD }]);
  });

  it("restarted lands at the page's top, with no beat", () => {
    for (const search of ["", "?country=de"]) {
      const step = readStepAfter(openOnto(GERMAN_FIVE, search).state, { kind: "restarted", search });
      expect([step.meeting, step.beat], search).toEqual(["page-top", false]);
    }
  });

  it("restarted on ?country=de: Germany back on the record, the arrival line, the question after the destination", () => {
    const step = readStepAfter(openOnto(GERMAN_FIVE, "?country=de").state, { kind: "restarted", search: "?country=de" });
    expect(step.state).toEqual({ answers: { destination: "de" }, asked: ["destination"], editing: null, arrivalRouteId: null });
    expect(step.screen).toEqual({ kind: "question", field: "situation", started: true });
    expect(step.lines.arrival?.country).toBe("DE");
    expect(step.lines.resumed).toBeNull();
    // A shared device keeps nothing of a reader after Start over (#216, ruling 2): the arrival's
    // record lives on screen, and the next answer saves it as every answer does.
    expect(step.save).toBe("clear");
    expect(readStepAfter(step.state, { kind: "answered", value: "offer" }).save)
      .toEqual({ answers: { destination: "de", situation: "offer" }, history: ["destination", "situation"], done: false });
    expect(step.history).toEqual([{ call: "startOver" }, { call: "replaceScreen", field: "situation" }]);
  });

  it("restarted on a route's address: that route sorts first again, its country on the record with the arrival line", () => {
    const step = readStepAfter(EMPTY_INTERVIEW, { kind: "restarted", search: "?route=de-blue-card-general" });
    expect(step.state.arrivalRouteId).toBe("de-blue-card-general");
    expect(step.state.answers).toEqual({ destination: "de" });
    expect(step.lines.arrival?.route?.id).toBe("de-blue-card-general");
    expect(step.save).toBe("clear");
  });
});

describe("stepInterview: the resumed line marks the return only", () => {
  it("no gesture after the first screen gives the resumed line, on a question or the verdict", () => {
    for (const record of [GERMAN_THREE, EU_PASSPORT]) {
      const first = openOnto(record, "");
      expect(first.lines.resumed, "precondition: the first screen resumes").toBe(record.history.length);
      const gestures: Gesture[] = [
        { kind: "answered", value: "degree" }, { kind: "editedRow", field: "citizenship" },
        { kind: "back", field: "destination" }, { kind: "kept" }, { kind: "restarted", search: "" },
        { kind: "browserMoved", field: null, ontoFirstScreen: false },
        { kind: "browserMoved", field: "destination", ontoFirstScreen: true },
      ];
      for (const gesture of gestures) {
        const step = stepInterview(rules, first.state, gesture);
        expect(step?.lines.resumed ?? null, `${gesture.kind} after a return`).toBeNull();
      }
    }
  });
});

describe("stepInterview: browserMoved", () => {
  it("browserMoved onto a later question: it shows in place, the card landed after the browser's restore, no history move", () => {
    const step = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "browserMoved", field: "situation", ontoFirstScreen: false });
    expect(step.screen).toEqual({ kind: "question", field: "situation", started: true });
    expect(step.state).toMatchObject({ editing: "situation", answers: GERMAN_THREE.answers });
    expect([step.meeting, step.beat, step.save, step.history]).toEqual(["land-after-restore", true, null, []]);
  });

  it("browserMoved onto the first screen: the browser's scroll kept, the beat still run", () => {
    const step = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "browserMoved", field: FIRST_FIELD, ontoFirstScreen: true });
    expect(step.screen).toMatchObject({ kind: "question", field: FIRST_FIELD });
    expect([step.meeting, step.beat, step.history]).toEqual(["browser-restored", true, []]);
  });

  it("browserMoved to the verdict: the verdict even with questions left, the browser's scroll, no beat", () => {
    const step = readStepAfter(openOnto(GERMAN_THREE, "").state, { kind: "browserMoved", field: null, ontoFirstScreen: false });
    expect(step.screen).toEqual({ kind: "verdict" });
    expect(step.state.editing).toBeNull();
    expect([step.meeting, step.beat, step.save, step.history]).toEqual(["browser-restored", false, null, []]);
  });
});
