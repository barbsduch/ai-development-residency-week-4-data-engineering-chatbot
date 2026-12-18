// Retrieval service: the only place the chatbot gets facts from.
// Reads the O*NET tables and the BLS pay and outlook tables in Supabase.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase settings are missing (SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY).");
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

const CODE_RE = /^\d{2}-\d{4}\.\d{2}$/;
export const isCareerCode = (code: unknown): code is string => typeof code === "string" && CODE_RE.test(code);
export const onetLink = (code: string) => `https://www.onetonline.org/link/summary/${code}`;
const socCode = (code: string) => code.slice(0, 7);
const RIASEC = ["realistic", "investigative", "artistic", "social", "enterprising", "conventional"] as const;

type Row = Record<string, unknown>;

async function rows<T = Row>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as T[] | null) ?? [];
}

export async function searchCareers(query: string, limit = 8) {
  const q = query.trim().slice(0, 200);
  if (!q) return { query: q, results: [] };
  const data = await rows<{
    onetsoc_code: string;
    title: string;
    description: string;
    job_zone: number | null;
    median_annual_wage: number | null;
  }>(
    db().rpc("search_careers", { query: q, match_count: Math.min(Math.max(limit, 1), 12) }),
  );
  return {
    query: q,
    results: data.map((r) => ({
      code: r.onetsoc_code,
      title: r.title,
      summary: r.description.length > 220 ? r.description.slice(0, 220) + "..." : r.description,
      job_zone: r.job_zone,
      median_annual_wage_usd: r.median_annual_wage,
    })),
  };
}

/** Top elements (skills, knowledge...) for one career, by importance. */
async function topByImportance(table: string, code: string, limit: number) {
  const data = await rows<{ element_name: string; data_value: number }>(
    db()
      .from(table)
      .select("element_name, data_value")
      .eq("onetsoc_code", code)
      .eq("scale_id", "IM")
      .order("data_value", { ascending: false })
      .limit(limit),
  );
  return data.map((r) => `${r.element_name} (importance ${r.data_value}/5)`);
}

