// Shared helpers for reading the O*NET CSV files.
import { createReadStream, readdirSync } from "node:fs";
import path from "node:path";
import { parse } from "csv-parse";

export const ONET_VERSION = "31.1";
export const DATA_DIR = path.resolve("data", "db_31_1_csv");
export const BLS_DIR = path.resolve("dataset", "bls");

/** Every CSV file the database is built from, with where it lives and what it is. */
export function listSources() {
  return [
    ...listCsvFiles(DATA_DIR).map((file) => ({ dir: DATA_DIR, file, label: `O*NET ${ONET_VERSION}` })),
    { dir: BLS_DIR, file: "bls_wages.csv", label: "BLS OEWS May 2025" },
    { dir: BLS_DIR, file: "bls_projections.csv", label: "BLS Employment Projections 2025-35" },
  ];
}

/** "O*NET-SOC Code" -> "onetsoc_code", "Source(s)" -> "sources". */
export function toColumnName(header) {
  return header
    .toLowerCase()
    .replace(/o\*net-soc/g, "onetsoc")
    .replace(/\(s\)/g, "s")
    .replace(/2025-35/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function listCsvFiles(dir = DATA_DIR) {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".csv"))
    .sort();
}

/** Streams the rows of one CSV file as arrays of strings (header row first). */
export function readCsv(file, dir = DATA_DIR) {
  return createReadStream(path.join(dir, file)).pipe(
    parse({ bom: true, relax_column_count: false }),
  );
}
