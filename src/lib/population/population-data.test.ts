import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { POPULATION_DATA_DIR, POPULATION_DOWNLOADS, POPULATION_GAME_EPOCH, POPULATION_RELEASE } from '@/lib/config/population';
import type {
  GameEntry,
  GameIndex,
  NationalRecord,
  ParishRecord,
  PopulationMeta,
  PopulationPlaces,
  PortraitRecipe,
} from '@/types/population';
import { canonicalQuery, formatDisplay, isWhole, readCells, rebuildResponse } from './compact';
import { assertPublishable, parsePublicResponse } from './contract';
import { onDiskContract, RELEASE_2_ON_DISK } from '@/test-fixtures/population-v2/on-disk';
import { RECIPE_COPY, VALUES } from './labels';
import { fold, indexPlaces, nearestParish, regionSlug, searchNames, searchParishes, searchPlaces } from './places';

const DIR = path.join(process.cwd(), 'public/data', POPULATION_DATA_DIR);
const json = <T,>(file: string): T => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')) as T;

const meta = json<PopulationMeta>('meta.json');
const places = json<PopulationPlaces>('places.json');
const parishFiles = fs.readdirSync(path.join(DIR, 'parish')).filter(name => name.endsWith('.json'));
const context = { releaseVersion: meta.release_version, dataVintage: meta.data_vintage, dataStatus: meta.data_status };

const hashQuery = (query: Parameters<typeof canonicalQuery>[0]) =>
  `q1_${createHash('sha256').update(canonicalQuery(query), 'utf8').digest('hex').slice(0, 20)}`;

/**
 * The one red signal while the v1.1 release is not synced: public/data still holds
 * v1.0.3 (contract 1.0, graded A/B/C), which this site refuses, as validate-data and
 * the build do. The file-by-file checks below run once the 2.0 release is there.
 */
describe('the release under public/data', () => {
  it('holds the release this site reads (contract 2.0, data release v1.1)', () => {
    const contract = onDiskContract();
    expect(
      contract,
      `public/data/population/v${POPULATION_RELEASE} is contract ${contract}; this site reads contract 2.0 (the v1.1 release): `
      + 'sync the v1.1 handoff (./scripts/sync-data.sh population) and set POPULATION_RELEASE to it',
    ).toBe('2.0');
  });

  it('is refused by the build while it is contract 1.0, and accepted once it is 2.0', () => {
    if (meta.contract_version === '2.0') expect(() => assertPublishable(meta)).not.toThrow();
    else expect(() => assertPublishable(meta)).toThrow(/this site reads contract 2\.0/);
  });
});

