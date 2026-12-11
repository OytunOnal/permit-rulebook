// @level infrastructure
/**
 * The waits of one browser tab: every browser case reads the page through
 * these, never after a fixed sleep (#224). Each reads what it waits for in the
 * page, moves on the moment it is there, and past one backstop throws naming
 * what never came.
 *
 * It reads the tab's page and the tab's network events. A read that Chrome
 * refuses because the page's document is being replaced is asked again; any
 * other failure throws at once, naming the condition and carrying Chrome's
 * message.
 */

/**
 * The one limit on a wait, read every 50 ms: 15 s, already proven on the
 * runner as s37's draw wait, far above any draw on a busy machine, and well
 * under the browser cases' own 120 s and 180 s, so a broken page fails with
 * the wait's message rather than Vitest's bare timeout.
 */
export const WAIT_BACKSTOP = { ms: 15000, everyMs: 50 };

/** In the page: the document the tab shows, told from every other by the moment it began. */
function readDocumentShownInPage() {
  return String(performance.timeOrigin);
}

/** The document the tab shows, read in the page. */
const DOCUMENT_SHOWN = `(${readDocumentShownInPage})()`;

/** In the page: `held`, what a condition read, once it settles, with the document `readDocumentShown` reads it in. */
async function readHeldWithDocumentInPage(held, readDocumentShown) {
  return { held: await held, document: readDocumentShown() };
}

/** Chrome's refusals of a read while the page's document is being replaced: asked again. */
const REPLACED_CONTEXT = /Execution context was destroyed|Cannot find default execution context|Cannot find context with specified id|Inspected target navigated or closed/;

/**
 * Run in every document the tab opens, before the page's own scripts: counts
 * the page's smooth scrolls still going, as each scroll says so itself. Two
 * frames reading the same scroll is not the end of one: its first frames
 * barely move, or not at all, and Chrome can run them back to back (#242).
 *
 * `scrollTo`, `scroll` and `scrollBy` end when the promise they return
 * settles. `scrollIntoView`'s settles at once, and a Chrome without scroll
 * promises returns none from the others, so such a scroll ends at the next
 * `scrollend`, or once its scroller has no more than a pixel left to go: a
 * scroll asked of a scroller already there moves nothing and fires none.
 */
function watchSmoothScrolls({ trackUntilSettled, trackUntilScrollEndOr, isSmooth, findAskedTarget, isWithinAPixelOf, measureLeftToGo }) {
  const going = new Set();
  for (const owner of [window, Element.prototype])
    for (const name of ["scrollTo", "scroll", "scrollBy"]) {
      const ask = owner[name];
      owner[name] = function (...args) {
        const scroller = this instanceof Element ? this : document.documentElement;
        if (!isSmooth(args[0], scroller)) return ask.apply(this, args);
        const target = findAskedTarget(scroller, name, args);
        const end = ask.apply(this, args);
        going.add(typeof end?.then === "function" ? trackUntilSettled(end) : trackUntilScrollEndOr(() => isWithinAPixelOf(scroller, target)));
        return end;
      };
    }
  const intoView = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (...args) {
    const returned = intoView.apply(this, args);
    const block = args[0] === false ? "end" : (args[0]?.block ?? "start");
    if (isSmooth(args[0], document.documentElement)) going.add(trackUntilScrollEndOr(() => Math.abs(measureLeftToGo(this, block)) <= 1));
    return returned;
  };
  Object.defineProperty(window, "__smoothScrollsUnfinished", {
    get: () => {
      for (const goes of going) if (!goes()) going.delete(goes);
      return going.size;
    },
  });
}

/** In the page: a scroll that ends when `end`, the promise its call returned, settles; called, says whether it
 * is still going. */
function trackUntilSettled(end) {
  let settled = false;
  const settle = () => { settled = true; };
  end.then(settle, settle);
  return () => !settled;
}

