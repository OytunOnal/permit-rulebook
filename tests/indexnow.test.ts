import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import dataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";
import { sitemapEntries, sitemapXml } from "../src/lib/sitemap.js";
import { absolute } from "../src/lib/site.js";
import { findOnPath } from "../scripts/find-on-path.mjs";
import { readText } from "./read-text.js";
import { jobOf, pagesYaml as pages } from "./workflow-text.js";
import { inThrowawayFolder } from "./throwaway-folder.js";
import { warnBuildNotTested, whyNoBuild } from "./why-no-build.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";

/**
 * The deploy tells Bing what changed (IndexNow).
 *
 * Bing reads the sitemap on its own clock; the site rebuilds daily and takes
 * several slices a week. IndexNow is the protocol Bing accepts for "these
 * addresses changed": a public key file at the root and one POST after each
 * deploy. No account, no secret — so the whole of it is a committed file, one
 * job in the Pages workflow, and the record of what is sent and to whom.
 *
 * Every case here reads what ships: the file in `public/`, the workflow text,
 * the built `dist/`, and the two documents that say it out loud.
 */

const root = fileURLToPath(new URL("..", import.meta.url));
const publicDir = join(root, "public");
const dist = join(root, "dist");
/** Why the built site cannot be read here, or null when it can. */
const noBuild = whyNoBuild("dist/");
if (noBuild) warnBuildNotTested("the key file in the built site", noBuild);
const ds = dataset as unknown as Dataset;

/** The key file's name IS the key: 32 lowercase hex characters, `.txt`. */
const KEY_FILE = /^([0-9a-f]{32})\.txt$/;
const keyFiles = readdirSync(publicDir).filter((f) => KEY_FILE.test(f));

describe("a key file at the root", () => {
  it("exactly one public/<32 lowercase hex>.txt", () => {
    expect(keyFiles, "no IndexNow key file in public/ — generate one: 32 lowercase hex").toHaveLength(1);
  });

  it("whose content is the key — the same string as its name", () => {
    const [file] = keyFiles;
    const key = KEY_FILE.exec(file!)![1]!;
    const content = readFileSync(join(publicDir, file!), "utf8");
    // A trailing newline is tolerated by the protocol; a carriage return or a
    // second line is not the key.
    expect(content).toMatch(/^[0-9a-f]{32}\n?$/);
    expect(content.trim()).toBe(key);
  });

  it.skipIf(noBuild !== null)("and the build serves it verbatim at the root", () => {
    const [file] = keyFiles;
    expect(existsSync(join(dist, file!)), `dist/${file} — public/ is not being copied`).toBe(true);
    expect(readFileSync(join(dist, file!), "utf8")).toBe(readFileSync(join(publicDir, file!), "utf8"));
  });
});

describe("one job after a green deploy", () => {
  const job = jobOf(pages, "indexnow");

  it("runs after both the build and the deploy, and never fails the run", () => {
    expect(job, "pages.yml has no job \"indexnow\"").not.toBe("");
    expect(job).toMatch(/^\s{4}needs: \[build, deploy\]$/m);
    // A notification must never fail a deploy: the job as a whole is allowed
    // to fail, and the step exits 0 whatever Bing answers.
    expect(job).toMatch(/^\s{4}continue-on-error: true$/m);
  });

  it("asks for the least it needs, explicitly", () => {
    expect(job).toMatch(/^\s{4}permissions:\n\s{6}contents: read$/m);
    expect(job).not.toMatch(/: write/);
  });

  it("fires only on a real deploy — a first attempt of push, schedule or dispatch", () => {
    expectFiresOnlyOnARealDeploy(job);
  });

  it("posts once to IndexNow with curl, and prints the status", () => {
    expectPostsOnceWithCurl(job);
  });

  it("sends the four fields the protocol names", () => {
    for (const field of ["host", "key", "keyLocation", "urlList"])
      expect(job, `the body has no "${field}"`).toMatch(new RegExp(`--arg(?:json)? ${field} `));
  });

  it("reads the key from the committed file and types it nowhere", () => {
    expectKeyReadFromTheFileAlone(job);
  });

  it("announces the addresses the build read from dist/sitemap.xml", () => {
    expectAnnouncesTheSitemapsAddresses(job);
  });
});

/** Checks the indexnow job fires only on a first attempt of a push, schedule or dispatch deploy. */
function expectFiresOnlyOnARealDeploy(job: string): void {
  expect(job).toContain("success()");
  expect(job).toContain("github.run_attempt == 1");
  for (const event of ["push", "schedule", "repository_dispatch"])
    expect(job, `the ${event} deploy is not announced`).toContain(`github.event_name == '${event}'`);
  // Neither a manual preview nor a re-run that deployed nothing.
  expect(job).not.toContain("workflow_dispatch");
  // The data-commit condition belongs to the lock, not to the announcement.
  expect(job).not.toContain("needs.build.outputs.built");
}

