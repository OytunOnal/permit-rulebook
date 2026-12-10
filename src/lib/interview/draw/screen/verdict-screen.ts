// @level presentation
/**
 * The verdict a step leads to: the whole verdict from one call (`verdict/`),
 * painted under the resumed or the arrival line the step says, announced, and
 * met as the step asks.
 */
import { arrivalLineHtml } from "../../../arrival-line.js";
import type { Glossary } from "../../../gloss.js";
import { resumedLineHtml } from "../../../interview-screen/interview-screen.js";
import { verdictHtml, verdictOf, type Verdict } from "../../../verdict/verdict.js";
import type { InterviewStep } from "../../flow/interview-after.js";
import { meetVerdict } from "./meeting.js";
import { lendRestartToResumedLine, renderDeclaration } from "./ledger.js";
import { setStamp, writeMasthead } from "./masthead.js";
import type { DrawingSurface } from "./drawing-surface.js";
import { announce, unwire } from "./paint.js";

/**
 * The one line over the verdict's body, where the step says one: the resumed
 * line on the first screen of a return, or the arrival line. A notice that
 * answers the reader outright is the whole body: the arrival line stands over
 * a comparison only.
 */
function lineAboveVerdictHtml(surface: DrawingSurface, step: InterviewStep, verdict: Verdict): string {
  const { arrival, resumed } = step.lines;
  if (resumed) return resumedLineHtml(resumed);
  if (!arrival || verdict.layout.kind === "notice") return "";
  // The arrival line's own memory of the symbols it explained; the verdict's
  // cards keep theirs inside `verdictOf`.
  const glossary: Glossary = new Set();
  return arrivalLineHtml(surface.dataset, arrival, glossary);
}

export function renderResults(surface: DrawingSurface, step: InterviewStep): void {
  const { app, main } = surface.elements;
  // A verdict that replaces a question is brought to its headline; one drawn
  // over a result the reader is still reading is not moved under them (s20).
  const drawnOver = app.dataset.state === "results" ? "verdict" : "question";
  // The verdict writes the box itself and hangs its own listeners, so what
  // `paint` remembers about the box stops being true here.
  unwire(main);
  renderDeclaration(surface, step, null);
  app.dataset.state = "results";
  setStamp(surface, "record");
  const { answers, asked, arrivalRouteId } = step.state;
  const verdict = verdictOf(surface.dataset, answers, { cameFrom: arrivalRouteId, answered: asked.length });
  writeMasthead(surface, verdict.action.masthead, null);
  main.innerHTML = lineAboveVerdictHtml(surface, step, verdict) + verdictHtml(verdict);
  if (step.lines.resumed) lendRestartToResumedLine(surface);
  announce(verdict.action.masthead.announced);
  meetVerdict(surface, step.meeting, drawnOver);
}