/** In the page: a scroll that ends at the next `scrollend`, or once `there()` holds; called, says whether it is
 * still going. */
function trackUntilScrollEndOr(there) {
  let ended = false;
  addEventListener("scrollend", () => { ended = true; }, { capture: true, once: true });
  return () => !ended && !there();
}

/** In the page: whether a scroll asked with `options` of `scroller` is smooth, by the options or the stylesheet. */
function isSmooth(options, scroller) {
  return options?.behavior === "smooth"
    || (options?.behavior !== "instant" && getComputedStyle(scroller).scrollBehavior === "smooth");
}

/** In the page: where a scrollTo, scroll or scrollBy call asks its scroller to go, each axis within the scroll it has. */
function findAskedTarget(scroller, name, [first, second]) {
  const asked = typeof first === "object" && first !== null ? [first.left, first.top] : [first, second];
  const now = [scroller.scrollLeft, scroller.scrollTop];
  const furthest = [scroller.scrollWidth - scroller.clientWidth, scroller.scrollHeight - scroller.clientHeight];
  return asked.map((to, axis) => {
    if (!Number.isFinite(Number(to))) return now[axis];
    const at = name === "scrollBy" ? now[axis] + Number(to) : Number(to);
    return Math.min(Math.max(at, 0), furthest[axis]);
  });
}

/** In the page: whether `scroller` stands within a pixel of `[x, y]`. */
function isWithinAPixelOf(scroller, [x, y]) {
  return Math.abs(scroller.scrollLeft - x) <= 1 && Math.abs(scroller.scrollTop - y) <= 1;
}

/** In the page: how far the viewport still has to scroll to bring `el` where `block` asks, within the scroll it has. */
function measureLeftToGo(el, block) {
  const { top, bottom } = el.getBoundingClientRect();
  const measureNearest = () => {
    if (top < 0 && bottom > innerHeight) return 0;
    if (top < 0) return top;
    return Math.max(bottom - innerHeight, 0);
  };
  const by = { start: top, end: bottom - innerHeight, center: (top + bottom - innerHeight) / 2, nearest: measureNearest() }[block];
  const furthest = document.documentElement.scrollHeight - innerHeight;
  return Math.min(Math.max(scrollY + by, 0), furthest) - scrollY;
}

/** The watch as the script every document runs: `watchSmoothScrolls` called on its helpers, each handed in, so it
 * closes over nothing. */
const WATCH_SMOOTH_SCROLLS = `(${watchSmoothScrolls})({ ${
  [trackUntilSettled, trackUntilScrollEndOr, isSmooth, findAskedTarget, isWithinAPixelOf, measureLeftToGo].map((f) => `${f.name}: ${f}`).join(", ")} })`;

/**
 * In the page: whether it is at rest, as the page sees it: no animation or
 * transition running, no smooth scroll the page asked for still going, and
 * the scroll position the same across two animation frames. The requests in
 * flight are counted from the tab's network events, outside the page.
 */
function isAtRestInPage() {
  return new Promise((resolve) => {
    const readScroll = () => scrollX + "," + scrollY;
    const before = readScroll();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const moving = document.getAnimations().some((a) => a.pending || a.playState === "running");
      resolve(!moving && !window.__smoothScrollsUnfinished && readScroll() === before);
    }));
  });
}

/** Whether the page is at rest, read in the page. */
const AT_REST = `(${isAtRestInPage})()`;

/**
 * Whether the tab stands on a document other than `left` that has drawn.
 * Drawn: no longer loading, and none of the build's stand-in lines left. Only
 * the interview's page carries them, and the interview takes them out in the
 * task that draws its first screen; any other page has drawn once it has
 * loaded.
 */
const buildNewDocumentDrawnCheck = (left) => `${DOCUMENT_SHOWN} !== ${JSON.stringify(left)}
  && document.readyState !== "loading" && !document.querySelector(".stand-in")`;

