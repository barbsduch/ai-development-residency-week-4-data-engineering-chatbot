"use client";

import { useEffect, useRef, useState } from "react";

type Source = { code: string; title: string };
export type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    // Clear conversations saved by the previous local-history version.
    try {
      localStorage.removeItem("pip.chats.v1");
    } catch {
      // Storage can be disabled.
    }
    return () => request.current?.abort();
  }, []);

  function cancel() {
    request.current?.abort();
    request.current = null;
    setLoading(false);
    setSteps([]);
  }

  function stop() {
    if (!request.current) return;
    cancel();
    setError("Response stopped.");
  }

  function newChat() {
    cancel();
    setMessages([]);
    setError(null);
    setInput("");
  }

  async function ask(next: Message[]) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setMessages(next);
    setError(null);
    setSteps([]);
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next
            .slice(-12)
            .map(({ role, content }) => ({ role, content })),
        }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          data.error || "Pip couldn't connect. Please try again.",
        );
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!controller.signal.aborted) {
        const { value, done } = await reader.read();
        if (controller.signal.aborted) return;
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = done ? "" : (lines.pop() ?? "");
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "status") setSteps((s) => [...s, event.text]);
          if (event.type === "error") throw new Error(event.error);
          if (event.type === "answer") {
            const response: Message = {
              role: "assistant",
              content: event.reply,
              sources: event.sources,
            };
            setMessages([...next, response]);
            return;
          }
        }
        if (done) throw new Error("The answer was cut off. Please try again.");
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(
          e instanceof Error &&
            !(e instanceof TypeError || e instanceof SyntaxError)
            ? e.message
            : "Pip couldn't connect. Please try again.",
        );
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  function send(text: string) {
    const question = text.trim();
    if (!question || request.current) return;
    setInput("");
    const prior =
      messages.at(-1)?.role === "user" ? messages.slice(0, -1) : messages;
    return ask([...prior, { role: "user", content: question }]);
  }

  function retry() {
    if (messages.length)
      return ask(
        messages.at(-1)?.role === "user" ? messages : messages.slice(0, -1),
      );
  }

  return {
    messages,
    input,
    setInput,
    loading,
    error,
    steps,
    send,
    stop,
    retry,
    newChat,
  };
}
