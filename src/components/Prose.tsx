/**
 * Renders lesson and guide bodies. Deliberately tiny: paragraphs separated by
 * blank lines, "## " subheadings, and "- " bullet lists. No HTML is parsed, so
 * content is data, never markup.
 */
export function Prose({ body }: { body: string }) {
  const blocks = body.trim().split(/\n\s*\n/);
  return (
    <div className="prose-lite">
      {blocks.map((block, i) => {
        const lines = block.split("\n").map((l) => l.trimEnd());
        if (lines[0].startsWith("## ")) {
          return (
            <h3 key={i} className="mt-9 mb-2 text-[17px] font-semibold tracking-tight">{lines[0].slice(3)}</h3>
          );
        }
        if (lines.every((l) => l.startsWith("- "))) {
          return (
            <ul key={i} className="my-4 list-disc space-y-1.5 pl-5 text-[15.5px] leading-[1.7] text-[var(--color-ink-soft)]">
              {lines.map((l, j) => <li key={j}>{l.slice(2)}</li>)}
            </ul>
          );
        }
        return (
          <p key={i} className="my-4 text-[15.5px] leading-[1.75] text-pretty text-[var(--color-ink-soft)]">
            {lines.join(" ")}
          </p>
        );
      })}
    </div>
  );
}
