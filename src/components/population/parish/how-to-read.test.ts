import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HONESTY, SIZE_BAND_COPY } from '@/lib/population/labels';
import type { CompactResponse, ParishRecord, PopulationMeta } from '@/types/population';
import { howToReadItems } from './how-to-read';

// Contract 2.0 fixtures (src/test-fixtures/population-v2/README.md): the on-disk
// release stays v1.0.3 until the v1.1 sync, and this code no longer reads it.
const DIR = path.join(process.cwd(), 'src/test-fixtures/population-v2/web');
const json = <T,>(file: string): T => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')) as T;
const meta = json<PopulationMeta>('meta.json');
const parish = (code: string) => json<ParishRecord>(`parish/${code}.json`);

function items(record: ParishRecord, locale: 'pt' | 'en' = 'pt') {
  const place = { sizeBand: record.size_band, municipalityName: record.place!.municipality_name, error: record.person_srmse_median };
  const municipalityFigures = record.status === 'fallback';
  return howToReadItems({ place, record, meta, locale, fallbackName: record.fallback?.name ?? null, municipalityFigures });
}

describe('how to read a parish page', () => {
  it('opens with the size band and the release’s note, then what the typical error measures, and never names a grade (030857, day 0 of the game)', () => {
    for (const locale of ['pt', 'en'] as const) {
      const record = parish('030857');
      expect(record.size_band).toBe('500_2k');
      const list = items(record, locale);
      const text = JSON.stringify(list);
      expect(list[0].term).toBe(SIZE_BAND_COPY['500_2k'].label[locale]);
      expect(list[0].body).toBe(meta.size_bands['500_2k'][locale === 'pt' ? 'note_pt' : 'note_en']);
      expect(list[1].term).toBe(locale === 'pt' ? 'O erro típico' : 'The typical error');
      expect(list[1].body).toContain(locale === 'pt' ? '12 tabelas de pessoas' : '12 INE person tables');
      expect(text).not.toMatch(/n[íi]vel|tier|\bA, B\b/i);
      expect(text).not.toMatch(/concelho|municipality|Suprimido|Suppressed/i);
      expect(text).toContain(locale === 'pt' ? '«0,0%»' : '“0.0%”');
    }
  });

  it('says an unscored parish has no published error, rather than inventing one', () => {
    const record = { ...parish('010103'), person_srmse_median: null };
    expect(items(record)[1].body).toBe('Esta freguesia não foi avaliada nesta versão: não tem erro publicado.');
    expect(items(record, 'en')[1].body).toBe('This parish was not scored in this release: it has no published error.');
  });

  it('prints «0,0%» once, as the term', () => {
    for (const locale of ['pt', 'en'] as const) {
      const list = items(parish('030857'), locale);
      const zero = list.find(item => item.term === (locale === 'pt' ? '«0,0%»' : '“0.0%”'))!;
      expect(zero.body).not.toContain(zero.term);
      expect(zero.body).toBe(HONESTY.zeroMeaning[locale]);
    }
  });

  it('says one run cannot rank parishes, the typical error included', () => {
    const text = JSON.stringify(items(parish('0302FA')));
    expect(text).toMatch(/não compara categorias nem freguesias, e o erro típico não serve para as ordenar/);
  });

  it('holds for every size band', () => {
    for (const code of ['480107', '0302FA', '010103', '142106']) {
      const record = parish(code);
      const text = JSON.stringify(items(record));
      expect(text, code).toContain(SIZE_BAND_COPY[record.size_band].label.pt);
      expect(text, code).not.toMatch(/Valores do concelho|Suprimido/);
    }
  });

  it('explains suppressed cells only when a minimum applies, and município figures only when a record has them (synthetic)', () => {
    const record = parish('030857');
    const suppressed: CompactResponse = { ...record.responses.elders_alone, cells: [[['no'], 0.9, '90.0%'], [['yes'], null, 'Suprimido', 'cell_below_minimum']] };
    const withSuppressed = { ...record, responses: { ...record.responses, elders_alone: suppressed } };
    // Contract 2.0 at launch: minimum_cell 0, so no "fewer than 0" sentence.
    expect(meta.minimum_cell).toBe(0);
    expect(JSON.stringify(items(withSuppressed))).not.toContain('«Suprimido»');
    const withMinimum = howToReadItems({
      place: { sizeBand: record.size_band, municipalityName: 'Guimarães', error: record.person_srmse_median },
      record: withSuppressed, meta: { ...meta, minimum_cell: 10 }, locale: 'pt', fallbackName: null, municipalityFigures: false,
    });
    expect(JSON.stringify(withMinimum)).toContain('Menos de 10 pessoas geradas');
    const fallback: ParishRecord = { ...record, status: 'fallback', fallback: { code: '030800', name: 'Guimarães' } };
    expect(JSON.stringify(items(fallback))).toContain('concelho de Guimarães');
  });
});
