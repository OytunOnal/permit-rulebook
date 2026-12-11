// @level main
/**
 * `npm run assets` and `npm run assets:check`: imports the dataset, the
 * watch's state, the product's words and the social card's layout, reckons the
 * dataset's facts, builds the card's facts from them (and,
 * to render, its HTML in the palette `render-assets.mjs` reads from
 * `tokens.css`), hands them and the card's size to `render-assets.mjs`, prints the report
 * `cli-render-assets.mjs` makes of what it did, and exits with its code. It
 * reads no file itself.
 */
import dataset from "permit-rulebook-data/data/dataset.json" with { type: "json" };
import watchState from "permit-rulebook-data/watch/state.json" with { type: "json" };
// The product's own words, the card's own layout and the dataset's reckoned
// facts, imported rather than retyped. Node strips the types; the specifiers
// are `.ts` because Node resolves a `.js` specifier literally and there is no
// build step here.
import { PRODUCT_NAME, TAGLINE, sayRoutesCheckerAsksAbout } from "../src/lib/copy/frame.ts";
import { datasetFactsReads } from "../src/lib/data-package.ts";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.ts";
import { SOCIAL_CARD_HEIGHT, SOCIAL_CARD_WIDTH, reckonSocialCardFacts, drawSocialCard } from "../src/lib/social-card.ts";
import { parseAssetsOptions, makeCheckReport, makeRenderReport } from "./cli-render-assets.mjs";
import { printReport } from "./print-report.mjs";
import { checkAssets, readTokensStylesheet, renderAssets } from "./render-assets.mjs";

const asked = parseAssetsOptions(process.argv.slice(2));
const facts = reckonSocialCardFacts(dataset, reckonDatasetFacts(datasetFactsReads, dataset, watchState), {
  product: PRODUCT_NAME, tagline: TAGLINE, routesLineOf: sayRoutesCheckerAsksAbout,
});
const cardSize = { width: SOCIAL_CARD_WIDTH, height: SOCIAL_CARD_HEIGHT };

const report = asked.isCheck
  ? makeCheckReport(checkAssets(facts, cardSize), facts)
  : makeRenderReport(renderAssets({ facts, cardHtml: drawSocialCard(facts, readTokensStylesheet()), cardSize, outDir: asked.outDir }), facts);
printReport(report);
process.exit(report.exitCode);
