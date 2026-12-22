/**
 * A methodology's MDX cut at its "## " headings, so each section can be a
 * closed row of the page's "Em detalhe" list. Fenced code is skipped, and a
 * heading inside a multi-line component block (`<MethodStory>`) stays with the
 * block. Horizontal rules between sections go: the rows draw their own.
 */
export interface MethodSection {
  title: string;
  body: string;
}

export function splitMethodSections(source: string, blocks: readonly string[] = []): { preface: string; sections: MethodSection[] } {
  const sections: MethodSection[] = [];
  const preface: string[] = [];
  let current: { title: string; lines: string[] } | null = null;
  let fenced = false;
  let block: string | null = null;
  for (const line of source.split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    if (!fenced) {
      if (block) {
        if (line.startsWith(`</${block}>`)) block = null;
      } else {
        block = blocks.find(b => line.startsWith(`<${b}>`)) ?? null;
      }
      const heading = block ? null : /^## (.+)$/.exec(line);
      if (heading) {
        if (current) sections.push({ title: current.title, body: clean(current.lines) });
        current = { title: heading[1].trim(), lines: [] };
        continue;
      }
    }
    (current ? current.lines : preface).push(line);
  }
  if (current) sections.push({ title: current.title, body: clean(current.lines) });
  return { preface: clean(preface), sections };
}

const clean = (lines: string[]) => lines.join('\n').replace(/^---$/gm, '').trim();