describe.runIf(RELEASE_2_ON_DISK)('population release files', () => {
  it('is release data under contract 2.0', () => {
    expect(meta.data_status).toBe('release');
    expect(meta.contract_version).toBe('2.0');
    expect(meta.counts.parishes).toBe(3092);
    expect(parishFiles).toHaveLength(3092);
    expect(places.parishes).toHaveLength(3092);
  });

  it('rebuilds every parish response as a valid contract-2.0 response whose query hashes to its id', () => {
    let checked = 0;
    const decisions: Record<string, number> = {};
    let zeros = 0;
    for (const file of parishFiles) {
      const record = json<ParishRecord>(`parish/${file}`);
      expect(Object.keys(record.responses)).toEqual(meta.recipe_order);
      for (const [name, compact] of Object.entries(record.responses)) {
        const response = rebuildResponse(compact, meta.recipes[name as PortraitRecipe], {
          level: 'freguesia',
          code: record.code,
          name: record.caop_name,
        }, meta, record);
        parsePublicResponse(response, context);
        // The band and the error are the parish's, stated by every one of its answers.
        expect(response.quality.size_band).toBe(record.size_band);
        expect(response.quality.person_srmse_median).toBe(record.person_srmse_median);
        expect(hashQuery(response.query)).toBe(compact.id);
        if (compact.decision === 'fallback') expect(compact.resolved).toBe(record.fallback?.code);
        decisions[compact.decision] = (decisions[compact.decision] ?? 0) + 1;
        // From v1.0.1 every category of a question is present; nobody in it reads 0,0%, not a dash.
        const cells = readCells(compact, meta.recipes[name as PortraitRecipe], 'pt');
        expect(cells.filter(cell => cell.state !== 'published'), `${record.code} ${name}`).toEqual([]);
        zeros += compact.cells.filter(cell => cell[1] === 0).length;
        checked += 1;
      }
    }
    const national = json<NationalRecord>('national.json');
    const nationalResponse = rebuildResponse(national.response, meta.recipes.national_age, { level: 'national', code: 'PT', name: national.name }, meta, null);
    parsePublicResponse(nationalResponse, context);
    expect(nationalResponse.quality).toMatchObject({ size_band: null, person_srmse_median: null });
    expect(hashQuery(nationalResponse.query)).toBe(national.response.id);
    decisions[national.response.decision] = (decisions[national.response.decision] ?? 0) + 1;
    expect(checked + 1).toBe(meta.counts.responses);
    expect(decisions).toEqual(meta.counts.decisions);
    // Every answer is the parish's own, nothing suppressed (minimum_cell 0), zeros shown.
    // v1.2.0: 3,092 parishes × every question of recipe_order + the national age table
    // (core: 20 questions, 61,841; with the census facts: 25, 77,301; v1.0.3: 24,737).
    expect(meta.counts.decisions).toEqual({ publish: parishFiles.length * meta.recipe_order.length + 1 });
    expect(meta.counts.suppressed_cells).toBe(0);
    expect(meta.minimum_cell).toBe(0);
    expect(zeros).toBeGreaterThan(0);
  });

  it('has words for every category value in the release', () => {
    for (const [dimension, values] of Object.entries(meta.coordinates)) {
      const known = new Set((VALUES[dimension] ?? []).map(entry => entry.value));
      expect(values.filter(value => !known.has(value)), dimension).toEqual([]);
    }
    // Every question the release answers has the site's words; the site may know more (the v1.2
    // questions, which render only when a release carries them: docs/population/v1.2-parish-questions.md).
    expect(meta.recipe_order.filter(name => !(name in RECIPE_COPY))).toEqual([]);
    // ...and every release answers the eight core questions.
    const core: PortraitRecipe[] = ['elders_alone', 'who_lives_alone', 'multigenerational', 'age', 'employment', 'education', 'household_size', 'household_type'];
    expect(core.filter(name => !meta.recipe_order.includes(name))).toEqual([]);
  });

  it('asks the household questions of private households, and says so (v1.0.2 onwards)', () => {
    const PRIVATE = ['elders_alone', 'who_lives_alone', 'multigenerational', 'household_size', 'household_type'] as const;
    for (const name of PRIVATE) {
      expect(meta.recipes[name].filters, name).toContainEqual({ field: 'is_institutional', operator: 'eq', values: ['0'] });
      expect(RECIPE_COPY[name].population.pt, name).toMatch(/agregados? privados?/i);
      expect(RECIPE_COPY[name].population.en, name).toMatch(/private households?/i);
      expect(RECIPE_COPY[name].population.pt, name).not.toMatch(/conta como|Inclui os alojamentos/);
    }
    // The institutional "<NA>" household type is gone from the release and from the labels.
    expect(meta.coordinates.hh_type_top).toEqual(['1', '2', '3', '4']);
    expect(VALUES.hh_type_top.map(entry => entry.value)).toEqual(['1', '2', '3', '4']);
    const record = json<ParishRecord>('parish/010103.json');
    expect(readCells(record.responses.elders_alone, meta.recipes.elders_alone, 'pt').map(cell => cell.display)).toEqual(['18,2%', '81,8%']);
    expect(readCells(record.responses.elders_alone, meta.recipes.elders_alone, 'en').map(cell => cell.display)).toEqual(['18.2%', '81.8%']);
  });

  it('links downloads whose sizes match the release’s own package list', () => {
    const release = json<{ version: string; files: Array<{ path: string; bytes: number }> }>('release.json');
    expect(release.version).toBe(POPULATION_RELEASE);
    expect(meta.release_version).toBe(POPULATION_RELEASE);
    const packaged = new Map(release.files.map(file => [file.path, file.bytes]));
    const inPackage: Record<string, string> = {
      persons: 'national/persons.parquet',
      households: 'national/households.parquet',
      quality: 'quality/quality.csv',
      metadata: 'metadata.json',
    };
    for (const [key, packagePath] of Object.entries(inPackage)) {
      const file = POPULATION_DOWNLOADS.files.find(entry => entry.key === key)!;
      expect(file.bytes, key).toBe(packaged.get(packagePath));
      expect(file.url).toContain(`/releases/download/v${POPULATION_RELEASE}/`);
    }
    expect(POPULATION_DOWNLOADS.modelCard).toContain(`/blob/v${POPULATION_RELEASE}/`);
    expect(POPULATION_DOWNLOADS.errata).toContain(`/blob/v${POPULATION_RELEASE}/`);
  });

  it('agrees with the place list on size band and publication level, and bands by INE’s residents', () => {
    const index = indexPlaces(places);
    // The release ruler's bounds (release_candidate._size_band): <500, <2,000, ≤10,000, more.
    const bandOf = (residents: number) => (residents < 500 ? 'lt_500' : residents < 2000 ? '500_2k' : residents <= 10000 ? '2k_10k' : 'gt_10k');
    const bands: Record<string, number> = {};
    for (const file of parishFiles) {
      const record = json<ParishRecord>(`parish/${file}`);
      const parish = index.byCode.get(record.code);
      expect(parish, record.code).toBeDefined();
      expect(parish!.sizeBand).toBe(record.size_band);
      expect(record.size_band, record.code).toBe(bandOf(record.place!.census_population));
      expect(parish!.level).toBe(record.status === 'publish' ? 'parish' : 'municipality');
      expect(record.fallback === null).toBe(record.status === 'publish');
      // Every parish answers with its own figures, small ones included.
      expect(record.status).toBe('publish');
      // A release scores every parish: no published parish without its error.
      expect(record.person_srmse_median, record.code).toBeGreaterThanOrEqual(0);
      bands[record.size_band] = (bands[record.size_band] ?? 0) + 1;
    }
    expect(bands).toEqual(meta.counts.size_bands);
  });

  it('carries the release’s note for every band, the same text quality.csv repeats (no grade anywhere)', () => {
    for (const band of ['lt_500', '500_2k', '2k_10k', 'gt_10k'] as const) {
      const entry = meta.size_bands[band];
      expect(entry.key).toBe(band);
      expect(entry.note_pt.length).toBeGreaterThan(40);
      expect(entry.note_en.length).toBeGreaterThan(40);
      expect(`${entry.note_pt} ${entry.note_en}`).not.toMatch(/n[íi]vel [ABC]\b|tier [ABC]\b/i);
      expect(entry.person_srmse_median?.median).toBeGreaterThanOrEqual(0);
      expect(entry.run_to_run_spread.median).toBeGreaterThanOrEqual(0);
    }
    expect(meta.one_run.pt).toBeTruthy();
    const release = json<{ quality_schema?: { version: number }; quality_summary?: unknown; quality_tier_policy?: unknown }>('release.json');
    expect(release.quality_schema?.version).toBe(2);
    expect(release.quality_summary).toBeUndefined();
    expect(release.quality_tier_policy).toBeUndefined();
  });

  it('offers every parish, of any size, to the daily game, in curated order', () => {
    const game = json<GameIndex>('game/index.json');
    const entries: GameEntry[] = [];
    for (let n = 0; n < game.chunks; n += 1) entries.push(...json<GameEntry[]>(`game/chunk-${String(n).padStart(3, '0')}.json`));
    expect(entries).toHaveLength(game.candidates);
    expect(entries.map(entry => entry.order)).toEqual(entries.map((_, i) => i));
    const index = indexPlaces(places);
    expect(game.candidates).toBe(places.parishes.length);
    expect(new Set(entries.map(entry => entry.code)).size).toBe(places.parishes.length);
    for (const entry of entries) {
      expect(entry.size_band).toBe(index.byCode.get(entry.code)?.sizeBand);
      expect(index.byCode.get(entry.code)?.level).toBe('parish');
    }
    expect(entries.filter(entry => entry.size_band === 'lt_500')).toHaveLength(meta.counts.size_bands.lt_500);
    expect([...game.eligible_size_bands].sort()).toEqual(['2k_10k', '500_2k', 'gt_10k', 'lt_500']);
    // Day 0 is the launch day, not the release date (see POPULATION_GAME_EPOCH).
    expect(game.epoch).toBe(POPULATION_GAME_EPOCH);
  });

  it('carries quality.csv’s worst table among the same 12 fitted tables in every parish header', () => {
    for (const file of parishFiles) {
      const place = json<ParishRecord>(`parish/${file}`).place!;
      expect(place.worst_constraint, file).toMatch(/^srmse_p_[a-z0-9_]+$/);
      // From v1.1 single-year age is scored apart, never the worst of the 12.
      expect(place.worst_constraint, file).not.toBe('srmse_p_age_single');
      expect(place.worst_constraint_srmse).toBeGreaterThanOrEqual(0);
    }
  });

  it('maps every permalink query id to a parish response', () => {
    const ids = new Set<string>();
    for (const bucket of '0123456789abcdef') {
      const file = path.join(DIR, 'q', `${bucket}.json`);
      if (!fs.existsSync(file)) continue;
      for (const [id, [code, recipe]] of Object.entries(json<Record<string, [string, string]>>(`q/${bucket}.json`))) {
        ids.add(id);
        if (code === 'PT') continue;
        expect(json<ParishRecord>(`parish/${code}.json`).responses[recipe as PortraitRecipe].id).toBe(id);
      }
    }
    expect(ids.size).toBe(meta.counts.responses);
  }, 30_000); // 77,301 ids with the census facts: past the 5 s default on a busy runner
});

