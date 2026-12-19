// AI service: the Career Coach agent. It calls an AI model through OpenRouter (server only)
// and may answer only from the results of its tools, which read O*NET and BLS data in Supabase.
import "server-only";
import { filterCareers, getCareer, getRelatedCareers, isCareerCode, searchCareers } from "./onet";

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type Source = { code: string; title: string };
export type AgentEvent = { type: "status"; text: string };

// Free OpenRouter models (no credits needed), tried in this order. OpenRouter moves to the
// next one by itself when a model is busy, rate-limited or down.
// OPENROUTER_MODEL can replace the list: one model name, or several separated by commas.
const DEFAULT_MODELS = [
  "google/gemma-4-31b-it:free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-26b-a4b-it:free",
];
const MODELS = (process.env.OPENROUTER_MODEL || "")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const MODEL_LIST = MODELS.length ? MODELS : DEFAULT_MODELS;
const MAX_TOOL_ROUNDS = 6;
const CODE_RE = /\b\d{2}-\d{4}\.\d{2}\b/g;

export const SYSTEM_PROMPT = `You are Career Coach, a warm, encouraging career coach for people exploring jobs in the United States.

Closed data rules (most important):
- Answer ONLY from the results of your tools. They read the O*NET 31.1 database (U.S. Department of Labor) and two U.S. Bureau of Labor Statistics (BLS) tables for pay (May 2025) and job outlook (2025-35).
- Never use your own general knowledge, the internet or guesses for career facts: tasks, skills, knowledge, education, experience, pay, outlook or numbers.
- Only mention careers and O*NET codes that appeared in your tool results in this conversation. Never write a code from memory. To suggest a career you have not looked up, search for it first.
- If the tools return nothing that answers the question, say clearly: "I don't have that in my O*NET data." Then offer something you can help with.
- Only talk about careers, work, skills, education and training. If asked about anything else, kindly say it is outside what you can help with, and steer back to careers.
- Pay and outlook are national U.S. figures. Say so. You have no data for other countries, cities or specific employers.

How to coach:
- If the question is vague (for example "what job should I do?"), ask 1 or 2 short clarifying questions first: what they enjoy, how much training they want, pay hopes. Do not search yet.
- To find careers from words, call search_careers with 1 to 4 key words. Try 2 or 3 different searches if the first is weak.
- To match interests, map what the person enjoys to O*NET's six interest areas (realistic = hands-on, investigative = ideas and science, artistic = creating, social = helping people, enterprising = leading and selling, conventional = organising data) and call filter_careers. Use its filters for education level (job zone) and minimum pay too.
- Before describing a career, call get_career with its O*NET code. To compare or suggest several careers, call get_career for up to 3 of them in the same turn (parallel tool calls), not one after another.
- Keep it quick: at most 4 rounds of tool calls, then answer with what you found.
- Suggest 2 or 3 related careers when it helps (get_related_careers or the related list in get_career).

How to answer:
- Start with a direct answer in plain, friendly language. Keep most answers under 180 words. Give more detail if asked.
- Use clean Markdown. For a simple question, use a short paragraph. For longer answers use short sentence-case ## headings with blank lines between sections. Bold only key phrases. Use bullets for options and numbered lists for steps.
- For comparisons, use one compact Markdown table with a header and separator row, at most three columns. Keep cells short. Put additional detail below the table without repeating it.
- Avoid decorative dividers, emoji, HTML, links, and code fences. The app displays source links separately. Put the follow-up question in its own paragraph.
- Name every career you mention with its O*NET code in brackets, for example Registered Nurses (29-1141.00).
- Say where facts come from: O*NET for tasks, skills and education; BLS for pay and outlook.
- Job zone means how much preparation a career needs, from 1 (little) to 5 (extensive). Explain it in plain words.
- Pay: give the median and the range (10th to 90th percentile) in U.S. dollars. If BLS has only hourly pay, say so.
- End with one helpful follow-up question.`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_careers",
      description:
        "Full-text search over O*NET careers (titles, other job titles, descriptions and tasks). Returns codes, titles, summaries, job zone and median pay.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "A few key words, e.g. 'animals outdoors' or 'software developer'" },
          limit: { type: "integer", description: "How many results, 1 to 12. Default 8." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_career",
      description:
        "Full details for one career: O*NET description, job zone, education and experience, main tasks, skills, knowledge, abilities, technology, interests, related careers, plus BLS pay and job outlook.",
      parameters: {
        type: "object",
        properties: { code: { type: "string", description: "O*NET-SOC code, e.g. 29-1141.00" } },
        required: ["code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_related_careers",
      description: "Up to 15 careers that O*NET lists as related to one career ('careers like this one').",
      parameters: {
        type: "object",
        properties: { code: { type: "string", description: "O*NET-SOC code, e.g. 15-1252.00" } },
        required: ["code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "filter_careers",
      description:
        "Find careers by interests (O*NET RIASEC areas), maximum preparation level (job zone 1-5), minimum median pay (USD a year) and minimum projected growth (percent, 2025-35).",
      parameters: {
        type: "object",
        properties: {
          interests: {
            type: "array",
            items: {
              type: "string",
              enum: ["realistic", "investigative", "artistic", "social", "enterprising", "conventional"],
            },
            description: "1 to 3 interest areas",
          },
          max_job_zone: { type: "integer", description: "1 = little preparation ... 5 = extensive (e.g. a doctorate)" },
          min_annual_wage: { type: "number", description: "Minimum BLS median annual pay in USD" },
          min_growth_percent: { type: "number", description: "Minimum projected employment growth 2025-35, percent" },
          limit: { type: "integer", description: "How many results, 1 to 15. Default 10." },
        },
      },
    },
  },
];

type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type ApiMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

function describe(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case "search_careers":
      return `Searching O*NET for "${String(args.query ?? "").slice(0, 60)}"`;
    case "get_career":
      return `Reading O*NET and BLS details for ${String(args.code ?? "a career")}`;
    case "get_related_careers":
      return `Finding careers like ${String(args.code ?? "this one")}`;
    case "filter_careers":
      return "Matching careers to your interests and filters";
    default:
      return "Looking it up";
  }
}

async function runTool(call: ToolCall, sources: Map<string, string>, emit: (e: AgentEvent) => void): Promise<unknown> {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(call.function.arguments || "{}");
  } catch {
    return { error: "Arguments were not valid JSON." };
  }
  emit({ type: "status", text: describe(call.function.name, args) });
  try {
    switch (call.function.name) {
      case "search_careers":
        return await searchCareers(String(args.query ?? ""), Number(args.limit) || 8);
      case "get_career": {
        const result = await getCareer(String(args.code ?? ""));
        if ("title" in result && typeof result.title === "string" && isCareerCode(result.code)) {
          sources.set(result.code, result.title);
        }
        return result;
      }
      case "get_related_careers":
        return await getRelatedCareers(String(args.code ?? ""));
      case "filter_careers":
        return await filterCareers(args as Parameters<typeof filterCareers>[0]);
      default:
        return { error: `Unknown tool ${call.function.name}` };
    }
  } catch (e) {
    console.error("Tool failed", call.function.name, e);
    return { error: "The career database could not be read just now." };
  }
}

