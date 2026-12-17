import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { POPULATION_DATA_DIR } from '@/lib/config/population';
import type { PopulationMeta, PopulationPlaces } from '@/types/population';
import { formatCount, regionBySlug, regionEntries, regionListing, regionTables } from './places';
import { RELEASE_2_ON_DISK } from '@/test-fixtures/population-v2/on-disk';

const DIR = path.join(process.cwd(), 'public/data', POPULATION_DATA_DIR);
const places = JSON.parse(readFileSync(path.join(DIR, 'places.json'), 'utf8')) as PopulationPlaces;
const meta = JSON.parse(readFileSync(path.join(DIR, 'meta.json'), 'utf8')) as PopulationMeta;

describe('population hub places', () => {
  it('lists 20 regions with unique slugs: districts, then autonomous regions, alphabetical', () => {
    for (const locale of ['pt', 'en'] as const) {
      const regions = regionEntries(places, locale);
      expect(regions).toHaveLength(20);
      expect(new Set(regions.map(r => r.slug)).size).toBe(20);
      const districts = regions.slice(0, 18).map(r => r.name);
      expect([...districts].sort((a, b) => a.localeCompare(b, 'pt'))).toEqual(districts);
      expect(regions.slice(18).map(r => r.id)).toEqual(['azores', 'madeira']);
    }
    const pt = regionEntries(places, 'pt');
    expect(pt.map(r => r.slug)).toEqual(expect.arrayContaining(['acores', 'evora', 'braganca', 'viana-do-castelo']));
    expect(pt.map(r => r.title)).toEqual(expect.arrayContaining(['Distrito da Guarda', 'Distrito do Porto', 'Distrito de Évora']));
  });

  it('resolves every slug back to its region', () => {
    for (const region of regionEntries(places, 'pt')) {
      expect(regionBySlug(places, region.slug)?.id).toBe(region.id);
    }
    expect(regionBySlug(places, 'atlantida')).toBeNull();
  });

  it('places every parish in exactly one region listing', () => {
    const codes = places.regions.flatMap(([id]) => regionListing(places, id).flatMap(m => m.parishes.map(p => p.code)));
    expect(codes).toHaveLength(places.parishes.length);
    expect(new Set(codes).size).toBe(places.parishes.length);
    const braganca = regionListing(places, '04');
    expect(braganca.flatMap(m => m.parishes)).toHaveLength(226);
    const names = braganca.map(m => m.name);
    expect([...names].sort((a, b) => a.localeCompare(b, 'pt'))).toEqual(names);
  });

  it('cuts a region listing to the table’s compact rows, in the same order and with INE’s counts untouched', () => {
    const listing = regionListing(places, '04');
    const tables = regionTables(listing);
    expect(tables.map(t => t.code)).toEqual(listing.map(m => m.code));
    const rows = tables.flatMap(t => t.rows);
    expect(rows).toHaveLength(226);
    const first = listing[0].parishes[0];
    expect(tables[0].rows[0]).toEqual([first.code, first.name, first.censusPopulation, first.sizeBand, 0]);
    // Five fields a row, no coordinates or households.
    expect(rows.every(row => row.length === 5)).toBe(true);
  });

  // Contract 2.0 only (the v1.1 sync).
  it.runIf(RELEASE_2_ON_DISK)('gives every parish its own figures and a size band, matching the release counts the hub shows', () => {
    expect(places.parishes).toHaveLength(meta.counts.parishes);
    expect(places.parishes.every(row => row[4] === 'p')).toBe(true);
    const bands: Record<string, number> = { lt_500: 0, '500_2k': 0, '2k_10k': 0, gt_10k: 0 };
    for (const row of places.parishes) bands[row[3]] += 1;
    expect(bands).toEqual(meta.counts.size_bands);
    // INE's residents set the band, so the counts are the census's (doc 221 §3.3: 882 / 1,215 / 755 / 240).
    expect(meta.counts.size_bands).toEqual({ lt_500: 882, '500_2k': 1215, '2k_10k': 755, gt_10k: 240 });
  });

  it('groups whole numbers in each locale', () => {
    expect(formatCount(3092, 'pt')).toBe('3\u00A0092');
    expect(formatCount(10340441, 'pt')).toBe('10\u00A0340\u00A0441');
    expect(formatCount(3092, 'en')).toBe('3,092');
    expect(formatCount(987, 'pt')).toBe('987');
  });
});