describe('reading cells', () => {
  const recipeAge = meta.recipes.age;

  it('orders ages numerically and keeps suppressed and absent cells non-numeric', () => {
    const cells = readCells({
      id: 'q1_x', decision: 'publish', reasons: [],
      cells: [
        [['10 - 14 anos'], 0.1, '10.0%'],
        [['5 - 9 anos'], null, 'Suprimido', 'cell_below_minimum'],
        [['0 - 4 anos'], 0.05, '5.0%'],
      ],
    }, recipeAge, 'pt');
    expect(cells.slice(0, 3).map(cell => cell.values[0])).toEqual(['0 - 4 anos', '5 - 9 anos', '10 - 14 anos']);
    expect(cells[0].display).toBe('5,0%');
    expect(cells[1]).toMatchObject({ state: 'suppressed', share: null, display: 'Suprimido' });
    expect(cells[3]).toMatchObject({ state: 'absent', share: null, display: '—' });
  });

  it('never treats a response with a suppressed cell as a whole', () => {
    const base = { id: 'q1_x', decision: 'publish' as const, reasons: [] };
    expect(isWhole({ ...base, cells: [[['yes'], 0.2, '20.0%'], [['no'], 0.8, '80.0%']] })).toBe(true);
    expect(isWhole({ ...base, cells: [[['yes'], null, 'Suprimido', 'cell_below_minimum'], [['no'], 0.95, '95.0%']] })).toBe(false);
    expect(isWhole({ ...base, decision: 'refuse', cells: [] })).toBe(false);
  });

  it('formats the producer’s display value without re-rounding', () => {
    expect(formatDisplay('17.2%', 'pt')).toBe('17,2%');
    expect(formatDisplay('17.2%', 'en')).toBe('17.2%');
    // v1.0.2 onwards: the producer writes pt-PT decimals.
    expect(formatDisplay('17,2%', 'pt')).toBe('17,2%');
    expect(formatDisplay('17,2%', 'en')).toBe('17.2%');
    expect(formatDisplay('100,0%', 'en')).toBe('100.0%');
    expect(formatDisplay('Suprimido', 'en')).toBe('Suppressed');
  });
});

