"use client";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import SendIcon from "@mui/icons-material/Send";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import ExploreOutlinedIcon from "@mui/icons-material/ExploreOutlined";
import { Markdown } from "./Markdown";

type Source = { code: string; title: string };
type Message = { role: "user" | "assistant"; content: string; sources?: Source[] };

const STARTERS = [
  "I love working with animals and being outdoors. What careers fit me?",
  "What does a registered nurse do, what training is needed, and what is the pay?",
  "Creative careers that need little training and pay over $50,000",
  "Which careers are like graphic designers?",
];

export function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || loading) return;
    const next: Message[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setInput("");
    setError(null);
    setSteps([]);
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Something went wrong.");
      }
      // Read progress lines as they arrive, then the final answer.
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;
      while (!finished) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "status") setSteps((s) => [...s, event.text]);
          if (event.type === "error") throw new Error(event.error);
          if (event.type === "answer") {
            setMessages([...next, { role: "assistant", content: event.reply, sources: event.sources }]);
            finished = true;
          }
        }
      }
      if (!finished) throw new Error("The answer was cut off. Please try again.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  return (
    <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <Box component="header" sx={{ bgcolor: "primary.main", color: "primary.contrastText", py: 2 }}>
        <Container maxWidth="md" sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <ExploreOutlinedIcon aria-hidden />
          <Box sx={{ flex: 1 }}>
            <Typography component="h1" variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              Career Coach
            </Typography>
            <Typography variant="body2">Answers only from official U.S. career data (O*NET + BLS)</Typography>
          </Box>
          {messages.length > 0 && (
            <Button
              color="inherit"
              startIcon={<RestartAltIcon />}
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
            >
              New chat
            </Button>
          )}
        </Container>
      </Box>

      <Container component="main" maxWidth="md" sx={{ flex: 1, py: 3 }}>
        {messages.length === 0 && (
          <Box sx={{ mb: 3 }}>
            <Typography component="h2" variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
              Explore careers that fit you
            </Typography>
            <Typography sx={{ mb: 2 }}>
              Tell me what you enjoy, or ask about any job: what it involves, the skills and training it needs, pay and
              outlook, and careers like it. I only use official U.S. data (O*NET and the Bureau of Labor Statistics), so if
              it is not in my data, I will tell you.
            </Typography>
            <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
              Try one of these
            </Typography>
            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1 }}>
              {STARTERS.map((s) => (
                <Chip
                  key={s}
                  label={s}
                  onClick={() => send(s)}
                  variant="outlined"
                  color="primary"
                  sx={{ height: "auto", py: 1, "& .MuiChip-label": { whiteSpace: "normal" } }}
                />
              ))}
            </Stack>
          </Box>
        )}

        <Stack component="ol" spacing={2} aria-label="Conversation" aria-live="polite" sx={{ listStyle: "none", p: 0, m: 0 }}>
          {messages.map((m, i) => (
            <Box component="li" key={i} sx={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
              <Paper
                elevation={0}
                sx={{
                  px: 2,
                  py: 1.5,
                  maxWidth: { xs: "95%", sm: "85%" },
                  bgcolor: m.role === "user" ? "primary.main" : "background.paper",
                  color: m.role === "user" ? "primary.contrastText" : "text.primary",
                  border: m.role === "user" ? "none" : 1,
                  borderColor: "divider",
                }}
              >
                <Typography component="h3" variant="caption" sx={{ fontWeight: 700, display: "block", mb: 0.5 }}>
                  {m.role === "user" ? "You" : "Career Coach"}
                </Typography>
                {m.role === "user" ? (
                  <Typography sx={{ whiteSpace: "pre-wrap" }}>{m.content}</Typography>
                ) : (
                  <Markdown text={m.content} />
                )}
                {m.sources && m.sources.length > 0 && (
                  <Box sx={{ mt: 1.5 }}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      O*NET careers used (opens O*NET OnLine):
                    </Typography>
                    <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 0.75, mt: 0.5 }}>
                      {m.sources.map((s) => (
                        <Chip
                          key={s.code}
                          size="small"
                          component="a"
                          clickable
                          href={`https://www.onetonline.org/link/summary/${s.code}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          label={`${s.title} (${s.code})`}
                        />
                      ))}
                    </Stack>
                  </Box>
                )}
              </Paper>
            </Box>
          ))}
        </Stack>

        {loading && (
          <Box sx={{ mt: 2 }} role="status" aria-live="polite">
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <CircularProgress size={20} aria-hidden />
              <Typography sx={{ fontWeight: 600 }}>{steps[steps.length - 1] ?? "Starting"}...</Typography>
            </Stack>
            {steps.length > 1 && (
              <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 4.5, color: "text.secondary" }}>
                {steps.slice(0, -1).map((s, i) => (
                  <Typography component="li" variant="body2" key={i}>
                    {s} ✓
                  </Typography>
                ))}
              </Box>
            )}
          </Box>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
        <div ref={endRef} />
      </Container>

      <Box
        component="form"
        onSubmit={onSubmit}
        sx={{ position: "sticky", bottom: 0, bgcolor: "background.default", borderTop: 1, borderColor: "divider", py: 1.5 }}
      >
        <Container maxWidth="md" sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
          <TextField
            inputRef={inputRef}
            label="Ask about a career"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            multiline
            maxRows={4}
            fullWidth
            size="small"
            slotProps={{ htmlInput: { maxLength: 1500 } }}
            sx={{ bgcolor: "background.paper" }}
          />
          <Button type="submit" variant="contained" disabled={loading || !input.trim()} endIcon={<SendIcon />} sx={{ minHeight: 40 }}>
            Send
          </Button>
        </Container>
      </Box>
      <Box component="footer">
        <Container maxWidth="md" sx={{ pb: 2 }}>
          <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
            Pay and job outlook come from the{" "}
            <Link href="https://www.bls.gov/oes/" target="_blank" rel="noopener noreferrer">
              U.S. Bureau of Labor Statistics
            </Link>{" "}
            (May 2025 wages, 2025-35 projections). This site includes information from the{" "}
            <Link href="https://www.onetcenter.org/database.html" target="_blank" rel="noopener noreferrer">
              O*NET 31.1 Database
            </Link>{" "}
            by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA), used under the{" "}
            <Link href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
              CC BY 4.0
            </Link>{" "}
            license. O*NET® is a trademark of USDOL/ETA. This app has modified some of this information; USDOL/ETA has not
            approved, endorsed or tested these changes. AI answers can contain mistakes.
          </Typography>
        </Container>
      </Box>
    </Box>
  );
}
