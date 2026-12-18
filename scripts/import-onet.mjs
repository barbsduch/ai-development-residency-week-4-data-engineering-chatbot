// Loads all O*NET tables and the 2 BLS tables (pay, job outlook) into Supabase.
// Needs DATABASE_URL in .env.local (Supabase > Connect > Session pooler). Never commit it.
// Run: npm run data:import   (safe to run again: it empties the tables and reloads them)
import { readFileSync } from "node:fs";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import pg from "pg";
import { from as copyFrom } from "pg-copy-streams";
import { readCsv } from "./onet-csv.mjs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is missing. Add it to .env.local (see .env.example).");
  process.exit(1);
}

const manifest = JSON.parse(readFileSync("supabase/onet-tables.json", "utf8"));
const schemaSql = readFileSync("supabase/migrations/0001_onet_tables.sql", "utf8");
const q = (id) => `"${id}"`;
const csvField = (v) => (v === "" ? "" : `"${v.replace(/"/g, '""')}"`);

async function copyTable(client, t) {
  const keep = t.columns.map((c, i) => (c.skip ? -1 : i)).filter((i) => i >= 0);
  const cols = keep.map((i) => q(t.columns[i].name)).join(", ");
  const sink = client.query(copyFrom(`copy public.${q(t.table)} (${cols}) from stdin with (format csv)`));
  let header = true;
  const toCsv = new Transform({
    objectMode: true,
    transform(record, _enc, done) {
      if (header) {
        header = false;
        return done();
      }
      done(null, keep.map((i) => csvField(record[i])).join(",") + "\n");
    },
  });
  await pipeline(readCsv(t.file, t.dir), toCsv, sink);
}

async function main() {
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    console.log("Creating tables (if needed)...");
    await client.query(schemaSql);

    const all = [...manifest.map((t) => t.table), "career_search"].map((t) => `public.${q(t)}`).join(", ");
    await client.query(`truncate ${all} restart identity cascade`);

    for (const t of manifest) {
      const started = Date.now();
      await copyTable(client, t);
      const { rows } = await client.query(`select count(*)::int as n from public.${q(t.table)}`);
      const ok = rows[0].n === t.rows ? "ok" : `MISMATCH (expected ${t.rows})`;
      console.log(`${t.table}: ${rows[0].n} rows, ${((Date.now() - started) / 1000).toFixed(1)}s ${ok}`);
    }

    console.log("Building the career search index...");
    await client.query(`
      insert into public.career_search (
        onetsoc_code, title, description, other_titles, tasks, job_zone,
        median_annual_wage, median_hourly_wage, growth_percent_2025_35, annual_openings_thousands, typical_education,
        realistic, investigative, artistic, social, enterprising, conventional)
      select o.onetsoc_code, o.title, o.description,
        coalesce((select string_agg(distinct t, ' | ') from (
          select job_title as t from public.job_titles j where j.onetsoc_code = o.onetsoc_code
          union select reported_job_title from public.sample_of_reported_titles r where r.onetsoc_code = o.onetsoc_code
        ) x), ''),
        coalesce((select string_agg(task, ' ') from public.task_statements s where s.onetsoc_code = o.onetsoc_code), ''),
        (select job_zone from public.job_zones z where z.onetsoc_code = o.onetsoc_code limit 1),
        w.annual_median_wage, w.hourly_median_wage,
        p.employment_change_percent, p.annual_openings_thousands, p.typical_education_for_entry,
        max(i.data_value) filter (where i.element_name = 'Realistic'),
        max(i.data_value) filter (where i.element_name = 'Investigative'),
        max(i.data_value) filter (where i.element_name = 'Artistic'),
        max(i.data_value) filter (where i.element_name = 'Social'),
        max(i.data_value) filter (where i.element_name = 'Enterprising'),
        max(i.data_value) filter (where i.element_name = 'Conventional')
      from public.occupation_data o
      left join public.bls_wages w on w.soc_code = left(o.onetsoc_code, 7)
      left join public.bls_projections p on p.soc_code = left(o.onetsoc_code, 7)
      left join public.career_interest_types i on i.onetsoc_code = o.onetsoc_code and i.scale_id = 'OI'
      group by o.onetsoc_code, o.title, o.description, w.annual_median_wage, w.hourly_median_wage,
        p.employment_change_percent, p.annual_openings_thousands, p.typical_education_for_entry`);
    const { rows: cover } = await client.query(
      "select count(*)::int as careers, count(median_annual_wage)::int as with_pay, count(growth_percent_2025_35)::int as with_outlook from public.career_search",
    );
    console.log(`career_search: ${cover[0].careers} careers, ${cover[0].with_pay} with pay, ${cover[0].with_outlook} with outlook`);
    await client.query("analyze");

    const { rows } = await client.query(
      "select pg_size_pretty(pg_database_size(current_database())) as size",
    );
    console.log(`Done. Database size: ${rows[0].size}`);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
