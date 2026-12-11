// @level presentation
import { formatEURPer, periodOf, type Dataset, type Route } from "permit-rulebook-data";
import { escapeHtml } from "../../escape-html.js";
import {
  ANSWER_HEADING, ANSWER_SOURCED, NO_FIGURE, NO_FIGURE_LABEL, POINTS_FIGURE_LABEL, sayPointsFigure,
} from "../../copy/route-page.js";
import type { PrintedQuotes } from "../../dataset-facts/reckon-dataset-facts.js";
import type { PackageTypes } from "../../data-package.js";
import { gatherFigures } from "../../route-lines.js";
import { drawReadDateTime } from "../../quote.js";

/**
 * The headline figures, each with the day its own page was read, which is the
 * day its quote below prints. Empty where the route asks for no number.
 */
function drawHeadlineFigures(dataset: Dataset, route: Route, printed: PrintedQuotes<PackageTypes>): string {
  const { amounts, points } = gatherFigures(route, printed);
  if (amounts.length)
    return amounts.map((c) => `<b>${escapeHtml(formatEURPer(c.threshold.amount, periodOf(dataset, c.field)))}</b>${
      c.threshold_label ? ` <span class="answer-label">— ${escapeHtml(c.threshold_label)}</span>` : ""} · ${
      drawReadDateTime(c.threshold.retrieved_at)}`).join("<br>");
  if (!points) return "";
  return `<b>${escapeHtml(sayPointsFigure(points.required.value))}</b> <span class="answer-label">${escapeHtml(POINTS_FIGURE_LABEL)}</span> · ${
    drawReadDateTime(points.required.retrieved_at)}`;
}

/**
 * What a search visitor came for, before anything explains itself: the number
 * this route asks for, the day it was read, and the way in. A route that asks
 * for no money says so in the same place, since the absence is an answer to
 * "what is the threshold"; no sentence states an absence, so it points to none.
 */
export function drawAnswerBlock(dataset: Dataset, route: Route, printed: PrintedQuotes<PackageTypes>): string {
  const figures = drawHeadlineFigures(dataset, route, printed);
  return `
  <section class="answer" aria-labelledby="answer-h">
    <h2 class="label" id="answer-h">${escapeHtml(ANSWER_HEADING)}</h2>${figures ? `
    <p class="answer-figure">${figures}</p>
    <p class="answer-read">${escapeHtml(ANSWER_SOURCED)}</p>` : `
    <p class="answer-figure"><b>${escapeHtml(NO_FIGURE)}</b> <span class="answer-label">${escapeHtml(NO_FIGURE_LABEL)}</span></p>`}
  </section>`;
}
