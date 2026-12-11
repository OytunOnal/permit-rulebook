// @level main
import { readFileSync } from "node:fs";
import astro from "eslint-plugin-astro";
import tseslint from "typescript-eslint";
import { preset } from "./roadkeeper-lint/lint.mjs";

/** What `docs/roadkeeper/dependency-rules.md`'s `## Ignore` skips, Roadkeeper's own copy, and the copy of Cloudflare's traffic counter. */
const IGNORED = [
  "src/*.d.ts", "dist/**", ".astro/**", ".run/**", "docs/**", ".claude/**", "tests/traffic-counter/beacon.min.js", "roadkeeper-lint/**",
];

/** TypeScript: the `.ts` files and the scripts inside the pages. */
const TYPESCRIPT = ["src/**/*.ts", "scripts/**/*.ts", "tests/**/*.ts", "src/pages/**/*.astro/*.ts"];

/** Roadkeeper's shape limits hold over the code, the scripts and the tests, the pages' scripts included. */
const SHAPED = ["src/**", "scripts/**", "tests/**"];

/** The files over Roadkeeper's 400 lines, each held to its count until it is paid off (Roadkeeper's Ceilings). */
const ceilings = JSON.parse(readFileSync(new URL("docs/roadkeeper/ceilings.json", import.meta.url), "utf8"));

/** What a refused fixed wait says to write instead: the harness's waits (#230). */
const FIXED_WAIT =
  "a fixed wait: wait on what the page does, with page.waitUntil(condition, what) or page.waitUntilAtRest(); "
  + "to read the page before its script runs, page.navigate(url), then waitUntil";

/** Where Node keeps its timers as promises, each of them a sleep: taken in any way, refused. */
const TIMER_PROMISES = ["timers/promises", "node:timers/promises"];

/** The timers that can hold a promise back. */
const TIMERS = ["setTimeout", "setInterval"];

/** The calls that open a page: given a time, a sleep after it. */
const NAVIGATIONS = ["goto", "navigate"];

/** The name a call is made by: `f(…)` or `x.f(…)`. */
function findCalledName({ callee }) {
  if (callee.type === "Identifier") return callee.name;
  return callee.type === "MemberExpression" && !callee.computed ? callee.property.name : null;
}

/** Whether the function `fn` is the one a `new Promise(…)` is made with. */
function isPromiseExecutor(fn) {
  const made = fn.parent;
  const isNewPromise = made.type === "NewExpression" && made.callee.type === "Identifier" && made.callee.name === "Promise";
  return isNewPromise && made.arguments[0] === fn;
}

/** The variable `identifier` names, looked up from the scope it stands in; null for a global. */
function variableOf(sourceCode, identifier) {
  for (let scope = sourceCode.getScope(identifier); scope; scope = scope.upper) {
    const found = scope.set.get(identifier.name);
    if (found) return found;
  }
  return null;
}

/** What `identifier`'s value is handed to: the name a declaration or an assignment gives it; null when neither. */
function handedTo(identifier) {
  const { parent } = identifier;
  if (parent.type === "VariableDeclarator" && parent.init === identifier) return parent.id;
  if (parent.type === "AssignmentExpression" && parent.right === identifier) return parent.left;
  return null;
}

/** The variable `reference` hands its value to, as `const done = resolve` or `release = resolve` do; null when none. */
function aliasOf(sourceCode, { identifier }) {
  const target = handedTo(identifier);
  return target?.type === "Identifier" ? variableOf(sourceCode, target) : null;
}

/** A promise's `resolve` and every variable it is handed to, each read and written where the file does. */
function resolveAndItsAliases(sourceCode, resolve) {
  const known = new Set([resolve]);
  for (const variable of known)
    for (const reference of variable.references) {
      const alias = aliasOf(sourceCode, reference);
      if (alias) known.add(alias);
    }
  return [...known];
}

