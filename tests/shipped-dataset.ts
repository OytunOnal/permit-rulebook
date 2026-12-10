import rawDataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";

/** The dataset the site ships, as the data package publishes it, typed once for every test that reads it. */
export const SHIPPED_DATASET = rawDataset as unknown as Dataset;
