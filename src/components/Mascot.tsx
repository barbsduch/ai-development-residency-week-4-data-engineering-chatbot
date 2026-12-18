import { useEffect, useRef, useState } from "react";
import "./mascot.css";

export function Mascot({ writing }: { writing: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  const [happy, setHappy] = useState(false);
  useEffect(() => {
    const el = button.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function look(e: PointerEvent) {
      if (motion.matches || e.pointerType !== "mouse") return;
      const box = el.getBoundingClientRect();
      const x = e.clientX - box.x - box.width / 2,
        y = e.clientY - box.y - box.height / 2;
      const distance = Math.max(110, Math.hypot(x, y));
      el.style.setProperty("--look-x", (x * 3) / distance + "px");
      el.style.setProperty("--look-y", (y * 2.5) / distance + "px");
    }
    window.addEventListener("pointermove", look);
    return () => window.removeEventListener("pointermove", look);
  }, []);
  useEffect(() => {
    if (!happy) return;
    const timer = setTimeout(() => setHappy(false), 1250);
    return () => clearTimeout(timer);
  }, [happy]);
  return (
    <button
      ref={button}
      type="button"
      className="bird"
      aria-label="Wave to Pip"
      title="Wave to Pip"
      onClick={() => setHappy(true)}
      data-writing={writing}
      data-happy={happy}
    >
      <svg
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 180 135"
        fill="none"
      >
        <title>Pip waving hello</title>
        <defs>
          <linearGradient id="blue" x2=".34" y2="1">
            <stop stopColor="#869CFF" />
            <stop offset=".48" stopColor="#637AFF" />
            <stop offset="1" stopColor="#4859DA" />
          </linearGradient>
          <linearGradient id="peach" x2="0" y2="1">
            <stop stopColor="#FFD080" />
            <stop offset="1" stopColor="#FF955B" />
          </linearGradient>
          <path id="spark" d="M0-11Q1-2 9 0Q1 1 0 11Q-1 1-9 0Q-1-2 0-11" />
        </defs>
        <ellipse cx="88" cy="124" rx="44" ry="5" fill="#6C76D9" opacity=".16" />
        <use
          href="#spark"
          transform="translate(29 49) rotate(-8)"
          fill="#FFBC39"
        />
        <use
          href="#spark"
          transform="translate(48 24) scale(.57)"
          fill="#89A1FF"
        />
        <use
          href="#spark"
          transform="translate(148 94) scale(.8)"
          fill="#FFBC39"
        />
        <circle cx="22" cy="76" r="2.8" fill="#9BB0FF" />
        <circle cx="123" cy="24" r="3" fill="#FFD06C" />
        <path
          d="M62 110C62 113 49 116 54 121C57 125 73 124 76 120L76 110M97 111L97 120C99 124 117 126 119 121C121 116 110 114 110 109"
          fill="url(#peach)"
        />
        <g className="breath">
          <path
            className="wing"
            d="M111 65C127 67 134 43 141 43C148 42 145 54 144 57C152 53 154 63 146 71C150 72 148 78 142 82Q130 91 114 90"
            fill="url(#blue)"
          />
          <g transform="rotate(-6 86 70)">
            <path
              d="M81 26C69 20 67 10 73 9C79 8 85 16 87 20C89 12 101 7 101 15Q101 20 94 25C120 28 130 51 130 80C130 107 114 118 86 118C53 118 41 104 42 80C43 49 54 31 81 26"
              fill="url(#blue)"
            />
            <path
              d="M50 69C50 45 69 37 82 47Q86 50 90 47C105 36 122 49 122 69C122 84 127 111 86 111C48 111 49 88 50 69"
              fill="#F9FBFF"
            />
            <g className="gaze">
              <g className="blink">
                <g fill="#17204A">
                  <ellipse cx="68" cy="64" rx="5" ry="7.5" />
                  <ellipse cx="104" cy="64" rx="5" ry="7.5" />
                </g>
                <g fill="white">
                  <circle cx="69" cy="61" r="1.6" />
                  <circle cx="105" cy="61" r="1.6" />
                </g>
              </g>
            </g>
            <g fill="#FFADAB">
              <ellipse cx="61" cy="75" rx="6" ry="3.5" />
              <ellipse cx="111" cy="75" rx="6" ry="3.5" />
            </g>
            <path d="M76 71Q86 92 96 71" fill="#C0543D" />
            <path d="M81 78Q86 74 91 78Q86 85 81 78" fill="#FF8D79" />
            <path
              d="M75 71Q86 59 97 71Q96 76 86 76Q76 76 75 71"
              fill="url(#peach)"
            />
            <path
              d="M43 65C35 72 29 89 36 98C43 105 58 89 57 77Q56 65 43 65"
              fill="url(#blue)"
            />
            <path
              d="M57 91Q61 97 65 91M70 95Q74 101 78 95"
              stroke="#D6E0FF"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        </g>
        <path
          className="rays"
          d="M144 33L148 25M154 40L162 36"
          stroke="#718BFF"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          className="heart"
          fill="#ff6687"
          d="M132 43C105 26 127 15 132 26C138 15 158 26 132 43Z"
        />
      </svg>
    </button>
  );
}
