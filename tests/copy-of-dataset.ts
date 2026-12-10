import type { Dataset } from "permit-rulebook-data";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** A deep copy of the published dataset, for a case to bend without touching the one every other case reads. */
export function copyOfDataset(): Dataset {
  return structuredClone(SHIPPED_DATASET);
}
