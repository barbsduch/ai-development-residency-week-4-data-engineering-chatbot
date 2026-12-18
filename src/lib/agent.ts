// The Career Coach agent: an AI model (through OpenRouter) that may only answer from O*NET tool results.
import "server-only";
import { getCareer, getRelatedCareers, isCareerCode, searchCareers } from "./onet";

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type Source = { code: string; title: string };

const MODEL = process.env.OPENROUTER_MODEL || "anthropic/claude-haiku-5.5";
const MAX_TOOL_ROUNDS = 6;

const SYSTEM_PROMPT = `You are Career Coach, a friendly guide to careers in the United States.

Closed data rules (most important):
- Answer ONLY from the results of your tools, which read the O*NET 31.1 database from the U.S. Department of Labor.
- Never use your own general knowledge, the internet or guesses for career facts (tasks, skills, education, pay, outlook, numbers).
- If the tools return nothing useful, say: "I don't have that in my O*NET data." Then suggest a related question you can answer.
- O*NET has no salary or job-ad data in this app. If asked about pay or vacancies, say so.
- Only talk about careers, work, skills and training. Politely decline anything else.

How to work:
- To find careers, call search_careers with 1 to 4 key words (for example "animals outdoors", "nurse", "data analysis"). Try 2 or 3 different searches if the first one is weak.
- Before describing a career in detail, call get_career with its O*NET code.
- Use get_related_careers to suggest similar careers or next steps.
- To compare careers, call get_career for each one.

How to answer:
- Plain, short and warm. Use short paragraphs or bullet points. No tables wider than 3 columns.
- Name every career you talk about with its O*NET code in brackets, for example Registered Nurses (29-1141.00).
- Job zone means how much preparation a career needs, from 1 (little) to 5 (extensive). Explain it in plain words.
- End with one helpful follow-up question when it fits.`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_careers",
      description: "Full-text search over O*NET careers (titles, other job titles, descriptions and tasks). Returns codes, titles and summaries.",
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
      description: "Full O*NET details for one career: description, job zone, education, main tasks, skills, knowledge, abilities, technology, interests and related careers.",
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
      description: "Up to 15 careers that O*NET lists as related to one career.",
      parameters: {
        type: "object",
        properties: { code: { type: "string", description: "O*NET-SOC code, e.g. 15-1252.00" } },
        required: ["code"],
      },
    },
  },
];

type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type ApiMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

async function runTool(call: ToolCall, sources: Map<string, string>): Promise<unknown> {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(call.function.arguments || "{}");
  } catch {
    return { error: "Arguments were not valid JSON." };
  }
  try {
    switch (call.function.name) {
      case "search_careers":
        return await searchCareers(String(args.query ?? ""), Number(args.limit) || 8);
      case "get_career": {
        const result = await getCareer(String(args.code ?? ""));
        if ("title" in result && typeof result.title === "string" && isCareerCode(result.code)) sources.set(result.code, result.title);
        return result;
      }
      case "get_related_careers":
        return await getRelatedCareers(String(args.code ?? ""));
      default:
        return { error: `Unknown tool ${call.function.name}` };
    }
  } catch (e) {
    console.error("Tool failed", call.function.name, e);
    return { error: "The O*NET database could not be read just now." };
  }
}

async function callModel(messages: ApiMessage[]) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is missing.");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-Title": "Career Coach (O*NET)",
    },
    body: JSON.stringify({ model: MODEL, messages, tools: TOOLS, temperature: 0.2, max_tokens: 1200 }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenRouter error ${res.status}: ${text.slice(0, 300)}`);
  }
  const json = await res.json();
  const message = json.choices?.[0]?.message;
  if (!message) throw new Error("OpenRouter returned no message.");
  return message as { content: string | null; tool_calls?: ToolCall[] };
}

export async function answer(history: ChatMessage[]): Promise<{ reply: string; sources: Source[] }> {
  const messages: ApiMessage[] = [{ role: "system", content: SYSTEM_PROMPT }, ...history];
  const sources = new Map<string, string>();

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const message = await callModel(messages);
    const calls = message.tool_calls ?? [];
    if (!calls.length || round === MAX_TOOL_ROUNDS) {
      const reply = message.content?.trim() || "I don't have that in my O*NET data.";
      return { reply, sources: [...sources].map(([code, title]) => ({ code, title })) };
    }
    messages.push({ role: "assistant", content: message.content ?? null, tool_calls: calls });
    const results = await Promise.all(calls.slice(0, 5).map((c) => runTool(c, sources)));
    calls.forEach((call, i) =>
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(i < 5 ? results[i] : { error: "Too many tool calls at once." }),
      }),
    );
  }
  return { reply: "I don't have that in my O*NET data.", sources: [] };
}
