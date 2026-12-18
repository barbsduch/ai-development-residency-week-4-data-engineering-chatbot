// Shared helpers for reading the O*NET CSV files.
import { createReadStream, readdirSync } from "node:fs";
import path from "node:path";
import { parse } from "csv-parse";

export const ONET_VERSION = "31.1";
export const DATA_DIR = path.resolve("data", "db_31_1_csv");

/** "O*NET-SOC Code" -> "onetsoc_code", "Source(s)" -> "sources". */
export function toColumnName(header) {
  return header
    .toLowerCase()
    .replace(/o\*net-soc/g, "onetsoc")
    .replace(/\(s\)/g, "s")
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
