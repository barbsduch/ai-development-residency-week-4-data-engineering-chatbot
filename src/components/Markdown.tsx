import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./Markdown.module.css";

// Keep external navigation in the verified sources section. Never load
// model-generated images or interpret HTML in a response.
const components: Components = {
  a: ({ children }) => <>{children}</>,
  img: ({ alt }) => <>{alt}</>,
  h1: ({ children }) => <h2>{children}</h2>,
  table: ({ children }) => (
    <div
      className={styles.comparison}
      tabIndex={0}
      role="region"
      aria-label="Career comparison"
    >
      <table>{children}</table>
    </div>
  ),
};

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  // Preserve the asterisk in O*NET even inside emphasized text.
  const source = text
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/O\*NET/g, "O\\*NET")
    .replace(/^([ \t]*)•\s+/gm, "$1- ");
  return (
    <div className={styles.prose}>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
        components={components}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
});
