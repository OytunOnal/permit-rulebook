import dataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";

/** The dataset the site ships, as the type the code reads it by; a case that bends it bends a `copyOfDataset()`. */
export const SHIPPED_DATASET = dataset as unknown as Dataset;
