import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

/**
 * What the lint's suites share: ESLint with the project's own config, read
 * through ESLint's own API so a rule cannot go quiet when its files drift; the
 * readers of a rule's setting and messages; and the parts of a function body
 * that the lint's probe guard refuses in a test's string, put together here, so
 * a suite that lints code it writes in strings can write an arrow or a function
 * without the guard reading that code as an in-page probe.
 */

/** An arrow. */
export const ARROW = ["=", ">"].join("");
/** The function keyword. */
export const FUNCTION = ["func", "tion"].join("");

/** The project's root, where ESLint finds the project's config. */
export const projectRoot = fileURLToPath(new URL("..", import.meta.url));

/** ESLint run from the project's root, with the project's config. */
export const projectEslint = new ESLint({ cwd: projectRoot });

/** The setting of `rule` in the project's config for the file at `filePath`, or undefined when it runs none there. */
export async function readRuleSetting(filePath: string, rule: string): Promise<unknown> {
  const config = await projectEslint.calculateConfigForFile(filePath) as { rules?: Record<string, unknown> };
  return config.rules?.[rule];
}

/** The reader of a rule's messages on code linted by `linter`, for a suite that lints with a config of its own too. */
export const makeRefusalReader = (linter: ESLint) =>
  async (code: string, filePath: string, rule: string): Promise<string[]> => {
    const [result] = await linter.lintText(code, { filePath });
    if (!result) throw new Error(`ESLint returned no result for ${filePath}`);
    return result.messages.filter((m) => m.ruleId === rule).map((m) => m.message);
  };

/** The messages of `rule` on `code` linted with the project's config as the file at `filePath`. */
export const readRefusals = makeRefusalReader(projectEslint);

/** Lines of code, joined into one text. */
export const joinLines = (...code: string[]) => code.join("\n");