/**
 * A test waits on an event, never a sleep (`ROADKEEPER_STANDARDS.md`, Tests; #230,
 * rulings 2 and 11): a timer handed a promise's `resolve`, under its own name
 * or another, Node's promised timers, and a navigation given a time are
 * refused. A timer doing other work, such as a fake server holding a response
 * back, is not a wait, and a timer written in an expression sent to the page
 * is text.
 */
const noFixedWait = {
  create: (context) => {
    const { sourceCode } = context;
    const refuse = (node) => context.report({ node, message: FIXED_WAIT });
    const timers = [];
    const resolves = [];
    return {
      CallExpression(node) {
        const name = findCalledName(node);
        if (TIMERS.includes(name)) timers.push(node);
        if (NAVIGATIONS.includes(name) && node.arguments.length > 1) refuse(node);
      },
      "ArrowFunctionExpression, FunctionExpression"(fn) {
        const [resolve] = fn.params;
        if (isPromiseExecutor(fn) && resolve?.type === "Identifier") resolves.push(variableOf(sourceCode, resolve));
      },
      ImportDeclaration(node) { if (TIMER_PROMISES.includes(node.source.value)) refuse(node); },
      ImportExpression(node) { if (TIMER_PROMISES.includes(node.source.value)) refuse(node); },
      "Program:exit"() {
        const handed = resolves.flatMap((resolve) => resolveAndItsAliases(sourceCode, resolve))
          .flatMap((variable) => variable.references.map(({ identifier }) => identifier.range));
        for (const timer of timers)
          if (handed.some(([from, to]) => from >= timer.range[0] && to <= timer.range[1])) refuse(timer);
      },
    };
  },
};

/** The walk's own suite, the one test file that reads the walk's errors on purpose. */
export const THE_WALKS_SUITE = "tests/walk-site.test.ts";

/** The option that turns the walk's check of its pages' errors off. */
const ERRORS_EXPECTED = "errorsExpected";

/** What a refused `errorsExpected` says instead. */
const ERRORS_EXPECTED_REFUSED =
  `${ERRORS_EXPECTED}: the walk fails on any page's error by itself, naming the page's address; `
  + `only the walk's own suite (${THE_WALKS_SUITE}) reads the errors on purpose`;

/** The name a property's key or a member's property gives, written as a name or a string; null when computed. */
function findKeyName(key, computed) {
  if (key.type === "Identifier" && !computed) return key.name;
  return key.type === "Literal" ? key.value : null;
}

/**
 * The walk checks every page it opened for errors (#353, ruling 7 on #288): a
 * test that names `errorsExpected` as an object's key or as a member is refused.
 */
const noErrorsExpected = {
  create: (context) => {
    const refuseIfItIsTheOption = (node, name) => {
      if (name === ERRORS_EXPECTED) context.report({ node, message: ERRORS_EXPECTED_REFUSED });
    };
    return {
      Property(node) { refuseIfItIsTheOption(node, findKeyName(node.key, node.computed)); },
      MemberExpression(node) { refuseIfItIsTheOption(node, findKeyName(node.property, node.computed)); },
    };
  },
};

/** The plugin `walks`: its one rule refuses `errorsExpected` in a test. */
export const walksPlugin = { rules: { "no-errors-expected": noErrorsExpected } };

/** The code and the scripts, where a file is named for its main export; a page named `index` is a route, outside them. */
const FILES_NAMED_FOR_THEIR_EXPORT = ["src/lib/**/*.ts", "src/lib/**/*.mjs", "scripts/**/*.ts", "scripts/**/*.mjs"];

/** The name `index`, with any extension, read off a path's last part: the name that says nothing of what a file does. */
const INDEX_FILE_NAME = /(^|[\\/])index\.[^\\/]+$/;

/**
 * A file is named for its main export (`ROADKEEPER_STANDARDS.md`, Names; #309,
 * rulings 2 and 3): one named `index` says nothing of what it does, so it is
 * refused, once, at its first line.
 */
const noIndexFile = {
  create: (context) => ({
    Program(node) {
      if (INDEX_FILE_NAME.test(context.filename))
        context.report({ node, message: "Name the file for its main export, not `index` (ROADKEEPER_STANDARDS.md › Names)." });
    },
  }),
};

