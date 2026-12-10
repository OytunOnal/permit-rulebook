import dataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";

/** A deep copy of the published dataset, for a case to bend without touching the one every other case reads. */
export function copyOfDataset(): Dataset {
  return structuredClone(dataset) as unknown as Dataset;
}
