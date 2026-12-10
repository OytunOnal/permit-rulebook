// @level presentation
import rawDataset from "permit-rulebook-data/data/dataset.json";
import { assertValidDataset } from "permit-rulebook-data/validate";

/**
 * The dataset every page and door is built from, validated once at the build's
 * boundary. Reads the data package's `dataset.json`; refuses an invalid one by
 * throwing, which kills the build, loudly.
 */
export const dataset = assertValidDataset(rawDataset);