export async function getCareer(code: string) {
  if (!isCareerCode(code)) return { error: "Not a valid O*NET code. Use search_careers first." };
  const d = db();
  const [occ] = await rows<{ title: string; description: string }>(
    d.from("occupation_data").select("title, description").eq("onetsoc_code", code).limit(1),
  );
  if (!occ) return { error: `No career with code ${code} in O*NET.` };

  const [zone, education, tasks, essential, transferable, knowledge, abilities, tech, interests, related, pay, outlook, experience] =
    await Promise.all([
      rows<{ job_zone: number; job_zone_reference: Row | Row[] | null }>(
        d
          .from("job_zones")
          .select("job_zone, job_zone_reference(name, education, experience, job_training)")
          .eq("onetsoc_code", code)
          .limit(1),
      ),
      rows<{ category: number; data_value: number }>(
        d
          .from("education")
          .select("category, data_value")
          .eq("onetsoc_code", code)
          .eq("scale_id", "RL")
          .gt("data_value", 0)
          .order("data_value", { ascending: false })
          .limit(3),
      ),
      rows<{ task: string; task_type: string | null }>(
        d.from("task_statements").select("task, task_type").eq("onetsoc_code", code).order("task_type").limit(10),
      ),
      topByImportance("essential_skills", code, 8),
      topByImportance("transferable_skills", code, 6),
      topByImportance("knowledge", code, 6),
      topByImportance("abilities", code, 5),
      rows<{ workplace_example: string; hot_technology: string }>(
        d
          .from("software_skills")
          .select("workplace_example, hot_technology")
          .eq("onetsoc_code", code)
          .order("hot_technology", { ascending: false })
          .limit(10),
      ),
      rows<{ element_name: string; data_value: number }>(
        d
          .from("career_interest_types")
          .select("element_name, data_value")
          .eq("onetsoc_code", code)
          .eq("scale_id", "OI")
          .order("data_value", { ascending: false })
          .limit(3),
      ),
      rows<{ related_onetsoc_code: string; related_title: string }>(
        d
          .from("related_occupations")
          .select("related_onetsoc_code, related_title")
          .eq("onetsoc_code", code)
          .order("index")
          .limit(6),
      ),
      rows<Row>(
        d
          .from("bls_wages")
          .select(
            "occupation_title, annual_wage_10th_percentile, annual_wage_25th_percentile, annual_median_wage, annual_wage_75th_percentile, annual_wage_90th_percentile, hourly_median_wage, wage_note",
          )
          .eq("soc_code", socCode(code))
          .limit(1),
      ),
      rows<Row>(
        d
          .from("bls_projections")
          .select(
            "occupation_title, employment_2025_thousands, employment_2035_thousands, employment_change_percent, annual_openings_thousands, typical_education_for_entry, work_experience_needed, on_the_job_training",
          )
          .eq("soc_code", socCode(code))
          .limit(1),
      ),
      rows<{ element_name: string; category: number; data_value: number }>(
        d
          .from("training_and_experience")
          .select("element_name, category, data_value")
          .eq("onetsoc_code", code)
          .eq("scale_id", "RW")
          .gt("data_value", 0)
          .order("data_value", { ascending: false })
          .limit(2),
      ),
    ]);

  const educationLabels = education.length
    ? await rows<{ category: number; category_description: string }>(
        d
          .from("education_categories")
          .select("category, category_description")
          .eq("scale_id", "RL")
          .in(
            "category",
            education.map((e) => e.category),
          ),
      )
    : [];
  const label = (c: number) => educationLabels.find((l) => l.category === c)?.category_description ?? `Category ${c}`;

  const experienceLabels = experience.length
    ? await rows<{ category: number; category_description: string }>(
        d
          .from("training_and_experience_categories")
          .select("category, category_description")
          .eq("scale_id", "RW")
          .in(
            "category",
            experience.map((e) => e.category),
          ),
      )
    : [];
  const expLabel = (c: number) =>
    experienceLabels.find((l) => l.category === c)?.category_description ?? `Category ${c}`;

  return {
    code,
    title: occ.title,
    description: occ.description,
    onet_link: onetLink(code),
    job_zone: zone[0]
      ? {
          level: zone[0].job_zone,
          ...((Array.isArray(zone[0].job_zone_reference) ? zone[0].job_zone_reference[0] : zone[0].job_zone_reference) ?? {}),
        }
      : "No job zone data",
    education_required_by_workers: education.map((e) => `${label(e.category)}: ${e.data_value}% of workers`),
    related_work_experience_by_workers: experience.map((e) => `${expLabel(e.category)}: ${e.data_value}% of workers`),
    pay_bls_may_2025: pay[0]
      ? { source: "U.S. Bureau of Labor Statistics, OEWS May 2025, national, USD", ...pay[0] }
      : "No BLS pay data for this career",
    outlook_bls_2025_35: outlook[0]
      ? {
          source: "U.S. Bureau of Labor Statistics, Employment Projections 2025-35 (employment in thousands)",
          ...outlook[0],
        }
      : "No BLS outlook data for this career",
    main_tasks: tasks.map((t) => t.task),
    essential_skills: essential,
    transferable_skills: transferable,
    knowledge,
    abilities,
    technology_examples: tech.map((t) => (t.hot_technology === "Y" ? `${t.workplace_example} (hot technology)` : t.workplace_example)),
    interest_profile: interests.map((i) => `${i.element_name} (${i.data_value})`),
    related_careers: related.map((r) => ({ code: r.related_onetsoc_code, title: r.related_title })),
  };
}

export async function getRelatedCareers(code: string) {
  if (!isCareerCode(code)) return { error: "Not a valid O*NET code. Use search_careers first." };
  const data = await rows<{ related_onetsoc_code: string; related_title: string; relatedness_tier: string }>(
    db()
      .from("related_occupations")
      .select("related_onetsoc_code, related_title, relatedness_tier")
      .eq("onetsoc_code", code)
      .order("index")
      .limit(15),
  );
  return {
    code,
    related: data.map((r) => ({ code: r.related_onetsoc_code, title: r.related_title, tier: r.relatedness_tier })),
  };
}

export async function filterCareers(opts: {
  max_job_zone?: number;
  min_annual_wage?: number;
  min_growth_percent?: number;
  interests?: string[];
  limit?: number;
}) {
  const interests = (opts.interests ?? [])
    .map((i) => String(i).toLowerCase().trim())
    .filter((i): i is (typeof RIASEC)[number] => (RIASEC as readonly string[]).includes(i));
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const data = await rows<Row>(
    db().rpc("filter_careers", {
      max_job_zone: num(opts.max_job_zone),
      min_annual_wage: num(opts.min_annual_wage),
      min_growth_percent: num(opts.min_growth_percent),
      interests: interests.length ? interests : null,
      match_count: Math.min(Math.max(num(opts.limit) ?? 10, 1), 15),
    }),
  );
  return {
    filters_used: { ...opts, interests },
    note: "Pay: BLS OEWS May 2025 median, USD. Growth: BLS projections 2025-35, percent. Interest score: O*NET 1-7.",
    results: data.map((r) => ({ ...r, code: r.onetsoc_code, onetsoc_code: undefined })),
  };
}
