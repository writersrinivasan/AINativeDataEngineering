/**
 * Writes the app's seeded teaching datasets to CSV so the Python reference track (lab-template/)
 * uses exactly the same rows as the lab app and the answer key.
 *   npm run export-samples                # -> lab-template/data/raw/*.csv
 *   npm run export-samples -- /some/dir   # custom output folder
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DATASETS, getAllData } from "../lib/data/datasets";
import { toCSV } from "../lib/profile";

const out = resolve(process.argv[2] ?? join(__dirname, "..", "lab-template", "data", "raw"));
mkdirSync(out, { recursive: true });
const data = getAllData();
for (const d of DATASETS) {
  const file = join(out, `${d.table}.csv`);
  writeFileSync(file, toCSV(data[d.id]) + "\n");
  console.log(`${String(data[d.id].length).padStart(6)} rows -> ${file}`);
}
