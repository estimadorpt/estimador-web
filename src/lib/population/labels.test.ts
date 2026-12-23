import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PopulationMeta } from '@/types/population';
import { parishCitation, releaseCitation } from './cite';
import { bandNote, bandNotesFor, errorPoints, formatErrorPercent, formatErrorPoints, formatFit, isSizeBand, parishError, RECIPE_CAVEAT, RECIPE_COPY, REASON_COPY, SIZE_BAND_COPY, SIZE_BAND_ORDER, sourceLine } from './labels';

// Contract 2.0 fixtures (src/test-fixtures/population-v2/README.md): the release on
// disk stays v1.0.3 until the v1.1 sync, and this code no longer reads its grades.
const FIXTURE = path.join(process.cwd(), 'src/test-fixtures/population-v2/web');
const meta = JSON.parse(fs.readFileSync(path.join(FIXTURE, 'meta.json'), 'utf8')) as PopulationMeta;

describe('size band wording (contract 2.0: no A/B/C grade)', () => {
  it('names the four bands in the release ruler’s order, with its bounds', () => {
    expect([...SIZE_BAND_ORDER]).toEqual(['lt_500', '500_2k', '2k_10k', 'gt_10k']);
    expect(Object.keys(SIZE_BAND_COPY).sort()).toEqual([...SIZE_BAND_ORDER].sort());
    expect(SIZE_BAND_COPY.lt_500.label.pt).toBe('Menos de 500 habitantes');
    expect(SIZE_BAND_COPY['500_2k'].label.pt).toBe('500 a 1\u00a0999 habitantes');
    expect(SIZE_BAND_COPY['2k_10k'].label.en).toBe('2,000 to 10,000 residents');
    expect(SIZE_BAND_COPY.gt_10k.short.pt).toBe('>\u00a010\u00a0000');
    expect(isSizeBand('2k_10k')).toBe(true);
    expect(isSizeBand('A')).toBe(false);
  });

  it('gives each band a note with its own median error, in the reader’s language, and no figure without one', () => {
    for (const band of SIZE_BAND_ORDER) {
      const { median } = meta.size_bands[band].person_srmse_median!;
      expect(bandNote(meta.size_bands, band, 'pt'), band).toContain(`um erro típico de ${formatErrorPercent(median, 'pt')} `);
      expect(bandNote(meta.size_bands, band, 'en'), band).toContain(`a typical error of ${formatErrorPercent(median, 'en')} `);
      const unmeasured = { ...meta.size_bands, [band]: { ...meta.size_bands[band], person_srmse_median: null } } as unknown as PopulationMeta['size_bands'];
      for (const locale of ['pt', 'en'] as const) expect(bandNote(unmeasured, band, locale), band).not.toMatch(/\d/);
    }
    expect(bandNote(null, 'lt_500', 'pt')).toBeNull();
    expect(bandNotesFor(meta.size_bands, 'en')).toEqual(Object.fromEntries(SIZE_BAND_ORDER.map(band => [band, bandNote(meta.size_bands, band, 'en')])));
  });

  it('writes an error as a share of an average cell, by the producer’s rule (DECISIONS §28)', () => {
    // estimador-microsynthesis commands/package.py `_percent`: whole from 9.95%, one decimal below, ties to even.
    expect(formatErrorPercent(0.104, 'pt')).toBe('10%');
    expect(formatErrorPercent(0.0167, 'pt')).toBe('1,7%');
    expect(formatErrorPercent(0.0167, 'en')).toBe('1.7%');
    expect(formatErrorPercent(0.0995, 'pt')).toBe('10%');
    expect(formatErrorPercent(0.0994, 'pt')).toBe('9,9%');
    expect(formatErrorPercent(0, 'pt')).toBe('0,0%');
    expect(formatErrorPercent(0.0125, 'en')).toBe('1.2%'); // 1.25 exactly: Python rounds the tie to even
    expect(formatErrorPoints(0.0364, 'pt')).toBe('3,6 pontos percentuais');
    expect(formatErrorPoints(0.0009, 'en')).toBe('0.1 percentage points');
    expect(errorPoints(0.01, 'pt')).toEqual({ digits: '1,0', unit: 'pontos percentuais' });
    expect(errorPoints(0.104, 'en')).toEqual({ digits: '10', unit: 'percentage points' });
  });

  it('formats a band median the way the release’s notes quote it (the rehearsal fixture’s notes)', () => {
    // The fixture's notes are the producer's July wording, measured on the same medians;
    // regenerating the fixture from the rewritten notes may drop this cross-check.
    for (const band of SIZE_BAND_ORDER) {
      const median = meta.size_bands[band].person_srmse_median!.median;
      expect(meta.size_bands[band].note_pt, band).toContain(`${formatErrorPercent(median, 'pt')} de uma célula média`);
      expect(meta.size_bands[band].note_en, band).toContain(`${formatErrorPercent(median, 'en')} of an average cell`);
    }
  });

  it('prints a parish’s error beside its band’s median, both as percentages, and nothing for an unscored parish', () => {
    const median = meta.size_bands['2k_10k'].person_srmse_median!.median;
    expect(parishError(0.015385571822865877, '2k_10k', meta.size_bands, 'pt')).toEqual({ value: '1,5%', typical: formatErrorPercent(median, 'pt') });
    expect(parishError(0.015385571822865877, '2k_10k', meta.size_bands, 'en')!.value).toBe('1.5%');
    // An exact fit is an error of 0, printed as such.
    expect(parishError(0, 'lt_500', meta.size_bands, 'pt')!.value).toBe('0,0%');
    expect(parishError(null, 'lt_500', meta.size_bands, 'pt')).toBeNull();
    // Without the release's measurements, the error alone.
    expect(parishError(0.05, 'lt_500', null, 'pt')).toEqual({ value: '5,0%', typical: null });
    // The raw column value, three decimals, stays available for the data page.
    expect(formatFit(0.05, 'pt')).toBe('0,050');
  });

  it('keeps the grade out of the reason copy (1.0-only codes stay, worded without a grade)', () => {
    for (const text of Object.values(REASON_COPY)) {
      expect(`${text.pt} ${text.en}`).not.toMatch(/qualidade A|quality A|n[íi]vel [ABC]\b|tier [ABC]\b/i);
    }
  });

  it('says each age band adds up to 100% in “who lives alone” (POP2-ACC-08)', () => {
    expect(RECIPE_COPY.who_lives_alone.population.pt).toContain('Cada faixa etária soma 100%');
    expect(RECIPE_COPY.who_lives_alone.population.en).toContain('Each age band adds up to 100%');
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
  it('carries no caveat once the answers match the microdata (v1.2.0)', () => {
    expect(Object.keys(RECIPE_CAVEAT)).toEqual([]);
    for (const locale of ['pt', 'en'] as const) {
      expect(sourceLine('household_type', locale)).toBe(sourceLine('household_type', locale, { withCaveat: false }));
    }
  });

  it('no longer says collective-quarters residents were filled in after the fit (v1.2 generates them)', () => {
    for (const recipe of ['education', 'employment', 'age', 'household_size', 'elders_alone'] as const) {
      expect(sourceLine(recipe, 'pt')).not.toContain('depois do ajuste');
      expect(sourceLine(recipe, 'en')).not.toContain('after the fit');
    }
  });
});

describe('collectiveNote (census facts on residents of collective quarters)', () => {
  it('shows on the birthplace and residence-in-2019 cards from 3% of the parish, with the count', async () => {
    const { collectiveNote } = await import('./labels');
    expect(collectiveNote('birthplace', 495, 1518, 'pt')).toContain('Inclui 495 pessoas em lares');
    expect(collectiveNote('residence_2019', 640, 2334, 'en')).toContain('Includes 640 residents of care homes');
    expect(collectiveNote('birthplace', 3, 100, 'pt')).not.toBeNull();
    expect(collectiveNote('birthplace', 29, 1000, 'pt')).toBeNull();
    expect(collectiveNote('residence_2019', 0, 1000, 'en')).toBeNull();
    expect(collectiveNote('age', 495, 1518, 'pt')).toBeNull();
    expect(collectiveNote('school_attendance', 495, 1518, 'pt')).toBeNull();
  });
});
