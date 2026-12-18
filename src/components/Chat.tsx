"use client";
import { useRef, useState } from "react";
import { Mascot } from "./Mascot";
import { WelcomeLoader } from "./WelcomeLoader";
import Image from "next/image";
import Mic from "@mui/icons-material/MicNoneRounded";
import { useDictation } from "./useDictation";
import { useColorScheme } from "@mui/material/styles";
import Moon from "@mui/icons-material/DarkModeOutlined";
import Sun from "@mui/icons-material/LightModeOutlined";
import Add from "@mui/icons-material/Add";
import Close from "@mui/icons-material/Close";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import StopRounded from "@mui/icons-material/StopRounded";
import NorthEast from "@mui/icons-material/NorthEast";
import CasinoOutlined from "@mui/icons-material/CasinoOutlined";
import VerifiedOutlined from "@mui/icons-material/VerifiedOutlined";
import TextareaAutosize from "@mui/material/TextareaAutosize";
import { useChat } from "./useChat";
import { Conversation } from "./Conversation";
import "./pip.css";

import { starters, ideas } from "./starters";

function ThemeSwitch() {
  const { mode, systemMode, setMode } = useColorScheme();
  const dark = (mode === "system" ? systemMode : mode) === "dark";
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      className="themeSwitch"
      title={label}
      aria-label={label}
      onClick={() => setMode(dark ? "light" : "dark")}
    >
      <Moon className="moon" />
      <Sun className="sun" />
    </button>
  );
}