/** `InterviewPage`, the one place in tests and scripts that knows the record and the question card (#475, Q437). */
const THE_INTERVIEW_MODULE = "scripts/interview-page/**";

/** The record's unit test, which reads the record's constants on purpose (Q396). */
const THE_RECORDS_TEST = "tests/record.test.ts";

/** The words a refused record or card ends on, saying what to write instead: the module, not a list of its calls,
 * which a new call would leave stale (#487, Q493, Q497). */
const REFUSAL_ENDING =
  "goes through InterviewPage (scripts/interview-page/interview-page.mjs): its calls are the class's methods there";

/** The record's storage key, spelled (Q396). */
const SPELLED_KEY = String.raw`/permit-rulebook\.record\.v1/`;
/**
 * The question card's selectors (Q396) and the search's own markup, its list, its rows and its live region's id
 * (Q446), each as a whole name. Only CSS forms and the id are read: an HTML form in a markup builder's own unit
 * test (`tests/listbox.test.ts`, `tests/experience-questions.test.ts`) is the markup's test, which goes red when the markup
 * changes, not drift (Q447).
 */
const CARD_SELECTORS =
  String.raw`/#cfilter(?![\w-])|\.qcard(?![\w-])|\.qlabel(?![\w-])|#clist(?![\w-])|\.copt(?![\w-])|(^|[^\w-])cstatus(?![\w-])/`;
/** An arrow or a function body anywhere in a string or in any part of a template: `=>`, or the function keyword
 * before its parameters (Q397, Q415, #484 review). An object literal or a short expression holds neither. */
const FUNCTION_BODY = String.raw`/=>|\bfunction\b\s*[\w$]*\s*\(/`;

/** Each refused string, in a literal and in a template, with what it says. */
const REFUSED_STRINGS = [
  [SPELLED_KEY, `the record's storage key ${REFUSAL_ENDING}`],
  [CARD_SELECTORS, `the question card's markup ${REFUSAL_ENDING}`],
].flatMap(([pattern, message]) => [
  { selector: `Literal[value=${pattern}]`, message },
  { selector: `TemplateElement[value.raw=${pattern}]`, message },
]);

/** The record module's path as an import names it; a selector's pattern cannot hold a slash, so it is written `\x2f` (Q443). */
const RECORD_MODULE_PATH = String.raw`(^|\x2f)src\x2flib\x2frecord(\.[jt]s)?$`;

/** What a refused import of the record says instead. */
const RECORD_REFUSED = `building and reading the record ${REFUSAL_ENDING}`;

/** An `import()` whose path is not written out: a template with an expression, or any other value (Q445). */
const IMPORT_OF_AN_UNWRITTEN_PATH =
  'ImportExpression:not([source.type="Literal"]):not([source.type="TemplateLiteral"][source.expressions.length=0])';

/** What a refused `import()` of an unwritten path says instead. */
const WRITE_THE_IMPORT_PATH_OUT =
  "an import() whose path is not a plain string: write the path out, so the lint can read what it imports";

/** A probe written as a string: the lint cannot read inside it. */
const STRING_PROBE =
  "an in-page probe written as a string: write it as a real function and serialise it into the page, `(${fn})(args)`";

/** A lookup by id: `getElementById`, called on any document. */
const BY_ID = 'CallExpression[callee.property.name="getElementById"]';

/** A lookup by selector: `querySelector` or `querySelectorAll`, called on any node. */
const BY_SELECTOR = "CallExpression[callee.property.name=/^querySelector(All)?$/]";

/** An id written into a selector by hand: `#` and the id's first letter. */
const TYPED_ID = String.raw`/#-?[A-Za-z_]/`;

/** What a refused typed lookup says instead (#498, Q520). */
const NAME_THE_ID_FROM_ITS_OWNER =
  "an element looked up by a typed id: name the id from the module that writes it, such as INTERVIEW_PAGE_IDS "
  + "(src/lib/interview-page-ids.ts) or STAMP_IDS (src/lib/identity.ts)";

