import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { DESK, walkSite } from "../scripts/browser/browser.mjs";
import { runInThrowawayFolder } from "./throwaway-folder.js";

/**
 * A walk whose Chrome fails before the walk begins (`walkSite`, from
 * `scripts/browser/browser.mjs`) leaves nothing of it behind: not the
 * browser's process, not its profile folder.
 *
 * A stand-in stands for Chrome, reached the way the walk finds Chrome:
 * `CHROME_PATH` names it. It makes the profile folder it is handed, writes
 * its pid and that folder to the file `STAND_IN_CHROME_LAUNCH` names, and
 * then fails the way `STAND_IN_CHROME_FAILURE` says; it inherits both from
 * this process, as Chrome inherits the walk's environment. On Windows it is a
 * small program compiled with the C# compiler Windows ships, since Node will
 * not spawn a `.cmd` without a shell; elsewhere a shell script.
 */

/** How the stand-in fails. */
type Failure =
  /** Says nothing and keeps running, until the launcher gives up on it. */
  | "silent"
  /** Reports an endpoint nothing listens on, and keeps running. */
  | "dead-endpoint"
  /** Leaves a folder in its profile that its user cannot empty, and exits. */
  | "held-folder";

/** An endpoint on the discard port, where nothing on a test machine listens. */
const DEAD_ENDPOINT = "ws://127.0.0.1:9/devtools/browser/stand-in";

/** The folder in the profile the `held-folder` stand-in leaves, which holds one file. */
const HELD = "held";

/** The C# compiler every Windows 10 and 11 ships with .NET Framework 4. */
const CSC = "C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe";

/** The stand-in as a POSIX shell script. */
const SHELL_STAND_IN = `#!/bin/sh
for a in "$@"; do case "$a" in --user-data-dir=*) profile="\${a#--user-data-dir=}";; esac; done
mkdir -p "$profile/Default"
printf '%s\\n%s\\n' "$$" "$profile" > "$STAND_IN_CHROME_LAUNCH"
case "$STAND_IN_CHROME_FAILURE" in
  dead-endpoint) echo "DevTools listening on ${DEAD_ENDPOINT}" >&2 ;;
  held-folder) mkdir "$profile/${HELD}"; : > "$profile/${HELD}/file"; chmod 555 "$profile/${HELD}"; exit 3 ;;
esac
exec sleep 600
`;

/** The stand-in in C#; run with no profile, it ends at once. It knows no `held-folder`: see that case. */
const CSHARP_STAND_IN = `using System; using System.IO; using System.Threading;
static class StandIn {
  static int Main(string[] args) {
    string profile = null;
    foreach (string a in args) if (a.StartsWith("--user-data-dir=")) profile = a.Substring("--user-data-dir=".Length);
    if (profile == null) return 0;
    Directory.CreateDirectory(Path.Combine(profile, "Default"));
    string launch = Environment.GetEnvironmentVariable("STAND_IN_CHROME_LAUNCH");
    File.WriteAllText(launch, System.Diagnostics.Process.GetCurrentProcess().Id + "\\n" + profile + "\\n");
    if (Environment.GetEnvironmentVariable("STAND_IN_CHROME_FAILURE") == "dead-endpoint") {
      Console.Error.WriteLine("DevTools listening on ${DEAD_ENDPOINT}");
      Console.Error.Flush();
    }
    Thread.Sleep(Timeout.Infinite);
    return 0;
  }
}
`;

/** The stand-in for Chrome, made in `folder`: its path. */
function makeStandInChrome(folder: string): string {
  if (process.platform !== "win32") {
    const path = join(folder, "stand-in-chrome");
    writeFileSync(path, SHELL_STAND_IN, { mode: 0o755 });
    return path;
  }
  // Not `chrome.exe`: a program by that name, run from anywhere, ended at
  // once with code 79 on a developer's machine (2026-12-11), before a line of
  // its own ran.
  const source = join(folder, "stand-in-chrome.cs");
  const path = join(folder, "stand-in-chrome.exe");
  writeFileSync(source, CSHARP_STAND_IN);
  execFileSync(CSC, ["/nologo", `/out:${path}`, source]);
  // Run once before any case: the first run of a program just compiled took
  // 25 s on that machine, its scan for malware, which the silent case's 30 s
  // would have to hold on top of its own.
  execFileSync(path);
  return path;
}