export function Chat() {
  const chat = useChat();
  const voice = useDictation();

  const { input, setInput, loading, messages, send } = chat;
  const home = !messages.length;
  const field = useRef<HTMLTextAreaElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [detail, setDetail] = useState("");
  const starter = active === null ? null : starters[active];
  const value = starter ? detail : input;
  const limit = starter ? 300 : 1500;

  function choose(index: number | null) {
    voice.reset();
    setActive(index);
    setDetail("");
    field.current?.focus();
  }

  function submit(unsure = false) {
    if (loading || (!unsure && !value.trim())) return;
    const question = starter
      ? unsure
        ? starter.unsure
        : starter.build(detail.trim().replace(/[.?!]+$/, ""))
      : input;
    voice.reset();
    setActive(null);
    setDetail("");
    send(question);
  }

  function suggest() {
    voice.reset();
    const choices = ideas.filter((i) => i !== input);
    setInput(choices[Math.floor(Math.random() * choices.length)]);
    field.current?.focus();
  }
  const composer = (
    <form
      className="ask"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {starter && (
        <div className="guide">
          <label htmlFor="question">{starter.question}</label>
          <button
            type="button"
            aria-label="Back to all questions"
            onClick={() => choose(null)}
          >
            <Close fontSize="small" />
          </button>
        </div>
      )}
      <TextareaAutosize
        id="question"
        ref={field}
        maxRows={5}
        readOnly={voice.busy}
        maxLength={limit}
        aria-label={starter ? undefined : "Ask Pip about careers"}
        placeholder={
          starter?.hint ??
          (home ? "Ask me anything about careers…" : "Ask a follow-up…")
        }
        value={value}
        onChange={(e) => (starter ? setDetail : setInput)(e.target.value)}
        onKeyDown={(e) => {
          if (voice.busy) {
            if (e.key === "Escape") voice.reset();
            return;
          }
          if (starter && e.key === "Escape") choose(null);
          if (
            e.key === "Enter" &&
            !e.shiftKey &&
            !e.nativeEvent.isComposing &&
            !loading
          ) {
            e.preventDefault();
            submit();
          }
        }}
      />
      {voice.notice && (
        <div className="voice-status" role="status">
          {voice.notice}
          {voice.pack && (
            <button type="button" onClick={voice.install}>
              Download English
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss dictation"
            onClick={voice.reset}
          >
            <Close fontSize="small" />
          </button>
        </div>
      )}
      <div className="tools">
        {starter ? (
          <button type="button" className="idea" onClick={() => submit(true)}>
            I’m not sure
          </button>
        ) : (
          home && (
            <button type="button" className="idea" onClick={suggest}>
              <CasinoOutlined />
              Surprise me
            </button>
          )
        )}
        {value.length > limit - 50 && (
          <small>
            {value.length}/{limit}
          </small>
        )}
        {!loading && (
          <button
            type="button"
            className="mic"
            aria-label={voice.busy ? "Stop dictation" : "Dictate a message"}
            title={voice.busy ? "Stop dictation" : "Dictate a message"}
            aria-pressed={voice.busy}
            disabled={!voice.busy && value.length >= limit}
            onClick={() =>
              voice.busy
                ? voice.stop()
                : voice.start(
                    value,
                    limit,
                    starter ? setDetail : setInput,
                    () => field.current?.focus(),
                  )
            }
          >
            {voice.busy ? <StopRounded /> : <Mic />}
          </button>
        )}
        {loading ? (
          <button
            key="stop"
            className="submit"
            type="button"
            aria-label="Stop response"
            onClick={chat.stop}
          >
            <StopRounded />
          </button>
        ) : (
          <button
            key="send"
            className="submit"
            aria-label="Send message"
            disabled={!value.trim() || voice.busy}
          >
            <ArrowUpward />
          </button>
        )}
      </div>
    </form>
  );
  return (
    <div className={home ? "pip welcome" : "pip thread"}>
      <WelcomeLoader />
      <header>
        <div className="brand">
          <Image src="/icon.svg" alt="" width={39} height={39} />
          Pip<span>Career coach</span>
        </div>
        <ThemeSwitch />
        <button
          className="fresh"
          onClick={() => {
            choose(null);
            chat.newChat();
            field.current?.focus();
          }}
        >
          <Add />
          New chat
        </button>
      </header>
      {home ? (
        <main className="landing">
          <Mascot writing={!!value.trim()} />
          <h1>
            Hi, I’m <em>Pip!</em>
          </h1>
          <p>Let’s find a career that feels like you.</p>
          {composer}
          {starter ? (
            <div className="examples" role="group" aria-label="Example answers">
              {starter.examples.map((example) => (
                <button
                  key={example}
                  onClick={() => {
                    voice.reset();
                    setDetail(example);
                    field.current?.focus();
                  }}
                >
                  {example}
                </button>
              ))}
            </div>
          ) : (
            <div className="starters">
              {starters.map(({ title }, i) => (
                <button key={title} onClick={() => choose(i)}>
                  <span
                    className="art"
                    style={{ backgroundPosition: (i * 100) / 3 + "% 0" }}
                  />
                  <NorthEast />
                  {title}
                </button>
              ))}
            </div>
          )}
        </main>
      ) : (
        <>
          <Conversation
            {...chat}
            send={(text) => {
              voice.reset();
              send(text);
            }}
            retry={() => {
              voice.reset();
              chat.retry();
            }}
          />
          <div className="dock">{composer}</div>
        </>
      )}
      <footer>
        <button onClick={() => modal.current?.showModal()}>
          <VerifiedOutlined />
          Powered by O*NET &amp; BLS data
        </button>
        <span>·</span>Pip can make mistakes.
      </footer>
      <dialog
        ref={modal}
        aria-labelledby="panel-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) modal.current?.close();
        }}
      >
        <div className="panel">
          <button
            aria-label="Close"
            className="close"
            onClick={() => modal.current?.close()}
          >
            <Close />
          </button>
          <h2 id="panel-title">Where answers come from</h2>
          <p>
            Pip uses official U.S. career data. Pay and job outlook come from
            the{" "}
            <a
              href="https://www.bls.gov/oes/"
              target="_blank"
              rel="noopener noreferrer"
            >
              U.S. Bureau of Labor Statistics
            </a>{" "}
            (May 2025 wages, 2025-35 projections). This site includes
            information from the{" "}
            <a
              href="https://www.onetcenter.org/database.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              O*NET 31.1 Database
            </a>{" "}
            by the U.S. Department of Labor, Employment and Training
            Administration (USDOL/ETA), used under the{" "}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              CC BY 4.0
            </a>{" "}
            license. O*NET® is a trademark of USDOL/ETA. This app has modified
            some of this information; USDOL/ETA has not approved, endorsed or
            tested these changes. AI answers can contain mistakes.
          </p>
        </div>
      </dialog>
    </div>
  );
}
