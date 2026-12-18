// Draws the full database diagram as an SVG from the LIVE Supabase database
// (tables, primary keys, foreign keys and row counts read from Postgres' own catalog).
// Supabase's Schema Visualizer can only export what fits on screen, which is too small for 50 tables.
// Needs DATABASE_URL in .env.local. Run: npm run data:diagram-svg  -> docs/supabase-schema.svg
import { writeFileSync } from "node:fs";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();

const { rows: tables } = await client.query(`
  select c.relname as name, c.reltuples::bigint as rows
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' order by c.relname`);
const { rows: cols } = await client.query(`
  select table_name, column_name, data_type from information_schema.columns
  where table_schema = 'public' order by table_name, ordinal_position`);
const { rows: pks } = await client.query(`
  select tc.table_name, kcu.column_name from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu using (constraint_schema, constraint_name)
  where tc.table_schema = 'public' and tc.constraint_type = 'PRIMARY KEY'`);
const { rows: fks } = await client.query(`
  select tc.table_name as child, kcu.column_name as col, ccu.table_name as parent
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu using (constraint_schema, constraint_name)
  join information_schema.constraint_column_usage ccu using (constraint_schema, constraint_name)
  where tc.table_schema = 'public' and tc.constraint_type = 'FOREIGN KEY'`);
const { rows: ver } = await client.query(`select current_database() as db, now()::date as day`);
await client.end();

const HUBS = ["occupation_data", "content_model_reference", "scales_reference", "job_zone_reference"];
const COLORS = { occupation_data: "#4f7cff", content_model_reference: "#2fb380", scales_reference: "#e0a030", job_zone_reference: "#c35bd6" };
const pkSet = new Set(pks.map((p) => `${p.table_name}.${p.column_name}`));
const fkSet = new Set(fks.map((f) => `${f.child}.${f.col}`));
const colsOf = (t) => cols.filter((c) => c.table_name === t);
// Show keys, plus every column for small tables; summarise the rest.
const shown = (t) => {
  const all = colsOf(t);
  const keys = all.filter((c) => pkSet.has(`${t}.${c.column_name}`) || fkSet.has(`${t}.${c.column_name}`) || c.column_name === "soc_code");
  const rest = all.filter((c) => !keys.includes(c));
  const extra = HUBS.includes(t) || t === "career_search" ? rest.slice(0, 6) : rest.slice(0, 2);
  return { list: [...keys, ...extra], more: all.length - keys.length - extra.length };
};

const W = 250, ROW = 15, HEAD = 34, GAP_X = 30, GAP_Y = 40;
const longName = (t) => t.length > 22;
const boxH = (t) => { const s = shown(t); return HEAD + (longName(t) ? ROW : 0) + s.list.length * ROW + (s.more > 0 ? ROW : 0) + 8; };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const pos = {};

// Row 1: the 4 hub tables + career_search. Below: every other table in a grid.
const top = [...HUBS, "career_search"].filter((t) => tables.some((x) => x.name === t));
const others = tables.map((t) => t.name).filter((t) => !top.includes(t));
const COLS = 7;
const width = COLS * (W + GAP_X) + GAP_X;
const topGap = (width - top.length * W) / (top.length + 1);
let y0 = 110;
top.forEach((t, i) => (pos[t] = { x: topGap + i * (W + topGap), y: y0 }));
let y = y0 + Math.max(...top.map(boxH)) + 160;
for (let i = 0; i < others.length; i += COLS) {
  const rowTables = others.slice(i, i + COLS);
  rowTables.forEach((t, j) => (pos[t] = { x: GAP_X + j * (W + GAP_X), y }));
  y += Math.max(...rowTables.map(boxH)) + GAP_Y;
}
const height = y + 40;