describe('parish search', () => {
  const index = indexPlaces(places);

  it('ignores accents and case, and finds members of a parish union', () => {
    const names = searchParishes(index, 'barro').map(hit => hit.parish.name);
    expect(names).toContain('União das freguesias de Barrô e Aguada de Baixo');
    expect(searchParishes(index, 'SANTA MARIA MAIOR').length).toBeGreaterThan(0);
  });

  it('finds the Barcelos parishes with letter codes', () => {
    expect(index.byCode.get('0302FA')?.municipalityName).toBe('Barcelos');
  });

  it('lists a município typed by name first, then all of its parishes (P-H4: porto, lisboa)', () => {
    for (const [query, name] of [['porto', 'Porto'], ['lisboa', 'Lisboa'], ['Braga', 'Braga']] as const) {
      const { hits } = searchPlaces(index, query);
      expect(hits[0].kind).toBe('municipality');
      if (hits[0].kind !== 'municipality') continue;
      expect(hits[0].municipality.name).toBe(name);
      const own = index.parishes.filter(p => p.municipalityName === name);
      expect(hits[0].municipality.parishCount).toBe(own.length);
      const listed = hits.slice(1, 1 + own.length);
      expect(listed.every(hit => hit.kind === 'parish' && hit.underMunicipality && hit.parish.municipalityName === name)).toBe(true);
      // Every one of them, not a first page of twelve.
      expect(listed).toHaveLength(own.length);
    }
    // Porto Covo and friends still come, after the city's parishes.
    const porto = searchParishes(index, 'porto').map(hit => hit.parish.name);
    expect(porto).toContain('Porto Covo');
    expect(porto.indexOf('Porto Covo')).toBeGreaterThan(porto.indexOf('Bonfim'));
    // "braga" lists Braga's parishes before anything in Bragança.
    const braga = searchParishes(index, 'braga');
    const firstBraganca = braga.findIndex(hit => hit.parish.municipalityName === 'Bragança');
    const lastBraga = braga.map(hit => hit.parish.municipalityName).lastIndexOf('Braga');
    expect(firstBraganca === -1 || firstBraganca > lastBraga).toBe(true);
  });

  it('ranks an exact union member above a name that only starts with the query (sé)', () => {
    const first = searchParishes(index, 'sé')[0].parish;
    expect(searchNames(first.name).slice(1)).toContain('se');
    const seara = searchParishes(index, 'sé').findIndex(hit => fold(hit.parish.name).startsWith('seara'));
    expect(seara === -1 || seara > 0).toBe(true);
  });

  it('finds a member named in parentheses or after "União das freguesias da/do" (sé: Funchal, Angra, Lamego, Portalegre)', () => {
    const se = searchParishes(index, 'sé').map(hit => hit.parish.name);
    for (const name of ['Funchal (Sé)', 'Angra (Sé)', 'Lamego (Almacave e Sé)', 'União das freguesias da Sé e São Lourenço', 'União das freguesias de Faro (Sé e São Pedro)']) {
      expect(se).toContain(name);
    }
    // Exact members (rank 1) come before names that only start with "se" (Seara…).
    const seara = se.findIndex(name => fold(name).startsWith('seara'));
    expect(seara === -1 || seara > se.indexOf('Funchal (Sé)')).toBe(true);
    expect(searchNames('Funchal (Sé)')).toEqual(['funchal se', 'funchal', 'se']);
    expect(searchNames('União das freguesias do Bombarral e Vale Covo')).toEqual(['uniao das freguesias do bombarral e vale covo', 'bombarral', 'vale covo']);
    expect(searchNames('União de freguesias de Agrela e Serafão').slice(1)).toEqual(['agrela', 'serafao']);
    expect(searchNames('Aguada de Cima')).toEqual(['aguada de cima']);
  });

  it('puts the parish named like a município first among its parishes (MISS-01: viseu, vinhais, guarda)', () => {
    for (const name of ['Viseu', 'Vinhais', 'Guarda', 'Mértola']) {
      const { hits } = searchPlaces(index, name);
      expect(hits[0].kind).toBe('municipality');
      const first = hits[1];
      expect(first.kind === 'parish' && first.parish.name).toBe(name);
      // The rest follow by how well they match ("Coutos de Viseu" before "Abraveses"), then alphabetically.
      const rest = hits.slice(2).flatMap(hit => (hit.kind === 'parish' && hit.underMunicipality ? [hit] : []));
      const sorted = [...rest].sort((a, b) => (a.rank === b.rank ? a.parish.name.localeCompare(b.parish.name, 'pt') : a.rank - b.rank));
      expect(rest.map(hit => hit.parish.name)).toEqual(sorted.map(hit => hit.parish.name));
    }
  });

  it('accepts a six-character code, digits or letters (030831, 0302fa)', () => {
    expect(searchParishes(index, '030831')[0].parish.code).toBe('030831');
    expect(searchParishes(index, '0302fa')[0].parish.code).toBe('0302FA');
  });

  it('matches every word, leaving out de/da/do/e (moreira conegos)', () => {
    const names = searchParishes(index, 'moreira conegos').map(hit => hit.parish.name);
    expect(names.some(name => fold(name).includes('moreira de conegos'))).toBe(true);
    // Across the parish and its município too.
    const across = searchParishes(index, 'aguada agueda').map(hit => hit.parish.name);
    expect(across.some(name => /Aguada/.test(name))).toBe(true);
  });

  it('ranks a parish whose words are all in the query above prefix matches (PUB3-01: "<concelho> Sé")', () => {
    const first = (query: string) => searchParishes(index, query)[0]?.parish;
    for (const query of ['Bragança Sé', 'Sé Bragança', 'Se Braganca', 'Bragança (Sé']) {
      expect(first(query)?.name, query).toBe('União das freguesias de Sé, Santa Maria e Meixedo');
    }
    expect(first('Porto Sé')?.name).toBe('União das freguesias de Cedofeita, Santo Ildefonso, Sé, Miragaia, São Nicolau e Vitória');
    expect(first('Braga Sé')?.name).toBe('União das freguesias de Braga (Maximinos, Sé e Cividade)');
    // Prefix-only matches still come, after the whole-word ones.
    const braganca = searchParishes(index, 'Bragança Sé').map(hit => hit.parish.name);
    expect(braganca.indexOf('Sendas')).toBeGreaterThan(0);
  });

  it('leads with the concelhos named like the query, then a parish of that name outside them (lagoa)', () => {
    const hits = searchPlaces(index, 'Lagoa').hits;
    expect(hits[0].kind).toBe('municipality');
    expect(hits.filter(hit => hit.kind === 'municipality').map(hit => hit.kind === 'municipality' && hit.municipality.name)).toEqual(['Lagoa', 'Lagoa']);
    expect(hits.some(hit => hit.kind === 'parish' && hit.parish.code === '040516' && !hit.underMunicipality)).toBe(true);
  });

  it('counts the matches outside a named concelho apart from its own parishes (PUB3-V02)', () => {
    const porto = searchPlaces(index, 'porto');
    const own = index.parishes.filter(p => p.municipalityName === 'Porto').length;
    expect(porto.total - porto.outside).toBe(own);
    expect(porto.outside).toBeGreaterThan(0);
    const shownOutside = porto.hits.filter(hit => hit.kind === 'parish' && !hit.underMunicipality).length;
    expect(shownOutside).toBeLessThan(porto.outside);
    // Without a named concelho every match is "outside".
    const se = searchPlaces(index, 'sé');
    expect(se.outside).toBe(se.total);
  });

  it('finds no parish for a location far from Portugal (25 km cap)', () => {
    expect(nearestParish(index, { lat: 48.8566, lon: 2.3522 })).toBeNull();
    expect(nearestParish(index, { lat: 38.7223, lon: -9.1393 })?.municipalityName).toBe('Lisboa');
  });
});

describe('region slugs', () => {
  it('are unique and URL-safe', () => {
    const slugs = places.regions.map(([, name]) => regionSlug(name));
    expect(new Set(slugs).size).toBe(20);
    expect(slugs).toContain('viana-do-castelo');
    expect(slugs).toContain('acores');
    expect(slugs.every(slug => /^[a-z-]+$/.test(slug))).toBe(true);
  });
});