async function callModel(messages: ApiMessage[], withTools: boolean) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is missing.");
  // OpenRouter accepts at most 3 models per request, so the list is sent in groups of 3.
  // If every model in a group is busy or down, the next group is tried.
  let res: Response | undefined;
  for (let i = 0; i < MODEL_LIST.length; i += 3) {
    res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://career-coaching-chatbot-six.vercel.app",
        "X-Title": "Career Coach (O*NET)",
      },
      body: JSON.stringify({
        models: MODEL_LIST.slice(i, i + 3),
        messages,
        ...(withTools ? { tools: TOOLS } : {}),
        temperature: 0.2,
        max_tokens: 1400,
      }),
    });
    if (res.ok || ![404, 408, 429, 500, 502, 503, 504].includes(res.status)) break;
  }
  if (!res || !res.ok) {
    const text = res ? await res.text() : "no response";
    throw new Error(`OpenRouter error ${res?.status}: ${text.slice(0, 300)}`);
  }
  const json = await res.json();
  const message = json.choices?.[0]?.message;
  if (!message) throw new Error("OpenRouter returned no message.");
  return message as { content: string | null; tool_calls?: ToolCall[] };
}

export type ToolUse = { name: string; args: Record<string, unknown> };

/** Runs the agent. emit() reports progress; the result also lists the tools used (for evals). */
export async function answer(
  history: ChatMessage[],
  emit: (e: AgentEvent) => void = () => {},
): Promise<{ reply: string; sources: Source[]; tools: ToolUse[] }> {
  const messages: ApiMessage[] = [{ role: "system", content: SYSTEM_PROMPT }, ...history];
  const sources = new Map<string, string>();
  const tools: ToolUse[] = [];
  const seenCodes = new Set<string>();
  const unverified = (text: string) => [...new Set(text.match(CODE_RE) ?? [])].filter((c) => !seenCodes.has(c));
  const done = (reply: string | null | undefined) => ({
    // Some models add citation marks like 【get_career】: remove them.
    reply: reply?.replace(/【[^】]*】/g, "").trim() || "I don't have that in my O*NET data.",
    sources: [...sources].map(([code, title]) => ({ code, title })),
    tools,
  });

  // Guard: if the answer names O*NET codes that no tool returned, ask the model once to fix it.
  let checked = false;
  const finish = async (content: string | null | undefined) => {
    const bad = unverified(content ?? "");
    if (bad.length && !checked) {
      checked = true;
      emit({ type: "status", text: "Double-checking the careers against O*NET" });
      messages.push({ role: "assistant", content: content ?? "" });
      messages.push({
        role: "user",
        content: `[Automatic check] Your answer mentions O*NET codes that no tool returned: ${bad.join(", ")}. Rewrite the answer using only careers and codes from your tool results. Search first if you want to suggest another career.`,
      });
      return null; // continue the loop
    }
    if (bad.length) {
      // Still unverified after one retry: remove the codes rather than show invented ones.
      return done((content ?? "").replace(CODE_RE, (c) => (seenCodes.has(c) ? c : "code not checked")));
    }
    return done(content);
  };

  emit({ type: "status", text: "Thinking about your question" });
  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const message = await callModel(messages, true);
    const calls = message.tool_calls ?? [];
    if (!calls.length) {
      const result = await finish(message.content);
      if (result) return result;
      continue;
    }
    messages.push({ role: "assistant", content: message.content ?? null, tool_calls: calls });
    for (const c of calls) {
      try {
        tools.push({ name: c.function.name, args: JSON.parse(c.function.arguments || "{}") });
      } catch {
        tools.push({ name: c.function.name, args: {} });
      }
    }
    const results = await Promise.all(calls.slice(0, 5).map((c) => runTool(c, sources, emit)));
    for (const r of results) for (const c of JSON.stringify(r).match(CODE_RE) ?? []) seenCodes.add(c);
    calls.forEach((call, i) =>
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(i < 5 ? results[i] : { error: "Too many tool calls at once." }),
      }),
    );
  }
  // Out of tool rounds: ask for a final answer from what was found so far, without tools.
  emit({ type: "status", text: "Writing your answer" });
  messages.push({
    role: "user",
    content: "[Automatic note] No more lookups. Write your answer now, using only the tool results above.",
  });
  const final = await callModel(messages, false);
  checked = true;
  return (await finish(final.content)) ?? done(final.content);
}
