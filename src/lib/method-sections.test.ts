import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { splitMethodSections } from './method-sections';

describe('splitMethodSections', () => {
  it('cuts at h2s, keeps h3s, drops rules and ignores fenced hashes', () => {
    const { preface, sections } = splitMethodSections('intro\n\n## One\n\ntext\n\n### Sub\n\n---\n\n## Two\n\n```\n## not a heading\n```\n');
    expect(preface).toBe('intro');
    expect(sections.map(s => s.title)).toEqual(['One', 'Two']);
    expect(sections[0].body).toBe('text\n\n### Sub');
    expect(sections[1].body).toContain('## not a heading');
  });

  it('leaves a component block whole', () => {
    const { sections } = splitMethodSections('## A\n\n<Story>\n\n## Inside\n\n</Story>\n\n## B\n\nb', ['Story']);
    expect(sections.map(s => s.title)).toEqual(['A', 'B']);
    expect(sections[0].body).toContain('## Inside');
  });

  it('loses no section of the published methodologies', () => {
    for (const file of ['football-methodology', 'economics-methodology', 'methodology/eleicoes', 'nowcast-methodology']) {
      for (const locale of ['pt', 'en']) {
        const source = readFileSync(path.join(process.cwd(), 'src/content', file, `${locale}.mdx`), 'utf8');
        const headings = [...source.matchAll(/^## (.+)$/gm)].map(m => m[1].trim());
        expect(splitMethodSections(source).sections.map(s => s.title), `${file}/${locale}`).toEqual(headings);
      }
    }
  });
});
