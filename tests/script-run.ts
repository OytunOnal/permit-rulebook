import { expect } from "vitest";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * A command run as a person runs it by hand: node on the words `package.json`
 * gives a script, from the site's root. What the cases that run the hand
 * commands share.
 */

const root = fileURLToPath(new URL("..", import.meta.url));

/** How one run ended: its exit code and everything it printed. */
export type CommandRun = { status: number; out: string };

/** What `npm run <name>` hands node: the script's words after `node`. */
export function readScriptArguments(name: string): string[] {
  const scripts = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts;
  const words = String(scripts[name] ?? "").split(" ").filter(Boolean);
  expect(words[0], `package.json's script ${name} is not a node command`).toBe("node");
  return words.slice(1);
}

/** A child's exit code from execFile's error: 0 for none, 1 when it never gave a number (not started, killed). */
function readExitCode(error: Error | null): number {
  if (!error) return 0;
  const code = (error as { code?: unknown }).code;
  return typeof code === "number" ? code : 1;
}

/**
 * node run on `args` from the site's root under `env`, its exit code and
 * everything it printed. Asynchronous, so a run that takes minutes holds no
 * event loop.
 */
export function runNode(args: string[], env: NodeJS.ProcessEnv = process.env): Promise<CommandRun> {
  return new Promise((resolve) => {
    execFile(process.execPath, args, { cwd: root, encoding: "utf8", env, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({ status: readExitCode(error), out: `${stdout}${stderr}` });
    });
  });
}
