// A small, safe Markdown renderer for the bot's answers: headings, lists, tables, bold.
// It builds React elements only (no raw HTML), so answer text can never inject code.
import { Fragment, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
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

type Block = { kind: "p" | "h" | "ul" | "ol" | "table"; lines: string[] };

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
const isDivider = (line: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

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
    if (/^\s*-{3,}\s*$/.test(line)) continue; // horizontal rule
    if (line.trim().startsWith("|")) {
      if (last?.kind === "table") last.lines.push(line);
      else blocks.push({ kind: "table", lines: [line] });
      continue;
    }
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
        if (b.kind === "table") {
          const rows = b.lines.filter((l) => !isDivider(l)).map(cells);
          const [head, ...body] = rows;
          return (
            <Box key={i} sx={{ overflowX: "auto", my: 1.5 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {head.map((c, j) => (
                      <TableCell key={j} sx={{ fontWeight: 700 }}>
                        {inline(c)}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {body.map((r, j) => (
                    <TableRow key={j}>
                      {r.map((c, k) => (
                        <TableCell key={k}>{inline(c)}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          );
        }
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
