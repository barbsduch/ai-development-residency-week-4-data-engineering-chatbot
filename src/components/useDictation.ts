import { useEffect, useRef, useState } from "react";

type Options = { langs: string[]; processLocally: true };
interface Recognition {
  processLocally: boolean;
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: () => void;
  onend: () => void;
  onerror: (event: { error: string }) => void;
  onresult: (event: { results: SpeechRecognitionResultList }) => void;
}
interface Engine {
  new (): Recognition;
  available?: (options: Options) => Promise<string>;
  install?: (options: Options) => Promise<boolean>;
}
const options: Options = { langs: ["en-US"], processLocally: true };

export function useDictation() {
  const current = useRef<Recognition | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [pack, setPack] = useState<Engine | null>(null);

  function reset() {
    const previous = current.current;
    current.current = null;
    previous?.abort();
    setBusy(false);
    setPack(null);
    setNotice("");
  }

  useEffect(() => {
    function hide() {
      if (document.hidden) reset();
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      const previous = current.current;
      current.current = null;
      previous?.abort();
    };
  }, []);

  async function start(
    draft: string,
    limit: number,
    update: (text: string) => void,
    focus: () => void,
  ) {
    reset();
    const browser = window as Window & {
      SpeechRecognition?: Engine;
      webkitSpeechRecognition?: Engine;
    };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    const fallback =
      "This browser can’t transcribe locally. Use your keyboard’s dictation" +
      (/Macintosh/.test(navigator.userAgent)
        ? " (Edit → Start Dictation on Mac)"
        : "") +
      " or type here.";
    focus();
    if (!Engine) return setNotice(fallback);
    try {
      const mic = new Engine();
      if (!("processLocally" in mic)) return setNotice(fallback);
      mic.processLocally = true;
      if (!mic.processLocally) return setNotice(fallback);
      current.current = mic;
      setBusy(true);
      setNotice("Preparing on-device dictation…");
      const finish = (message: string) => {
        if (current.current !== mic) return;
        current.current = null;
        setBusy(false);
        setNotice(message);
      };
      if (Engine.available) {
        const status = await Engine.available(options);
        if (current.current !== mic) return;
        if (status === "downloadable" && Engine.install) {
          finish("On-device dictation needs an English language pack.");
          setPack(() => Engine);
          return;
        }
        if (status !== "available")
          return finish(
            status === "downloading"
              ? "English is downloading. Try again shortly."
              : fallback,
          );
      }
      mic.lang = options.langs[0];
      mic.interimResults = true;
      let heard = false;
      let clipped = false;
      mic.onstart = () => {
        if (current.current === mic) setNotice("Listening…");
      };
      mic.onresult = ({ results }) => {
        if (current.current !== mic) return;
        const words = Array.from(results, (r) => r[0].transcript.trim())
          .join(" ")
          .trim();
        if (!words) return;
        heard = true;
        const next = [draft.trimEnd(), words].filter(Boolean).join(" ");
        clipped = next.length > limit;
        update(next.slice(0, limit));
      };
      mic.onend = () =>
        finish(
          clipped
            ? "Character limit reached. Check the transcript."
            : heard
              ? ""
              : "No speech detected. Try again.",
        );
      mic.onerror = ({ error }) =>
        finish(
          error === "not-allowed"
            ? "Microphone access is blocked. Check your browser permissions."
            : error === "no-speech"
              ? "No speech detected. Try again."
              : error === "audio-capture"
                ? "No microphone available. Check your input device."
                : fallback,
        );
      mic.start();
    } catch {
      reset();
      setNotice(fallback);
    }
  }
  async function install() {
    if (!pack?.install) return;
    setNotice("Downloading English…");
    setPack(null);
    const ok = await pack.install(options).catch(() => false);
    setNotice((old) =>
      old === "Downloading English…"
        ? ok
          ? "English is ready. Tap the mic to start."
          : "Download failed. Try again or use keyboard dictation."
        : old,
    );
  }
  return {
    busy,
    notice,
    pack,
    install,
    start,
    reset,
    stop: () => {
      if (current.current?.onstart) current.current.stop();
      else reset();
    },
  };
}
