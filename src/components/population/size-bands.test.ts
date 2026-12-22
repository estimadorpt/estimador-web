import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { METHODOLOGY_ANCHORS, headingSlug } from './quality/anchors';

/**
 * Contract 2.0 (data release v1.1, DECISIONS §26-§27): the A/B/C grade is gone.
 * Every surface that showed it now shows the parish's size band, the release's
 * note for that band (meta.size_bands, verbatim) and, where the design shows a
 * number, the parish's error. The components are TSX, which these node tests do
 * not render, so they are held by their sources (as trust-pages.test.ts holds
 * the quality page); the words themselves are tested in labels, how-to-read and
 * share-card tests.
 */
const root = process.cwd();
const source = (file: string) => readFileSync(path.join(root, file), 'utf8');

function files(dir: string, keep: (file: string) => boolean): string[] {
  return readdirSync(path.join(root, dir)).flatMap(name => {
    const file = path.join(dir, name);
    if (statSync(path.join(root, file)).isDirectory()) return files(file, keep);
    return keep(file) ? [file] : [];
  });
}

const notTest = (file: string) => /\.(tsx?|mdx|css)$/.test(file) && !/\.test\.tsx?$/.test(file);
const SURFACES = [
  ...files('src/components/population', notTest),
  ...files('src/app/[locale]/populacao', notTest),
  ...files('src/lib/population', notTest),
  ...files('src/content/population-methodology', notTest),
  'src/content/about/pt.mdx',
  'src/content/about/en.mdx',
  'src/components/miniatura/Explainer.tsx',
  'src/app/[locale]/metodologia/page.tsx',
  'src/types/population.ts',
  'messages/pt.json',
  'messages/en.json',
];

describe('no quality grade anywhere on the population pages (contract 2.0)', () => {
  it('names no tier A, B or C, in either language, in code, copy or content', () => {
    const grade = /\bN[íi]vel [ABC]\b|\bTier [ABC]\b|n[íi]veis A, B e C|tiers A, B and C|n[íi]ve(?:l|is) de qualidade|quality tiers?\b/i;
    for (const file of SURFACES) {
      const hits = source(file).split('\n').filter(line => grade.test(line));
      expect(hits, file).toEqual([]);
    }
  });

  it('reads no grade field and no grade helper', () => {
    const helpers = /\bTIER_COPY\b|tierMeaningFor|TIER_B_MAX|quality_tier_policy|quality_summary|counts\.tiers|eligible_tiers|\.tier\b|tierNote/;
    for (const file of SURFACES) {
      const hits = source(file).split('\n').filter(line => helpers.test(line));
      expect(hits, file).toEqual([]);
    }
  });
});

describe('every surface that showed the grade shows the size band and the release’s note', () => {
  it('the parish page: the band, its note and the error beside its band’s median', () => {
    const page = source('src/components/population/parish/ParishPage.tsx');
    // The rewritten notes do not repeat the band (DECISIONS §28): the site's label always heads them.
    expect(page).toContain('<b className="text-[17px]">{SIZE_BAND_COPY[place.sizeBand].label[locale]}.</b>');
    // The release's note is said once, verbatim, in "how to read this page".
    expect(source('src/components/population/parish/how-to-read.ts')).toContain('bandNote(meta.size_bands, place.sizeBand, locale)');
    expect(page).toContain('parishError(place.error, place.sizeBand, meta.size_bands, locale)');
    expect(page).toContain('#dimensao');
  });

  it('the hub, the region tables, the map, the game, the quality and data pages and the methodology', () => {
    expect(source('src/components/population/hub/KeyFacts.tsx')).toMatch(/SIZE_BAND_ORDER\.map[\s\S]*formatErrorPercent\(bands\[band\]\.person_srmse_median\.median, locale\)/);
    expect(source('src/components/population/hub/RegionParishes.tsx')).toContain('SIZE_BAND_COPY[band]?.short[locale]');
    const map = source('src/components/population/map/PopulationMap.tsx');
    expect(map).toContain('bandFill(band, uid)');
    expect(map).toContain('<BandSwatch band={band} />');
    expect(map).toContain('bandNotes?.[readout.parish.sizeBand]');
    expect(source('src/components/population/game/MysteryGame.tsx')).toContain('bandNote(meta.size_bands, entry.size_band, locale)');
    const quality = source('src/app/[locale]/populacao/qualidade/page.tsx');
    expect(quality).toContain('id="dimensao"');
    expect(quality).toContain('bandNote(meta.size_bands, band, locale)');
    expect(quality).toContain('meta.one_run?.[locale]');
    expect(source('src/app/[locale]/populacao/dados/page.tsx')).toContain('meta.counts.size_bands');
    expect(source('src/components/population/quality/MethodologyBlocks.tsx')).toContain('SizeBands: () =>');
    for (const locale of ['pt', 'en'] as const) {
      const mdx = source(`src/content/population-methodology/${locale}.mdx`);
      expect(mdx).toContain('<SizeBands />');
      expect(mdx).not.toContain('<Tiers />');
      const headings = mdx.split('\n').filter(line => line.startsWith('## ')).map(line => headingSlug(line.slice(3)));
      expect(headings).toContain(METHODOLOGY_ANCHORS.sizeBands[locale]);
    }
  });

  it('never says "fewer than 0": the minimum-cell sentences need a minimum (contract 2.0 answers say 0)', () => {
    expect(source('src/app/[locale]/populacao/qualidade/page.tsx')).toContain('meta.counts.suppressed_cells > 0 && meta.minimum_cell > 0');
    expect(source('src/components/population/quality/MethodologyBlocks.tsx')).toContain('suppressed > 0 && meta.minimum_cell > 0');
    expect(source('src/components/population/parish/how-to-read.ts')).toContain('suppressed && meta.minimum_cell > 0');
  });

  it('prints the parish error and every band median as a share of an average cell, never as a decimal (DECISIONS §28)', () => {
    for (const file of [
      'src/components/population/parish/ParishPage.tsx',
      'src/app/[locale]/populacao/qualidade/page.tsx',
      'src/components/population/hub/KeyFacts.tsx',
      'src/components/population/quality/MethodologyBlocks.tsx',
    ]) {
      expect(source(file), file).not.toMatch(/formatFit\(/);
    }
    expect(source('src/components/population/parish/ParishPage.tsx')).toContain('de uma célula média');
    expect(source('src/app/[locale]/populacao/qualidade/page.tsx')).toContain('formatErrorPercent(measured.median, locale)');
  });

  it('shows each band’s error and its run-to-run spread side by side, with no cut-off deciding what to say (DECISIONS §28)', () => {
    const quality = source('src/app/[locale]/populacao/qualidade/page.tsx');
    expect(quality).toContain("formatErrorPercent(measured.median, locale)");
    expect(quality).toContain('errorPoints(spread.median, locale).digits');
    expect(quality).not.toMatch(/typical_error|smallBarely|bedParishes|não se distinguem|cannot be told apart/);
  });

  it('fills the map by size band only, never by the error (one run cannot rank parishes)', () => {
    const hatch = source('src/components/population/map/band-hatch.tsx');
    expect(hatch).toMatch(/export function bandFill\(band: SizeBand \| undefined/);
    expect(source('src/components/population/map/PopulationMap.tsx')).not.toMatch(/person_srmse_median|srmse/);
  });
});
