// Downloads the O*NET 31.1 database (CSV files, about 16 MB zipped) into data/ (not committed).
// Run: npm run data:download
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const URL = "https://www.onetcenter.org/dl_files/database/db_31_1_csv.zip";

mkdirSync("data", { recursive: true });
const res = await fetch(URL);
if (!res.ok) throw new Error(`Download failed: ${res.status}`);
writeFileSync("data/db_31_1_csv.zip", Buffer.from(await res.arrayBuffer()));
execFileSync("unzip", ["-oq", "data/db_31_1_csv.zip", "-d", "data"], { stdio: "inherit" });
console.log("O*NET 31.1 CSV files are in data/db_31_1_csv");
