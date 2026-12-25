import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Next serialises every server-rendered tree into each page's RSC payload,
 * twice (the .txt and the copy inlined in the HTML), and each page carries
 * its own footer plus both not-found boundaries in both languages. Drawn by
 * server components, the logo's outlined paths, five footers and four 404
 * bodies were about 70 KB of every payload: 62 MB of a 200 MB export
 * (November 2026, against a 220 MB budget). As client components with no
 * state they travel as a reference and a few strings. The long repeated
 * markup of the heaviest pages goes the same way (December 2026): the table
 * twins, the 308 municipalities, the hundred voters and the games listed
 * under each of the season's matches.
 */
const CLIENT_VIEWS = [
  'src/components/Logo.tsx',
  'src/components/SiteFooterView.tsx',
  'src/components/NotFoundBodyView.tsx',
  'src/components/NotFoundHeaderView.tsx',
  'src/components/viz/ChartTable.tsx',
  'src/components/municipality/MunicipalityTable.tsx',
  'src/components/nowcast/HundredVoters.tsx',
  'src/components/football/OtherFixtures.tsx',
];

const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8');

describe('what pages repeat travels as client views', () => {
  it.each(CLIENT_VIEWS)('%s is a client component', file => {
    expect(read(file).trimStart().startsWith("'use client'")).toBe(true);
  });

  it('keeps the wordmark paths out of server components', () => {
    // The server halves pass strings; only the views import the logo.
    for (const file of ['src/components/SiteFooter.tsx', 'src/components/NotFoundBody.tsx']) {
      const source = read(file);
      expect(source, file).not.toMatch(/from '\.\/Logo'|brand\/wordmark/);
      expect(source, file).not.toContain('<footer');
      expect(source, file).not.toContain('<main');
    }
  });
});

describe('the logo on a page', () => {
  it('is drawn by the header alone, and repeated in the footer', () => {
    const logo = read('src/components/Logo.tsx');
    expect(logo).toContain('return <LogoHorizontal id={headerWordmark(locale)}');
    expect(logo).toContain('return <LogoHorizontal repeats={headerWordmark(locale)}');
    for (const [file, drawn] of [
      ['src/components/Header.tsx', '<HeaderLogo locale={locale} />'],
      ['src/components/NotFoundHeaderView.tsx', '<HeaderLogo locale={locale} />'],
      ['src/components/SiteFooterView.tsx', '<FooterLogo locale={locale} />'],
    ]) {
      expect(read(file).split(drawn), file).toHaveLength(2);
      expect(read(file), file).not.toContain('<LogoHorizontal');
    }
  });

  it('has a header above every footer, for the footer to repeat', () => {
    const app = path.join(process.cwd(), 'src/app');
    const sources = readdirSync(app, { recursive: true, encoding: 'utf8' })
      .filter(file => file.endsWith('.tsx'))
      .map(file => ({ file, source: read(path.join('src/app', file)) }))
      .filter(({ source }) => source.includes('<SiteFooter'));
    expect(sources.length).toBeGreaterThan(40);
    for (const { file, source } of sources) {
      const count = (tag: RegExp) => source.match(tag)?.length ?? 0;
      // The locale's not-found holds the footer in both languages and shows the header's.
      const footers = file === '[locale]/not-found.tsx' ? 1 : count(/<SiteFooter\b/g);
      expect(count(/<(?:Header|NotFoundHeader)\b/g), file).toBe(footers);
    }
  });
});
