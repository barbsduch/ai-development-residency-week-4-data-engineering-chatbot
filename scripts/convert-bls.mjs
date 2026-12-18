// Turns the two official BLS spreadsheets in dataset/bls/ into CSV files the importer can load:
//   dataset/bls/bls_wages.csv        pay per occupation (OEWS, May 2025, whole US, all industries)
//   dataset/bls/bls_projections.csv  jobs outlook 2025-35 and entry requirements (Employment Projections, Table 1.2)
// O*NET OnLine shows these same BLS figures. Run: npm run data:bls
import { writeFileSync } from "node:fs";
import ExcelJS from "exceljs";

const DIR = "dataset/bls";

const csvField = (v) => {
  if (v === null || v === undefined || v === "") return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (header, rows) => [header, ...rows].map((r) => r.map(csvField).join(",")).join("\n") + "\n";
const cellText = (v) => (v && typeof v === "object" ? (v.richText?.map((t) => t.text).join("") ?? v.text ?? "") : v);
// BLS uses "*" (not available) and "#" (above the top pay band) instead of numbers.
const num = (v) => (typeof v === "number" ? v : null);
const isTrue = (v) => v === true || String(v).toUpperCase() === "TRUE";
const note = (...vals) => (vals.some((v) => v === "#") ? "above BLS top band ($239,200/yr)" : vals.some((v) => v === "*") ? "not available" : "");

async function sheet(file, name) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(`${DIR}/${file}`);
  const ws = name ? wb.getWorksheet(name) : wb.worksheets[0];
  const rows = [];
  ws.eachRow((row) => rows.push(row.values.slice(1).map(cellText)));
  return rows;
}

// Pay: detailed occupations only.
const oews = await sheet("bls-oews-national-may-2025.xlsx");
const h = oews[0];
const col = (r, name) => r[h.indexOf(name)];
const wages = oews
  .slice(1)
  .filter((r) => col(r, "O_GROUP") === "detailed")
  .map((r) => [
    col(r, "OCC_CODE"),
    col(r, "OCC_TITLE"),
    num(col(r, "TOT_EMP")),
    num(col(r, "A_PCT10")),
    num(col(r, "A_PCT25")),
    num(col(r, "A_MEDIAN")),
    num(col(r, "A_PCT75")),
    num(col(r, "A_PCT90")),
    num(col(r, "A_MEAN")),
    num(col(r, "H_MEDIAN")),
    isTrue(col(r, "ANNUAL")) ? "annual only" : isTrue(col(r, "HOURLY")) ? "hourly only" : "",
    isTrue(col(r, "HOURLY")) && num(col(r, "A_MEDIAN")) === null
      ? "BLS publishes only hourly pay for this job"
      : note(col(r, "A_MEDIAN"), col(r, "A_PCT90")),
  ]);
writeFileSync(
  `${DIR}/bls_wages.csv`,
  toCsv(
    ["SOC Code", "Occupation Title", "Employment", "Annual Wage 10th Percentile", "Annual Wage 25th Percentile", "Annual Median Wage", "Annual Wage 75th Percentile", "Annual Wage 90th Percentile", "Annual Mean Wage", "Hourly Median Wage", "Wage Basis", "Wage Note"],
    wages,
  ),
);

// Outlook: line items (single occupations) from Table 1.2.
const ep = await sheet("bls-employment-projections-2025-35.xlsx", "Table 1.2");
const eh = ep[1];
const ecol = (r, start) => r[eh.findIndex((x) => typeof x === "string" && x.startsWith(start))];
const dash = (v) => (v === "—" ? "" : v);
const projections = ep
  .slice(2)
  .filter((r) => ecol(r, "Occupation type") === "Line item")
  .map((r) => [
    ecol(r, "2025 National Employment Matrix code"),
    String(ecol(r, "2025 National Employment Matrix title")).trim(),
    num(ecol(r, "Employment, 2025")),
    num(ecol(r, "Employment, 2035")),
    num(ecol(r, "Employment change, numeric")),
    num(ecol(r, "Employment change, percent")),
    num(ecol(r, "Occupational openings")),
    num(ecol(r, "Median annual wage")),
    dash(ecol(r, "Typical education needed")),
    dash(ecol(r, "Work experience")),
    dash(ecol(r, "Typical on-the-job training")),
  ]);
writeFileSync(
  `${DIR}/bls_projections.csv`,
  toCsv(
    ["SOC Code", "Occupation Title", "Employment 2025 Thousands", "Employment 2035 Thousands", "Employment Change 2025-35 Thousands", "Employment Change 2025-35 Percent", "Annual Openings 2025-35 Thousands", "Median Annual Wage 2025", "Typical Education For Entry", "Work Experience Needed", "On The Job Training"],
    projections,
  ),
);

console.log(`bls_wages.csv: ${wages.length} occupations · bls_projections.csv: ${projections.length} occupations`);
