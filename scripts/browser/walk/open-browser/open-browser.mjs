// @level infrastructure
import { closeChrome, launchChrome, readCpuSlowdown, sweepStaleProfiles } from "../../chrome/chrome-launch.mjs";
import { DevToolsConnection } from "../../connection/devtools-connection.mjs";
import { closeOnExit } from "../../exit-register/close-on-exit.mjs";
import { answerRequestsOfWhatThePageOpens, openTab } from "../../tab/open-tab.mjs";
import { readTrafficCounterAnswers } from "../traffic-counter/traffic-counter.mjs";
import { WalkLog } from "../walk-log/walk-log.mjs";

/**
 * The requests a walk's tabs answer, let go on or refuse: the traffic
 * counter's answered as `trafficCounter` asks, read from disk for Cloudflare's
 * copy; the walked site's own origin `siteOrigin` let go on; every other
 * address refused.
 *
 * @returns {import("../../tab/open-tab.mjs").AnsweredRequests}
 */
function readAnswersOnTheSite(trafficCounter, siteOrigin) {
  return { ...readTrafficCounterAnswers(trafficCounter), staysOnTheSite: (url) => new URL(url).origin === siteOrigin };
}

/**
 * Headless Chrome in a fresh profile, attached over CDP, with one tab open on
 * `walk.screen`: that tab's page, the log its tabs keep across the walk, and
 * the close that ends the browser. Every tab, and every tab or worker a page
 * opens, answers the traffic counter's requests itself as
 * `walk.trafficCounter` asks, lets requests to the walked site's origin
 * `siteOrigin` go on, and refuses any other, naming it among the walk's errors.
 *
 * The viewport is set through CDP's `Emulation.setDeviceMetricsOverride`,
 * because `--window-size` does not reach the page's layout.
 * `BROWSER_CPU_SLOWDOWN` slows every tab.
 *
 * @param {object} walk The walk's options, as `walkSite` takes them, each left out at its default.
 * @param {string} siteOrigin
 */
export async function openBrowser(walk, siteOrigin) {
  const { screen, network, scrollbars, shiftRegion, trafficCounter } = walk;
  const answeredRequests = readAnswersOnTheSite(trafficCounter, siteOrigin);
  sweepStaleProfiles();
  const cpuSlowdown = readCpuSlowdown();
  const chrome = await launchChrome({ scrollbars });
  const closeBrowser = closeOnExit(() => closeChrome(chrome));
  let connection;
  try {
    connection = await DevToolsConnection.open(chrome.devToolsUrl);
  } catch (error) {
    closeBrowser();
    throw error;
  }
  const close = closeOnExit(() => {
    connection.close();
    closeBrowser();
  });
  const walkLog = new WalkLog();
  // Before any tab: the connection hands a browser message to its listeners in
  // the order they came, so the request handling hears a tab a page opened, and
  // pauses its requests, before a gesture's wait can end on that tab.
  await answerRequestsOfWhatThePageOpens(connection, { answers: answeredRequests, walkLog });
  const page = await openTab(connection, { screen, network, cpuSlowdown, shiftRegion, answeredRequests, walkLog });
  walkLog.showTab(page);
  return { page, walkLog, close };
}