/** Checks the indexnow job posts once to IndexNow with curl in a shell, and prints the status. */
function expectPostsOnceWithCurl(job: string): void {
  expect(job).toContain("https://api.indexnow.org/indexnow");
  expect(job).toMatch(/curl .*-X POST/);
  expect(job).toContain("Content-Type: application/json; charset=utf-8");
  expect(job).toMatch(/-w '%\{http_code\}'/);
  // No action does the talking — the step is a shell and curl.
  expect(job).not.toMatch(/uses: (?!actions\/checkout@)/);
}

/** Checks the indexnow job reads the key from the committed file, and the workflow types it nowhere. */
function expectKeyReadFromTheFileAlone(job: string): void {
  // The file is found by the shape of its name, and the name is the key.
  expect(job).toContain("public/");
  expect(job).toContain("[0-9a-f]{32}");
  // The whole workflow carries no 32-hex literal: the key lives in one
  // place, and `keyLocation` is spelled from the same filename.
  expect(pages).not.toMatch(/(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/);
  expect(job).toContain('"${SITE_URL%/}/${key}.txt"');
}

/** Checks the indexnow job announces, through the environment, the addresses the build read from the sitemap. */
function expectAnnouncesTheSitemapsAddresses(job: string): void {
  const build = jobOf(pages, "build");
  expect(build).toContain("dist/sitemap.xml");
  expect(build).toMatch(/^\s{6}urls: \$\{\{ steps\.\w+\.outputs\.urls \}\}$/m);
  // Through the environment, never interpolated into the script body.
  expect(job).toContain("URLS: ${{ needs.build.outputs.urls }}");
  expect(job).not.toContain("$URLS: ${{");
}

/**
 * A POSIX shell with grep, sed and git, for the cases that run a workflow's
 * own shell lines: the CI runner has one; on Windows, Git's own bash serves,
 * if present. Else bash from PATH's absolute folders, never the folder the run
 * stands in. Null when none answers.
 */
const posixShellPath: string | null = (() => {
  const onPath = findOnPath(process.platform === "win32" ? "bash.exe" : "bash");
  const candidates = ["C:\\Program Files\\Git\\bin\\bash.exe", ...(onPath === undefined ? [] : [onPath])];
  for (const candidate of candidates) {
    try {
      if (execFileSync(candidate, ["-c", "echo ok"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() === "ok")
        return candidate;
    } catch { /* try the next */ }
  }
  return null;
})();

/**
 * The extraction is the workflow's own `grep | sed`, run over a real sitemap,
 * against the list the site builds it from, in a POSIX shell.
 */
describe.skipIf(!posixShellPath)("the workflow's own extraction reads every <loc> and nothing else", () => {
  it("grep | sed over the built sitemap yields exactly the sitemap's addresses", async () => {
    const line = pages.split("\n").find((l) => l.includes("grep -o '<loc>"));
    expect(line, "the build job does not extract <loc> from the sitemap").toBeDefined();
    // The expression up to the JSON step, which needs jq and is not what is
    // under test here: the shell half is where a quote goes wrong.
    const expression = line!.trim().replace(/^\w+=\$\(/, "").split("| jq")[0]!.replace("dist/sitemap.xml", "sitemap.xml");
    await inThrowawayFolder((dir) => {
      writeFileSync(join(dir, "sitemap.xml"), sitemapXml(ds, PINNED_WATCH_STATE));
      const out = execFileSync(posixShellPath!, ["-c", expression], { cwd: dir, encoding: "utf8" }).trim().split("\n");
      expect(out).toEqual(sitemapEntries(ds, PINNED_WATCH_STATE).map((e) => absolute(e.path)));
      expect(out.length).toBeGreaterThan(20);
    });
  });
});

describe("recorded where a reader can see it", () => {
  it("README says what is sent and to whom", () => {
    const readme = readText(join(root, "README.md"));
    expect(readme).toContain("IndexNow");
    expect(readme).toMatch(/Bing/);
  });

  it("the threat model accepts the public key in one row", () => {
    const threats = readText(join(root, "docs", "roadkeeper", "threats.md"));
    const row = threats.split("\n").find((l) => l.startsWith("|") && l.includes("IndexNow"));
    expect(row, "threats.md has no IndexNow row").toBeDefined();
    expect(row).toMatch(/\*\*Accepted, because\*\*/);
    expect(row).toMatch(/public/);
  });
});
