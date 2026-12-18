// A small, safe Markdown renderer for the bot's answers: headings, bullet and numbered lists, bold.
// It builds React elements only (no raw HTML), so answer text can never inject code.
import { Fragment, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

type Block = { kind: "p" | "h" | "ul" | "ol"; lines: string[] };

function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      blocks.push({ kind: "p", lines: [] });
      continue;
    }
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (heading) blocks.push({ kind: "h", lines: [heading[1]] });
    else if (bullet) {
      if (last?.kind === "ul") last.lines.push(bullet[1]);
      else blocks.push({ kind: "ul", lines: [bullet[1]] });
    } else if (numbered) {
      if (last?.kind === "ol") last.lines.push(numbered[1]);
      else blocks.push({ kind: "ol", lines: [numbered[1]] });
    }
    else if (last?.kind === "p" && last.lines.length) last.lines.push(line.trim());
    else blocks.push({ kind: "p", lines: [line.trim()] });
  }
  return blocks.filter((b) => b.lines.length);
}

export function Markdown({ text }: { text: string }) {
  return (
    <Box sx={{ "& > *:first-of-type": { mt: 0 }, "& > *:last-child": { mb: 0 } }}>
      {toBlocks(text).map((b, i) => {
        if (b.kind === "h")
          return (
            <Typography key={i} component="h4" variant="subtitle1" sx={{ fontWeight: 700, mt: 1.5, mb: 0.5 }}>
              {inline(b.lines[0].replace(/\*\*/g, ""))}
            </Typography>
          );
        if (b.kind === "ul" || b.kind === "ol")
          return (
            <Box key={i} component={b.kind} sx={{ pl: 3, my: 1 }}>
              {b.lines.map((l, j) => (
                <Typography key={j} component="li" sx={{ mb: 0.5 }}>
                  {inline(l)}
                </Typography>
              ))}
            </Box>
          );
        return (
          <Typography key={i} sx={{ my: 1 }}>
            {inline(b.lines.join(" "))}
          </Typography>
        );
      })}
    </Box>
  );
}
