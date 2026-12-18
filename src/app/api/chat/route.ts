import { NextResponse } from "next/server";
import { answer, type ChatMessage } from "@/server/agent";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_MESSAGES = 12;
const MAX_CHARS = 1500;

function parseHistory(body: unknown): ChatMessage[] | null {
  const list = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(list) || list.length === 0) return null;
  const clean: ChatMessage[] = [];
  for (const m of list.slice(-MAX_MESSAGES)) {
    const role = (m as ChatMessage)?.role;
    const content = (m as ChatMessage)?.content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    clean.push({ role, content: content.slice(0, role === "user" ? MAX_CHARS : MAX_CHARS * 4) });
  }
  if (clean[clean.length - 1].role !== "user" || !clean[clean.length - 1].content.trim()) return null;
  return clean;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send JSON." }, { status: 400 });
  }
  const history = parseHistory(body);
  if (!history) return NextResponse.json({ error: "Send a list of messages ending with a question." }, { status: 400 });

  // Streams progress lines, then the answer, as NDJSON (one JSON object per line).
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        const { reply, sources } = await answer(history, send);
        send({ type: "answer", reply, sources });
      } catch (e) {
        console.error("Chat failed", e);
        send({ type: "error", error: "Sorry, the career coach is not available right now. Please try again in a minute." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