const out = [];
out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Menlo, Consolas, monospace">`);
out.push(`<rect width="100%" height="100%" fill="#111318"/>`);
out.push(`<text x="${GAP_X}" y="42" fill="#fff" font-size="24" font-family="system-ui, sans-serif" font-weight="700">Career Coach database · Supabase project "career-coach" · schema public</text>`);
out.push(`<text x="${GAP_X}" y="70" fill="#aab" font-size="13" font-family="system-ui, sans-serif">${tables.length} tables · ${fks.length} foreign keys · read from the live database on ${ver[0].day.toISOString().slice(0, 10)}. Coloured lines link each table to the reference table it points to. 🔑 primary key · ↗ foreign key</text>`);

// Lines first, so boxes sit on top.
for (const f of fks) {
  const a = pos[f.child], b = pos[f.parent];
  if (!a || !b || f.child === f.parent) continue;
  const x1 = a.x + W / 2, y1 = a.y, x2 = b.x + W / 2, y2 = b.y + boxH(f.parent);
  const midY = y2 + 60 + (HUBS.indexOf(f.parent) * 18);
  out.push(`<path d="M${x1},${y1} V${Math.max(midY, y2 + 20)} H${x2} V${y2}" fill="none" stroke="${COLORS[f.parent] ?? "#888"}" stroke-width="1.4" stroke-opacity="0.55"/>`);
}

for (const t of tables) {
  const p = pos[t.name];
  if (!p) continue;
  const s = shown(t.name);
  const h = boxH(t.name);
  const accent = COLORS[t.name] ?? (t.name.startsWith("bls_") ? "#e05b5b" : t.name === "career_search" ? "#18b5c8" : "#3a3f4b");
  out.push(`<g><rect x="${p.x}" y="${p.y}" width="${W}" height="${h}" rx="8" fill="#1b1e26" stroke="${accent}" stroke-width="${accent === "#3a3f4b" ? 1 : 2}"/>`);
  out.push(`<rect x="${p.x}" y="${p.y}" width="${W}" height="26" rx="8" fill="${accent}" fill-opacity="0.25"/>`);
  out.push(`<text x="${p.x + 10}" y="${p.y + 17}" fill="#fff" font-size="${t.name.length > 30 ? 10 : 12}" font-weight="700">${esc(t.name)}</text>`);
  const rowsLabel = `${Number(t.rows).toLocaleString("en-US")} rows`;
  const off = longName(t.name) ? ROW : 0;
  if (off) out.push(`<text x="${p.x + 10}" y="${p.y + HEAD + 6}" fill="#99a" font-size="10">${rowsLabel}</text>`);
  else out.push(`<text x="${p.x + W - 10}" y="${p.y + 17}" fill="#99a" font-size="10" text-anchor="end">${rowsLabel}</text>`);
  s.list.forEach((c, i) => {
    const key = pkSet.has(`${t.name}.${c.column_name}`) ? "🔑 " : fkSet.has(`${t.name}.${c.column_name}`) ? "↗ " : "  ";
    const cy = p.y + HEAD + 8 + off + i * ROW;
    const name = c.column_name.length > 27 ? c.column_name.slice(0, 26) + "…" : c.column_name;
    out.push(`<text x="${p.x + 10}" y="${cy}" fill="#dde" font-size="10.5">${key}${esc(name)}</text>`);
    out.push(`<text x="${p.x + W - 10}" y="${cy}" fill="#778" font-size="9.5" text-anchor="end">${esc(c.data_type.replace("timestamp with time zone", "timestamptz"))}</text>`);
  });
  if (s.more > 0) out.push(`<text x="${p.x + 10}" y="${p.y + HEAD + 8 + off + s.list.length * ROW}" fill="#778" font-size="10" font-style="italic">+ ${s.more} more columns</text>`);
  out.push(`</g>`);
}
out.push(`</svg>`);
writeFileSync("docs/supabase-schema.svg", out.join("\n"));
console.log(`docs/supabase-schema.svg: ${tables.length} tables, ${fks.length} foreign keys, ${width}x${height}`);
