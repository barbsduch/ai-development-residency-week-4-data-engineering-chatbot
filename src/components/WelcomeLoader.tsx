"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import styles from "./WelcomeLoader.module.css";

export function WelcomeLoader() {
  const [phase, setPhase] = useState<"loading" | "ready" | "done">("loading");

  // Render with the initial HTML. Only start the exit once the chat has mounted.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return;
    }
    setPhase("ready");
    const fallback = window.setTimeout(() => setPhase("done"), 1400);
    return () => window.clearTimeout(fallback);
  }, []);

  if (phase === "done") return null;
  return (
    <div
      role="status"
      className={styles.splash}
      data-ready={phase === "ready"}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setPhase("done");
      }}
    >
      <Image priority src="/pip.svg" alt="" width={160} height={120} />
      <strong>Pip</strong>
      <span className={styles.dots} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className={styles.label}>Loading your career coach…</span>
    </div>
  );
}
