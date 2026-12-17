import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { POPULATION_DATA_DIR, POPULATION_RELEASE } from '@/lib/config/population';
import { jsonLd, populationDatasetJsonLd } from '@/lib/structured-data';
import type { PopulationReleaseInfo } from '@/types/population';
import { columnDescription, DESCRIPTION_OVERRIDES, INTERNAL_REFERENCE, SITE_LABEL_MAPS, SITE_NOTES } from './dictionary';

const release = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/data', POPULATION_DATA_DIR, 'release.json'), 'utf8')) as PopulationReleaseInfo;

describe('the column dictionary on /dados (X-02)', () => {
  it('shows no internal references (doc numbers, scripts, rulings, CLAUDE.md)', () => {
    for (const table of ['persons', 'households'] as const) {
      for (const [name, column] of Object.entries(release.column_dictionary[table])) {
        const { text } = columnDescription(table, name, column);
        expect(text, `${table}.${name}`).not.toMatch(INTERNAL_REFERENCE);
      }
    }
  });

  it('only overrides columns the release has', () => {
    for (const key of Object.keys(DESCRIPTION_OVERRIDES)) {
      const [table, name] = key.split('.') as ['persons' | 'households', string];
      expect(release.column_dictionary[table][name], key).toBeDefined();
    }
  });
});

describe('the dictionary agrees with the page and the model card (PRO2-04, POP2-ACC-V02, PRO2-03)', () => {
  it('revises the parish code and município name rows, in both tables', () => {
    for (const table of ['persons', 'households'] as const) {
      expect(columnDescription(table, 'freguesia', release.column_dictionary[table].freguesia).text).toContain('6-character');
      expect(columnDescription(table, 'municipio_name', release.column_dictionary[table].municipio_name).text).toContain('INE’s 2021 Census');
    }
  });

  it('never says industry or occupation are per-parish targets', () => {
    for (const name of ['industry_section', 'occupation_major']) {
      const { text, edited } = columnDescription('persons', name, release.column_dictionary.persons[name]);
      expect(edited).toBe(true);
      expect(text).not.toMatch(/per-parish INE target/);
      expect(text).toContain('Fitted per parish'); // v1.2 fits the work tables (contract §2b)
    }
  });

  it('labels exactly the code columns the release’s label_maps leaves out', () => {
    for (const key of Object.keys(SITE_LABEL_MAPS)) {
      const [table, name] = key.split('.') as ['persons' | 'households', string];
      const column = release.column_dictionary[table][name];
      expect(column, key).toBeDefined();
      expect(column.label_map ?? null, key).toBeNull();
    }
    // From v1.2.0 the release labels the three the site used to.
    expect(release.column_dictionary.persons.activity_sector_code.label_map).toBe('activity_sector_code');
    expect(release.column_dictionary.persons.education_level_coarse5.label_map).toBe('education_level_coarse5');
    expect(release.column_dictionary.households.nuts2.label_map).toBe('nuts2');
  });
});

describe('collective quarters and the household-type answer (round 3: PRO3-10, METH3-20, POP3-ACC-01, POP3-ACC-05)', () => {
  const persons = (name: string) => columnDescription('persons', name, release.column_dictionary.persons[name]).text;

  it('says residents of collective quarters are generated with everyone else (v1.2, DECISIONS §65)', () => {
    const institutional = persons('is_institutional');
    expect(institutional).toContain('generated with the rest of the population');
    expect(institutional).not.toMatch(/appended after the fit|imputed/);
    expect(persons('nucleus_id')).not.toMatch(/Null for every resident/);
  });

  it('prints no tenure share of its own (the producer’s 0.16% does not reproduce)', () => {
    const tenure = columnDescription('households', 'hh_tenure_code', release.column_dictionary.households.hh_tenure_code).text;
    expect(tenure).not.toMatch(/\d+\.\d+%/);
  });

  it('keeps site notes only for columns the release has, with no figure of the site’s own', () => {
    for (const [key, note] of Object.entries(SITE_NOTES)) {
      const [table, name] = key.split('.') as ['persons' | 'households', string];
      expect(release.column_dictionary[table][name], key).toBeDefined();
      expect(note.pt, key).not.toMatch(/\d/);
    }
    // v1.2.0's household-type answers match hh_type_top: the v1.0.3 note is gone.
    expect(SITE_NOTES['households.hh_type_top']).toBeUndefined();
  });
});

describe('Dataset JSON-LD for /populacao/dados', () => {
  it('names the release, its licence, its files and its citation', () => {
    const data = populationDatasetJsonLd('pt', release);
    expect(data['@type']).toBe('Dataset');
    expect(data.version).toBe(POPULATION_RELEASE);
    // The synthetic population is CC BY-NC 4.0 (relabelled 2026-10-06); INE's source data stay CC BY 4.0.
    expect(release.license).toBe('CC BY-NC 4.0');
    expect(data.license).toBe('https://creativecommons.org/licenses/by-nc/4.0/');
    expect(data.citation).toBe(release.attribution.cite_as);
    expect((data.distribution as unknown[]).length).toBeGreaterThanOrEqual(4);
    expect(data.creditText).toBe(release.attribution.pt);
    // The release's own counts, grouped like the rest of the site.
    expect(data.description).toContain('3\u00a0092 freguesias dos Censos 2021');
    expect(populationDatasetJsonLd('en', release).description).toContain('3,092 parishes of the 2021 Census');
    expect(jsonLd({ a: '</script>' })).not.toContain('</script>');
  });
});
