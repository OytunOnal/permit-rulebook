// @level presentation

/**
 * The answer every JSON door gives: the value pretty-printed with two spaces
 * and one trailing newline, so two downloads diff line by line, served as
 * UTF-8 JSON.
 */
export function respondWithJson(value: unknown): Response {
  return new Response(`${JSON.stringify(value, null, 2)}\n`, {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
