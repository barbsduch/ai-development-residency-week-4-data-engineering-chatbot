// Retrieval: the only place the chatbot gets facts from. Reads the O*NET tables in Supabase.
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

type Row = Record<string, unknown>;

async function rows<T = Row>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as T[] | null) ?? [];
}

export async function searchCareers(query: string, limit = 8) {
  const q = query.trim().slice(0, 200);
  if (!q) return { query: q, results: [] };
  const data = await rows<{ onetsoc_code: string; title: string; description: string }>(
    db().rpc("search_careers", { query: q, match_count: Math.min(Math.max(limit, 1), 12) }),
  );
  return {
    query: q,
    results: data.map((r) => ({
      code: r.onetsoc_code,
      title: r.title,
      summary: r.description.length > 220 ? r.description.slice(0, 220) + "..." : r.description,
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

  const [zone, education, tasks, essential, transferable, knowledge, abilities, tech, interests, related] =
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