/** Each typed lookup refused: an id written as a plain string or template, and a `#…` selector typed into one. */
const TYPED_LOOKUPS = [
  `${BY_ID} > Literal`,
  `${BY_ID} > TemplateLiteral[expressions.length=0]`,
  `${BY_SELECTOR} > Literal[value=${TYPED_ID}]`,
  `${BY_SELECTOR} > TemplateLiteral > TemplateElement[value.raw=${TYPED_ID}]`,
].map((selector) => ({ selector, message: NAME_THE_ID_FROM_ITS_OWNER }));

/** @type {import("eslint").Linter.Config[]} */
export default [
  { ignores: IGNORED },
  ...astro.configs["flat/base"],
  // The plugin looks for the TypeScript parser from the working directory and
  // falls back to reading a page's scripts as JavaScript; named here, the
  // pages read as TypeScript wherever the lint runs from.
  {
    files: ["**/*.astro"],
    processor: "astro/client-side-ts",
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    files: TYPESCRIPT,
    languageOptions: { parser: tseslint.parser },
  },
  ...preset({ ceilings, files: SHAPED }),
  // A space on both sides of `=` and every other infix operator, and after each comma (Q704). ESLint's own rules,
  // kept until ESLint 11; @stylistic/eslint-plugin holds the same names when they go.
  {
    files: SHAPED,
    rules: {
      "space-infix-ops": "error",
      "comma-spacing": ["error", { before: false, after: true }],
    },
  },
  // The core rule misreads types; typescript-eslint's reads them.
  {
    files: TYPESCRIPT,
    plugins: { "@typescript-eslint": tseslint.plugin },
    rules: { "no-unused-vars": "off", "@typescript-eslint/no-unused-vars": "error" },
  },
  // The browser harness (`scripts/browser/`) stands outside: its backstop timers are the ones the browser cases keep.
  {
    files: ["tests/**"],
    plugins: { waits: { rules: { "no-fixed-wait": noFixedWait } } },
    rules: { "waits/no-fixed-wait": "error" },
  },
  {
    files: ["tests/**"],
    ignores: [THE_WALKS_SUITE],
    plugins: { walks: walksPlugin },
    rules: { "walks/no-errors-expected": "error" },
  },
  {
    files: FILES_NAMED_FOR_THEIR_EXPORT,
    plugins: { names: { rules: { "no-index-file": noIndexFile } } },
    rules: { "names/no-index-file": "error" },
  },
  // The code looks an element up by an id its owner exports, never by one typed again (#498, Q520).
  {
    files: ["src/**"],
    rules: { "no-restricted-syntax": ["error", ...TYPED_LOOKUPS] },
  },
  // Tests and scripts reach the record and the question card only through InterviewPage; src/ spells its own markup.
  {
    files: ["tests/**", "scripts/**"],
    ignores: [THE_INTERVIEW_MODULE, THE_RECORDS_TEST],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ regex: RECORD_MODULE_PATH, importNames: ["STORAGE_KEY", "RECORD_VERSION"], message: RECORD_REFUSED }],
      }],
      "no-restricted-syntax": ["error",
        ...REFUSED_STRINGS,
        { selector: `ImportExpression[source.value=/${RECORD_MODULE_PATH}/]`, message: RECORD_REFUSED },
        {
          selector: `ImportExpression > TemplateLiteral[expressions.length=0] > TemplateElement[value.raw=/${RECORD_MODULE_PATH}/]`,
          message: RECORD_REFUSED,
        },
        { selector: IMPORT_OF_AN_UNWRITTEN_PATH, message: WRITE_THE_IMPORT_PATH_OUT },
        { selector: `Literal[value=${FUNCTION_BODY}]`, message: STRING_PROBE },
        { selector: `TemplateLiteral:has(> TemplateElement[value.raw=${FUNCTION_BODY}])`, message: STRING_PROBE },
      ],
    },
  },
];
