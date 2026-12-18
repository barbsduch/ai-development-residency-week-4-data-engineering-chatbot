// Unpacks the O*NET 31.1 database (CSV files) into data/ (not committed).
// Uses the copy in dataset/onet-31.1-csv.zip; downloads it from onetcenter.org if missing.
// Run: npm run data:download
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const URL = "https://www.onetcenter.org/dl_files/database/db_31_1_csv.zip";
const ZIP = "dataset/onet-31.1-csv.zip";

if (!existsSync(ZIP)) {
  mkdirSync("dataset", { recursive: true });
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  writeFileSync(ZIP, Buffer.from(await res.arrayBuffer()));
}
mkdirSync("data", { recursive: true });
execFileSync("unzip", ["-oq", ZIP, "-d", "data"], { stdio: "inherit" });
console.log("O*NET 31.1 CSV files are in data/db_31_1_csv");
