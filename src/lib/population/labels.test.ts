import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PopulationMeta } from '@/types/population';
import { parishCitation, releaseCitation } from './cite';
import { bandNote, bandNotesFor, formatFit, isSizeBand, parishError, RECIPE_CAVEAT, RECIPE_COPY, REASON_COPY, SIZE_BAND_COPY, SIZE_BAND_ORDER, sourceLine } from './labels';

// Contract 2.0 fixtures (src/test-fixtures/population-v2/README.md): the release on
// disk stays v1.0.3 until the v1.1 sync, and this code no longer reads its grades.
const FIXTURE = path.join(process.cwd(), 'src/test-fixtures/population-v2/web');
const meta = JSON.parse(fs.readFileSync(path.join(FIXTURE, 'meta.json'), 'utf8')) as PopulationMeta;

describe('size band wording (contract 2.0: no A/B/C grade)', () => {
  it('names the four bands in the release ruler’s order, with its bounds', () => {
    expect([...SIZE_BAND_ORDER]).toEqual(['lt_500', '500_2k', '2k_10k', 'gt_10k']);
    expect(Object.keys(SIZE_BAND_COPY).sort()).toEqual([...SIZE_BAND_ORDER].sort());
    expect(SIZE_BAND_COPY.lt_500.label.pt).toBe('Menos de 500 residentes');
    expect(SIZE_BAND_COPY['500_2k'].label.pt).toBe('500 a 1\u00a0999 residentes');
    expect(SIZE_BAND_COPY['2k_10k'].label.en).toBe('2,000 to 10,000 residents');
    expect(SIZE_BAND_COPY.gt_10k.short.pt).toBe('>\u00a010\u00a0000');
    expect(isSizeBand('2k_10k')).toBe(true);
    expect(isSizeBand('A')).toBe(false);
  });

  it('shows the release’s own note for a band, verbatim, in the reader’s language', () => {
    for (const band of SIZE_BAND_ORDER) {
      expect(bandNote(meta.size_bands, band, 'pt')).toBe(meta.size_bands[band].note_pt);
      expect(bandNote(meta.size_bands, band, 'en')).toBe(meta.size_bands[band].note_en);
    }
    // The producer's notes quote the 12 fitted person tables; the site retypes none of them.
    expect(meta.size_bands.lt_500.note_pt).toMatch(/^Menos de 500 residentes/);
    expect(meta.size_bands.gt_10k.note_en).toContain('12 person tables');
    expect(bandNote(null, 'lt_500', 'pt')).toBeNull();
    expect(bandNotesFor(meta.size_bands, 'en')).toEqual(Object.fromEntries(SIZE_BAND_ORDER.map(band => [band, meta.size_bands[band].note_en])));
  });

  it('prints a parish’s error at three decimals beside its band’s median, and nothing for an unscored parish', () => {
    const median = meta.size_bands['2k_10k'].person_srmse_median!.median;
    expect(parishError(0.015385571822865877, '2k_10k', meta.size_bands, 'pt')).toEqual({ value: '0,015', typical: formatFit(median, 'pt') });
    expect(parishError(0.015385571822865877, '2k_10k', meta.size_bands, 'en')!.value).toBe('0.015');
    // An exact fit is an error of 0, printed as such.
    expect(parishError(0, 'lt_500', meta.size_bands, 'pt')!.value).toBe('0,000');
    expect(parishError(null, 'lt_500', meta.size_bands, 'pt')).toBeNull();
    // Without the release's measurements, the error alone.
    expect(parishError(0.05, 'lt_500', null, 'pt')).toEqual({ value: '0,050', typical: null });
  });

  it('keeps the grade out of the reason copy (1.0-only codes stay, worded without a grade)', () => {
    for (const text of Object.values(REASON_COPY)) {
      expect(`${text.pt} ${text.en}`).not.toMatch(/qualidade A|quality A|n[íi]vel [ABC]\b|tier [ABC]\b/i);
    }
  });

  it('says each age band adds up to 100% in “who lives alone” (POP2-ACC-08)', () => {
    expect(RECIPE_COPY.who_lives_alone.population.pt).toContain('cada faixa etária soma 100% por si');
    expect(RECIPE_COPY.who_lives_alone.population.en).toContain('each age band adds up to 100% on its own');
  });
});

describe('parish citation (PRO2-10)', () => {
  const base = { name: 'Moreira de Cónegos', code: '030831', url: 'https://estimador.pt/pt/populacao/freguesia/030831/' };
  it('adds the day it was read', () => {
    expect(parishCitation({ ...base, accessed: '2026-10-06' })).toBe(`${releaseCitation()} Moreira de Cónegos (030831): ${base.url} (consultado a 2026-10-06)`);
    expect(parishCitation({ ...base, accessed: '2026-10-06', locale: 'en' })).toMatch(/\(accessed 2026-10-06\)$/);
  });
  it('keeps the old form without a valid date', () => {
    expect(parishCitation(base)).toBe(`${releaseCitation()} Moreira de Cónegos (030831): ${base.url}`);
    expect(parishCitation({ ...base, accessed: 'ontem' })).toBe(`${releaseCitation()} Moreira de Cónegos (030831): ${base.url}`);
  });
});

describe('source lines (round 4: POP3-ACC-01, POP3-ACC-V02)', () => {
  it('carries the household-type caveat, without a figure of the site’s own', () => {
    for (const locale of ['pt', 'en'] as const) {
      const caveat = RECIPE_CAVEAT.household_type![locale];
      expect(sourceLine('household_type', locale)).toContain(caveat);
      // The parish card sets it apart as a note: the footer's line goes without it.
      expect(sourceLine('household_type', locale, { withCaveat: false })).not.toContain(caveat);
      expect(caveat).not.toMatch(/\d/);
    }
    expect(RECIPE_CAVEAT.household_type!.pt).toBe('Estes valores podem diferir ligeiramente dos que se obtêm a partir dos microdados para download. Vamos corrigi-los na próxima versão.');
    expect(RECIPE_CAVEAT.household_type!.en).toBe('These figures can differ slightly from what you get from the downloadable microdata. We will correct them in the next release.');
    // Plain words for the reader: no production jargon, no third-party "producer".
    for (const locale of ['pt', 'en'] as const) expect(RECIPE_CAVEAT.household_type![locale]).not.toMatch(/empacot|packaging|produtor|producer/i);
    expect(Object.keys(RECIPE_CAVEAT)).toEqual(['household_type']);
  });

  it('says education and employment include collective-quarters residents filled in after the fit', () => {
    for (const recipe of ['education', 'employment'] as const) {
      expect(sourceLine(recipe, 'pt')).toContain('alojamentos coletivos');
      expect(sourceLine(recipe, 'en')).toContain('collective quarters');
    }
    for (const recipe of ['age', 'household_size', 'elders_alone'] as const) {
      expect(sourceLine(recipe, 'pt')).not.toContain('alojamentos coletivos');
    }
  });
});
