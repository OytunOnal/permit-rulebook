// @level main
import { configDefaults, defineConfig } from "vitest/config";
import { breakpointWidthsStep } from "./src/lib/breakpoint-widths.js";

/**
 * Vitest stubs CSS imports to empty by default, which would make the route
 * page's inlined token block empty in the suite while it is correct in the
 * build — a test that passes for the wrong reason, or fails for one. The page
 * imports `tokens.css?raw` and `identity.css?raw` (Standards review,
 * 2026-09-07), so the suite has to read them the same way the build does.
 *
 * The timeout is sized for a two-vCPU CI runner, several times slower than a
 * developer's machine, where Vitest's default 5 s is too tight for a property
 * test that grows. It matches the data repository's: one number, both repos.
 * The tests that drive a real browser ask for a longer timeout of their own,
 * which overrides this; what the default protects is everything else.
 */
export default defineConfig({
  // The suite's sheets get the build's breakpoint widths, so a page drawn here
  // carries what the reader gets (#388).
  plugins: [breakpointWidthsStep()],
  test: {
    css: true,
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // Several test files drive a real browser, and parallel Chrome launches
    // contend for the machine until suites that pass alone fail together.
    // Four workers is enough parallelism to keep the suite quick and few
    // enough that the launches do not fight; a flaky suite is a suite nobody
    // reads.
    maxWorkers: 4,
    // The suite reads this checkout's tree alone (#239): `.claude/` holds
    // Claude Code's own files, a builder's worktree among them, and `.run/`
    // the agents' scratch, suites included. The same homes as
    // `dependency-rules.md`'s `## Ignore`, which ESLint mirrors; Vitest keeps
    // its own list, since the rest of that one would hide nothing it reads.
    exclude: [...configDefaults.exclude, ".claude/**", ".run/**"],
  },
});