/** The pid and the profile folder the stand-in wrote when it was launched. */
function readLaunch(launchFile: string): { pid: number; profile: string } {
  const [pid, profile] = readFileSync(launchFile, "utf8").split("\n");
  return { pid: Number(pid), profile: profile! };
}

/** Whether the process of `pid` still runs. */
function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Ends what a case's stand-in left, whatever the case found: its process and its profile. */
function sweepLaunch(launchFile: string): void {
  if (!existsSync(launchFile)) return;
  const { pid, profile } = readLaunch(launchFile);
  if (isRunning(pid)) process.kill(pid);
  if (existsSync(join(profile, HELD))) chmodSync(join(profile, HELD), 0o755);
  rmSync(profile, { recursive: true, force: true });
}

/** A walk of an address nothing serves: the walk never reaches it, failing at the browser first. */
const WALK = { site: { address: "http://127.0.0.1:9/" }, screen: DESK };

const saved = {
  CHROME_PATH: process.env.CHROME_PATH,
  STAND_IN_CHROME_LAUNCH: process.env.STAND_IN_CHROME_LAUNCH,
  STAND_IN_CHROME_FAILURE: process.env.STAND_IN_CHROME_FAILURE,
};
let standInFolder = "";

beforeAll(() => {
  standInFolder = mkdtempSync(join(tmpdir(), "permit-rulebook-stand-in-chrome-"));
  process.env.CHROME_PATH = makeStandInChrome(standInFolder);
});

afterEach(() => {
  delete process.env.STAND_IN_CHROME_LAUNCH;
  delete process.env.STAND_IN_CHROME_FAILURE;
});

afterAll(() => {
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  rmSync(standInFolder, { recursive: true, force: true });
});

/** `body` with the stand-in set to fail as `failure` says, handed the file its launch goes to; what it left, swept after. */
async function runWithStandIn(failure: Failure, body: (launchFile: string) => Promise<void>): Promise<void> {
  await runInThrowawayFolder(async (folder) => {
    const launchFile = join(folder, "launch.txt");
    process.env.STAND_IN_CHROME_LAUNCH = launchFile;
    process.env.STAND_IN_CHROME_FAILURE = failure;
    try {
      await body(launchFile);
    } finally {
      sweepLaunch(launchFile);
    }
  });
}

/** A walk on a Chrome that fails as `failure` says throws, and leaves neither its process nor its profile. */
async function expectNothingLeftWhenChrome(failure: Failure): Promise<void> {
  await runWithStandIn(failure, async (launchFile) => {
    await expect(walkSite(WALK, async () => {})).rejects.toBeDefined();
    const { pid, profile } = readLaunch(launchFile);
    // Asked until it holds: a killed process is gone once the system has
    // ended it, which is just after the kill returns.
    await expect.poll(() => isRunning(pid), { message: `the stand-in Chrome (pid ${pid}) is still running`, timeout: 5_000 })
      .toBe(false);
    expect(existsSync(profile), `the profile ${profile} is still there`).toBe(false);
  });
}

describe("a walk whose Chrome fails before the walk begins", () => {
  // The launcher gives a silent Chrome 30 s to report its endpoint.
  it("closes a Chrome that reports no DevTools endpoint, and removes its profile",
    () => expectNothingLeftWhenChrome("silent"), 50_000);
  it("closes a Chrome whose DevTools endpoint cannot be connected to, and removes its profile",
    () => expectNothingLeftWhenChrome("dead-endpoint"));

  // On Windows every way found for a folder to refuse its removal, a delete
  // the folder's permissions deny included, fails as EPERM or EBUSY: the
  // codes of a profile its browser still holds, which are left for a later
  // sweep. No other failure is there to raise.
  it.skipIf(process.platform === "win32")(
    "throws a profile's removal that fails for another reason than its browser holding it",
    () => runWithStandIn("held-folder", async () => {
      await expect(walkSite(WALK, async () => {})).rejects.toMatchObject({ code: "EACCES" });
    }));
});