/**
 * The expression that answers "document left" when the tab stands on a
 * document other than `left`, else "first input reported" once `left` has
 * reported its first input, else false. Chrome hands a page its layout shifts
 * as soon as a frame is laid out, but its first input only once the frame is
 * presented, so a read made before then finds no input and counts a gesture's
 * own shift (#269).
 */
const buildFirstInputReportedOrLeftCheck = (left) => `(${DOCUMENT_SHOWN} !== ${JSON.stringify(left)} && "document left")
  || (performance.getEntriesByType("first-input").length > 0 && "first input reported")`;

/** Whether the page is hidden: a hidden page presents no frame, so it reports no first input (#453). */
const IS_HIDDEN = `document.visibilityState === "hidden"`;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * What `read` answers within `ms`, or null. A read that never answers, such
 * as an animation frame in a tab nobody shows, still ends at the backstop.
 */
async function answerWithin(read, ms) {
  let timer;
  const outOfTime = new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); });
  try {
    return await Promise.race([read(), outOfTime]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The first of `read`'s answers that holds, asked every `everyMs`; past the
 * backstop, an error naming `what`, or what `what()` says once it is past.
 */
async function pollUntil(read, what) {
  const deadline = Date.now() + WAIT_BACKSTOP.ms;
  for (;;) {
    const timeLeft = deadline - Date.now();
    const seen = timeLeft > 0 ? await answerWithin(read, timeLeft) : null;
    if (seen?.held) return seen;
    if (Date.now() >= deadline) throw new Error(`${typeof what === "function" ? what() : what} (waited ${WAIT_BACKSTOP.ms} ms)`);
    await pause(WAIT_BACKSTOP.everyMs);
  }
}

/**
 * The waits of the tab that `sendToTab` sends CDP commands to. The tab's
 * events go through `watch`, so the waits know the requests in flight.
 */
export class TabWaits {
  #sendToTab;
  /** The tab's requests in flight by their ids: each one's address, and the document load it belongs to. */
  #inFlight = new Map();
  /** The document the last wait read the tab on, the first input's wait aside: the one a gesture leaves. */
  #documentSeen = null;
  /** Chrome's reply once every document the tab opens from here on counts its smooth scrolls. */
  #smoothScrollsWatched = null;

  constructor(sendToTab) {
    this.#sendToTab = sendToTab;
  }

  /**
   * Counts the tab's requests in flight from its network events. A request
   * the document left was making is cancelled with it and Chrome reports no
   * end to it, so a new document in the tab drops every request not its own.
   */
  watch = ({ method, params }) => {
    if (method === "Network.requestWillBeSent")
      this.#inFlight.set(params.requestId, { url: params.request.url, loaderId: params.loaderId });
    if (method === "Network.loadingFinished" || method === "Network.loadingFailed") this.#inFlight.delete(params.requestId);
    if (method === "Page.frameNavigated" && !params.frame.parentId) this.#forgetRequestsNotOf(params.frame.loaderId);
  };

  /** Sends the navigation and returns once the new document has drawn. */
  goto = async (url) => {
    const left = await this.readDocumentShown();
    await this.navigate(url);
    await this.#waitUntilNewDocumentDrawnAfter(left);
  };

  /** Sends the navigation and returns at once, for a read before the page's script runs. */
  navigate = async (url) => {
    this.#documentSeen = null;
    await this.#watchSmoothScrolls();
    const { errorText } = await this.#sendToTab("Page.navigate", { url });
    if (errorText) throw new Error(`${url} did not load: ${errorText}`);
  };

  /** Reads `condition` in the page until it holds, and returns its value. */
  waitUntil = async (condition, what) => (await this.#waitUntilReadHolds(() => this.#readOnce(condition), what)).held;

  /** Waits until no animation or transition runs, no smooth scroll goes on, the scroll is still, and no request is in flight. */
  waitUntilAtRest = async () => {
    const readAtRest = async () => {
      const seen = await this.#readOnce(AT_REST);
      return this.#inFlight.size === 0 ? seen : null;
    };
    await this.#waitUntilReadHolds(readAtRest, () => `the page never came to rest: ${this.#inFlight.size === 0
      ? "an animation ran, a smooth scroll went on, or the scroll moved"
      : `requests stayed in flight (${[...this.#inFlight.values()].slice(0, 3).map((r) => r.url).join(", ")})`}`);
  };

  /** After a gesture that loads a document: waits until the tab stands on a
   * document other than the one the last wait read, and it has drawn. */
  waitUntilNewDocumentDrawn = async () => {
    if (this.#documentSeen === null) throw new Error("no wait has read the document the gesture left: wait on it before the gesture");
    await this.#waitUntilNewDocumentDrawnAfter(this.#documentSeen);
  };

  /** Reads and returns the document the tab shows, kept as the one the tab was last seen on. */
  readDocumentShown = () => this.waitUntil(DOCUMENT_SHOWN, "the tab stood on no document");

  /**
   * Waits until the document `left` has reported its first input, the tab
   * stands on another (a gesture on `left` loaded one), or `hasOpenedATab()`
   * says the page opened a tab since the gesture, and returns which:
   * "first input reported", "document left" or "tab opened". Once a document
   * has reported its first input, the wait reads once. It keeps the document
   * the tab was last seen on as it was, so `waitUntilNewDocumentDrawn` after
   * it still waits for a document other than `left`.
   */
  waitUntilFirstInputReportedOrLeftOrTabOpened = async (left, hasOpenedATab) => {
    let lastReadHidden = false;
    const read = async () => {
      // A gesture that opened a tab took effect; the page may never record its first input (#453).
      if (hasOpenedATab()) return { held: "tab opened" };
      const seen = await this.#readOnce(buildFirstInputReportedOrLeftCheck(left));
      if (!seen?.held) lastReadHidden = (await this.#readOnce(IS_HIDDEN))?.held === true;
      return seen;
    };
    const ended = await pollUntil(read, () => `the page never reported its first input${lastReadHidden
      ? ": it was hidden, so it presented no frame (#453)" : ""}`);
    return ended.held;
  };

  /** From the tab's first navigation on, every document it opens counts its smooth scrolls; asked once. */
  #watchSmoothScrolls() {
    this.#smoothScrollsWatched ??= this.#sendToTab("Page.addScriptToEvaluateOnNewDocument", { source: WATCH_SMOOTH_SCROLLS });
    return this.#smoothScrollsWatched;
  }

  #forgetRequestsNotOf(loaderId) {
    for (const [requestId, request] of this.#inFlight)
      if (request.loaderId !== loaderId) this.#inFlight.delete(requestId);
  }

  #waitUntilNewDocumentDrawnAfter(left) {
    return this.#waitUntilReadHolds(() => this.#readOnce(buildNewDocumentDrawnCheck(left)), "no new document drew its first screen");
  }

  /** Waits until `read` holds and returns what it read, its document kept as the one the tab was last seen on. */
  async #waitUntilReadHolds(read, what) {
    const seen = await pollUntil(read, what);
    this.#documentSeen = seen.document;
    return seen;
  }

  /** `condition` read once in the page, with the document it ran in; null
   * when Chrome refused the read because the document was being replaced. */
  async #readOnce(condition) {
    const expression = `(${readHeldWithDocumentInPage})((\n${condition}\n), ${readDocumentShownInPage})`;
    let reply;
    try {
      reply = await this.#sendToTab("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    } catch (e) {
      if (REPLACED_CONTEXT.test(e.message)) return null;
      throw new Error(`the page could not read ${condition}: ${e.message}`);
    }
    const thrown = reply.exceptionDetails;
    if (thrown) throw new Error(`${condition} threw in the page: ${thrown.exception?.description ?? thrown.text}`);
    return reply.result.value;
  }
}
