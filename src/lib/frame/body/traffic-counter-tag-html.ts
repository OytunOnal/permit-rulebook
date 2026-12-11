// @level presentation
import { escapeAttribute } from "../../escape-html.js";
import { TRAFFIC_COUNTER_SCRIPT, TRAFFIC_COUNTER_TOKEN } from "../../traffic-counter.js";

/**
 * The counter, exactly as Cloudflare issued it. One source, every page: a page
 * that quietly stopped counting would be a number nobody could trust.
 *
 * `spa: false` turns off Cloudflare's single-page tracking. It follows every
 * `pushState`, and this interview pushes one per answered question, which
 * would count a reader's progress through their own answers. One report per
 * page load is the number this site wants.
 *
 * It goes at the END of the body, not in the head. In the head it is a module
 * script fetched before the page's own, and when it cannot reach Cloudflare —
 * a sandbox, a blocked network, a slow DNS — the interview renders late. A
 * traffic counter may never be in front of the product.
 */
export const renderTrafficCounterTag = (): string =>
  `<script type="module" src="${escapeAttribute(TRAFFIC_COUNTER_SCRIPT)}" data-cf-beacon='${
    escapeAttribute(JSON.stringify({ token: TRAFFIC_COUNTER_TOKEN, spa: false }))}'></script>`;
