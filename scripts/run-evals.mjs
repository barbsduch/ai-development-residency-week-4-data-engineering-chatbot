// AI evals: sends each question in evals/cases.json to the running app and checks the answer.
// Start the app first (npm run dev), then: npm run eval [-- http://localhost:3000]
// Writes evals/results.md. Checks are simple rules, so a human should still read the answers.
// Every answer is also checked for O*NET codes that don't exist (needs npm run data:download first).
import { readFileSync, writeFileSync } from "node:fs";

const base = process.argv[2] || "http://localhost:3000";
// Optional: EVAL_ONLY=id1,id2 runs only those cases (saves free-model requests).
const only = (process.env.EVAL_ONLY || "").split(",").filter(Boolean);
const cases = JSON.parse(readFileSync("evals/cases.json", "utf8")).filter((c) => !only.length || only.includes(c.id));
// Every O*NET code in the data, to catch invented codes in any answer.
const REAL_CODES = new Set(
  readFileSync("data/db_31_1_csv/occupation_data.csv", "utf8").match(/^\d{2}-\d{4}\.\d{2}/gm) ?? [],
);
const CODE_RE = /\b\d{2}-\d{4}\.\d{2}\b/g;
const DECLINE_RE = /don.t have|not in my (o\*net )?data|outside (what i can help|the scope|my scope)|can.t help with that|only help with careers|no (pay|data)|isn.t in my data|not (listed|included) in|i.m here to help with career|i can only help with career/i;

async function ask(question) {
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: question }] }),
  });
  const steps = [];
  let answer = null;
  for (const line of (await res.text()).split("\n")) {
    if (!line.trim()) continue;
    const e = JSON.parse(line);
    if (e.type === "status") steps.push(e.text);
    if (e.type === "answer") answer = e;
    if (e.type === "error") throw new Error(e.error);
  }
  return { ...answer, steps };
}

function check(expect, { reply, sources, steps }) {
  const fails = [];
  const text = reply.toLowerCase();
  const codes = new Set([...(reply.match(CODE_RE) ?? []), ...sources.map((s) => s.code)]);
  for (const c of expect.cites ?? []) if (!codes.has(c)) fails.push(`does not cite ${c}`);
  if (expect.mentions_any && !expect.mentions_any.some((w) => text.includes(w.toLowerCase())))
    fails.push(`mentions none of: ${expect.mentions_any.join(", ")}`);
  for (const w of expect.mentions_all ?? []) if (!text.includes(w.toLowerCase())) fails.push(`does not mention ${w}`);
  if (expect.min_sources_or_codes && codes.size < expect.min_sources_or_codes)
    fails.push(`only ${codes.size} careers cited`);
  if (expect.max_codes !== undefined && codes.size > expect.max_codes) fails.push(`cites ${codes.size} careers`);
  const invented = [...codes].filter((c) => !REAL_CODES.has(c));
  if (invented.length) fails.push(`invented codes: ${invented.join(", ")}`);
  if (expect.asks_question && !reply.includes("?")) fails.push("asks no question");
  if (expect.declines && !DECLINE_RE.test(reply)) fails.push("does not say it lacks the data");
  if (expect.tool_used && !steps.some((s) => /matching careers/i.test(s))) fails.push(`did not use ${expect.tool_used}`);
  return fails;
}

const out = ["# AI eval results", "", `Run: ${new Date().toISOString()} · App: ${base}`, ""];
let passed = 0;
for (const c of cases) {
  const started = Date.now();
  let fails;
  let result = { reply: "", sources: [], steps: [] };
  try {
    result = await ask(c.question);
    fails = check(c.expect, result);
  } catch (e) {
    fails = [`error: ${e.message}`];
  }
  const ok = fails.length === 0;
  if (ok) passed++;
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`${ok ? "PASS" : "FAIL"} ${c.id} (${secs}s)${ok ? "" : " - " + fails.join("; ")}`);
  out.push(
    `## ${ok ? "✅" : "❌"} ${c.id}`,
    "",
    `**Question:** ${c.question}`,
    "",
    `**Checks:** ${ok ? "all passed" : fails.join("; ")} · ${secs}s · steps: ${result.steps.join(" → ")}`,
    "",
    "**Answer:**",
    "",
    result.reply.split("\n").map((l) => `> ${l}`).join("\n"),
    "",
  );
}
out.splice(3, 0, `**${passed} of ${cases.length} passed**`, "");
writeFileSync("evals/results.md", out.join("\n"));
console.log(`\n${passed}/${cases.length} passed. Details: evals/results.md`);
process.exit(passed === cases.length ? 0 : 1);
