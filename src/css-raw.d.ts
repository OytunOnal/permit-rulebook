/**
 * Vite serves any file with `?raw` as its own text. `tokens.css` is imported
 * that way so the route page inlines the token set rather than a retyped copy
 * of it, so the two can never drift apart.
 */
declare module "*.css?raw" {
  const contents: string;
  export default contents;
}
