"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import ArrowDownwardRounded from "@mui/icons-material/ArrowDownwardRounded";
import ArrowOutwardRounded from "@mui/icons-material/ArrowOutwardRounded";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import CheckRounded from "@mui/icons-material/CheckRounded";
import ReplayRounded from "@mui/icons-material/ReplayRounded";
import { Markdown } from "./Markdown";
import styles from "./Conversation.module.css";

import type { Message } from "./useChat";

type Props = {
  messages: Message[];
  steps: string[];
  loading: boolean;
  error: string | null;
  retry: () => void;
  send: (text: string) => void;
};

const sourceUrl = (code: string) =>
  "https://www.onetonline.org/link/summary/" + encodeURIComponent(code);

function CopyAnswer({ message }: { message: Message }) {
  const [label, setLabel] = useState("Copy");
  const timer = useRef<number | undefined>(undefined);
  useLayoutEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    const links = message.sources?.map(
      (s) => s.title + " " + sourceUrl(s.code),
    );
    try {
      await navigator.clipboard.writeText(
        [message.content, ...(links ?? [])].join("\n\n"),
      );
      setLabel("Copied");
    } catch {
      setLabel("Select text to copy");
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLabel("Copy"), 2200);
  }
  return (
    <Button
      size="small"
      onClick={copy}
      aria-live="polite"
      startIcon={label === "Copied" ? <CheckRounded /> : <ContentCopyRounded />}
    >
      {label}
    </Button>
  );
}

function Pip() {
  return (
    <div className={styles.pip}>
      <Image src="/icon.svg" width={34} height={34} alt="" />
      Pip
    </div>
  );
}

export function Conversation({
  messages,
  loading,
  steps,
  error,
  retry,
  send,
}: Props) {
  const pane = useRef<HTMLDivElement>(null);
  const lastQuestion = useRef<HTMLLIElement>(null);
  const following = useRef(true);
  const previousQuestion = useRef<Message | undefined>(undefined);
  const [showJump, setShowJump] = useState(false);
  const last = messages.at(-1);
  const question = last?.role === "user" ? last : messages.at(-2);
  const sources = last?.sources ?? [];

  // Keep the beginning of long answers in view, unless the reader scrolled back.
  useLayoutEffect(() => {
    const el = pane.current;
    if (!el) return;
    if (previousQuestion.current !== question || loading || following.current) {
      el.scrollTop = Math.max(
        0,
        (lastQuestion.current?.offsetTop ?? el.scrollHeight) - 20,
      );
    }
    previousQuestion.current = question;
    setShowJump(el.scrollHeight - el.scrollTop - el.clientHeight > 100);
  }, [question, last, loading, error]);

  function onScroll() {
    const el = pane.current!;
    following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    setShowJump(!following.current);
  }

  return (
    <div className={styles.wrap}>
      <div
        className={styles.scroll}
        ref={pane}
        onScroll={onScroll}
        tabIndex={0}
        role="region"
        aria-label="Career conversation"
      >
        <div className={styles.inner}>
          <ol className={styles.list} aria-live="polite">
            {messages.map((message, index) =>
              message.role === "user" ? (
                <li
                  key={index}
                  className={styles.question}
                  ref={message === question ? lastQuestion : null}
                  aria-label="You"
                >
                  {message.content}
                </li>
              ) : (
                <li key={index}>
                  <Pip />
                  <div className={styles.answer}>
                    <Markdown text={message.content} />
                    {!!message.sources?.length && (
                      <details className={styles.sources} onToggle={onScroll}>
                        <summary>
                          O*NET sources ({message.sources.length})
                        </summary>
                        {message.sources.map((s) => (
                          <a
                            key={s.code}
                            href={sourceUrl(s.code)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {s.title} ({s.code}){" "}
                            <ArrowOutwardRounded fontSize="inherit" />
                          </a>
                        ))}
                      </details>
                    )}
                    <div className={styles.actions}>
                      <CopyAnswer key={message.content} message={message} />
                      {message === last && !loading && (
                        <Button
                          size="small"
                          onClick={retry}
                          startIcon={<ReplayRounded />}
                        >
                          Regenerate
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              ),
            )}
          </ol>
          {loading && (
            <div role="status" className={styles.progress}>
              <Pip />
              <div>
                <CircularProgress size={15} aria-hidden />
                {steps.at(-1) || "Thinking"}…
              </div>
            </div>
          )}
          {error && (
            <Alert
              severity={error === "Response stopped." ? "info" : "error"}
              action={
                <Button color="inherit" onClick={retry}>
                  Retry
                </Button>
              }
            >
              {error}
            </Alert>
          )}
          {!loading && !error && last?.role === "user" && (
            <Button onClick={retry} startIcon={<ReplayRounded />}>
              Try again
            </Button>
          )}
          {!loading && !error && sources.length > 0 && (
            <div className={styles.prompts}>
              {(sources.length > 1
                ? [
                    "How do pay and job growth compare?",
                    "Which takes the least training?",
                  ]
                : [
                    "How can I get started?",
                    "What other jobs use these skills?",
                  ]
              ).map((text) => (
                <Button
                  key={text}
                  variant="outlined"
                  onClick={() => send(text)}
                >
                  {text}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
      {showJump && (
        <IconButton
          className={styles.jump}
          aria-label="Jump to latest message"
          onClick={() => {
            const el = pane.current!;
            el.scrollTop = el.scrollHeight;
          }}
        >
          <ArrowDownwardRounded fontSize="small" />
        </IconButton>
      )}
    </div>
  );
}
