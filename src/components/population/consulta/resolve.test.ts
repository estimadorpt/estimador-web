import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { POPULATION_DATA_DIR, POPULATION_RELEASE } from '@/lib/config/population';
import { equivalentLabel, isQueryId, isQueryIdPrefix, lookupEntry, parseCanonicalPath, queryBucket, replacedLookupPath, targetFor } from './resolve';

const ID = 'q1_a003203a0ac9a3446835';
const R = POPULATION_RELEASE;

describe('parseCanonicalPath', () => {
  it('reads the producer canonical path, with or without a trailing slash or locale', () => {
    expect(parseCanonicalPath(`/populacao/v/${R}/q/${ID}`)).toEqual({ release: `${R}`, id: ID, locale: null });
    expect(parseCanonicalPath(`/populacao/v/${R}/q/${ID}/`)).toEqual({ release: `${R}`, id: ID, locale: null });
    expect(parseCanonicalPath(`/pt/populacao/v/${R}/q/${ID}`)).toEqual({ release: `${R}`, id: ID, locale: 'pt' });
    expect(parseCanonicalPath(`/en/populacao/v/${R}/q/${ID.toUpperCase().replace('Q1_', 'q1_')}`)).toEqual({ release: `${R}`, id: ID, locale: 'en' });
    expect(parseCanonicalPath(`/populacao/v/v${R}/q/${ID}`)).toEqual({ release: `${R}`, id: ID, locale: null });
  });

  it('returns null for anything else, including the shell itself', () => {
    expect(parseCanonicalPath('/pt/populacao/consulta/')).toBeNull();
    expect(parseCanonicalPath(`/populacao/v/${R}/`)).toBeNull();
    expect(parseCanonicalPath(`/populacao/v/${R}/q/${ID}/extra`)).toBeNull();
    expect(parseCanonicalPath('/populacao/v/%E0%A4%A/q/x')).toBeNull();
  });

  it('keeps another release so the page can say so', () => {
    expect(parseCanonicalPath(`/populacao/v/0.9.0/q/${ID}`)?.release).toBe('0.9.0');
    // A link shared from the superseded v1.0.0 still parses, so the page can name its release.
    expect(parseCanonicalPath(`/populacao/v/1.0.0/q/${ID}`)?.release).toBe('1.0.0');
  });
});

describe('isQueryId / queryBucket', () => {
  it('accepts only contract-v1 ids', () => {
    expect(isQueryId(ID)).toBe(true);
    expect(isQueryId('q1_A003203A0AC9A3446835')).toBe(false);
    expect(isQueryId('q1_a003')).toBe(false);
    expect(isQueryId('../../meta')).toBe(false);
  });
  it('buckets by the first hex digit, as the sync script writes q/<x>.json', () => {
    expect(queryBucket(ID)).toBe('a');
  });
});

describe('shortened ids (PRO2-01)', () => {
  const lookup = { q1_3a8f56971833b88b3704: ['030831', 'elders_alone'], q1_3a8f00001833b88b3704: ['010103', 'age'], q1_3b0000000000000000aa: ['010103', 'education'] } as const;

  it('accepts q1_ and 8 to 19 hex digits as a prefix', () => {
    expect(isQueryIdPrefix('q1_3a8f5697')).toBe(true);
    expect(isQueryIdPrefix('q1_3a8f569')).toBe(false);
    expect(isQueryIdPrefix(ID)).toBe(false);
    expect(isQueryIdPrefix('q1_3A8F5697')).toBe(false);
  });

  it('resolves a prefix only when one id starts with it', () => {
    expect(lookupEntry(lookup, 'q1_3a8f5697')).toEqual(['030831', 'elders_alone']);
    expect(lookupEntry(lookup, 'q1_3a8f56971833b88b3704')).toEqual(['030831', 'elders_alone']);
    // Two ids share "q1_3a8f": too short anyway, and ambiguous.
    expect(lookupEntry(lookup, 'q1_3a8f')).toBeUndefined();
    expect(lookupEntry(lookup, 'q1_3c000000')).toBeUndefined();
    expect(lookupEntry(lookup, '../meta')).toBeUndefined();
  });

  it('resolves the 11-character id every card printed, for a real published response', () => {
    const dir = path.join(process.cwd(), 'public/data', POPULATION_DATA_DIR, 'q');
    const lookupFile = JSON.parse(readFileSync(path.join(dir, '0.json'), 'utf8')) as Record<string, [string, string]>;
    // v1.2.0's id for Moreira de Cónegos's "65+ living alone" (v1.0.3's was q1_3a8f5697…).
    const parsed = parseCanonicalPath(`/populacao/v/${POPULATION_RELEASE}/q/q1_0ffb1038`)!;
    expect(queryBucket(parsed.id)).toBe('0');
    expect(targetFor(lookupEntry(lookupFile, parsed.id), 'pt')).toBe('/pt/populacao/freguesia/030831/#vivem-sozinhas');
  });

  it('leaves every published id’s 11-character prefix unambiguous or unresolved, never wrong', () => {
    const dir = path.join(process.cwd(), 'public/data', POPULATION_DATA_DIR, 'q');
    for (const bucket of '0123456789abcdef') {
      const lookupFile = JSON.parse(readFileSync(path.join(dir, `${bucket}.json`), 'utf8')) as Record<string, [string, string]>;
      // Only ids that share the 11 characters can answer for them, so each prefix is asked
      // of its own group (asking the whole file for every id is quadratic: 61,841 ids).
      const groups = new Map<string, Record<string, [string, string]>>();
      for (const [id, entry] of Object.entries(lookupFile)) {
        const prefix = id.slice(0, 11);
        groups.set(prefix, { ...groups.get(prefix), [id]: entry });
      }
      for (const [prefix, group] of groups) {
        const found = lookupEntry(group, prefix);
        if (found) expect(Object.values(group)).toHaveLength(1);
        if (found) expect(found).toEqual(Object.values(group)[0]);
      }
    }
  });
});

describe('targetFor', () => {
  it('sends a parish response to its card anchor', () => {
    expect(targetFor(['060318', 'education'], 'pt')).toBe('/pt/populacao/freguesia/060318/#escolaridade');
    expect(targetFor(['0302FA', 'elders_alone'], 'en')).toBe('/en/populacao/freguesia/0302FA/#vivem-sozinhas');
  });
  it('sends the national response to the hub age chart', () => {
    expect(targetFor(['PT', 'national_age'], 'pt')).toBe('/pt/populacao/#idade');
  });
  it('drops the anchor for an unknown recipe and refuses a malformed code', () => {
    expect(targetFor(['060318', 'something_else'], 'pt')).toBe('/pt/populacao/freguesia/060318/');
    expect(targetFor(['../x', 'age'], 'pt')).toBeNull();
    expect(targetFor(undefined, 'pt')).toBeNull();
  });

  it('resolves every published id to a page', () => {
    const dir = path.join(process.cwd(), 'public/data', POPULATION_DATA_DIR, 'q');
    let checked = 0;
    for (const bucket of '0123456789abcdef') {
      const lookup = JSON.parse(readFileSync(path.join(dir, `${bucket}.json`), 'utf8')) as Record<string, [string, string]>;
      for (const [id, entry] of Object.entries(lookup)) {
        expect(isQueryId(id)).toBe(true);
        expect(queryBucket(id)).toBe(bucket);
        const parsed = parseCanonicalPath(`/populacao/v/${POPULATION_RELEASE}/q/${id}`);
        expect(parsed).toEqual({ release: POPULATION_RELEASE, id, locale: null });
        expect(targetFor(entry, 'pt')).not.toBeNull();
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('links to a replaced release (DECISIONS §28)', () => {
  it('reads the replaced release’s kept lookup at its old address, and nothing that is not a plain release', () => {
    expect(replacedLookupPath('1.0.3', 'd')).toBe(`/data/population/v${POPULATION_RELEASE}/replaced/v1.0.3/q/d.json`);
    expect(replacedLookupPath('../1.0.3', 'd')).toBeNull();
    expect(replacedLookupPath('1.0.3', 'meta')).toBeNull();
    expect(replacedLookupPath('0.9-fixture', 'a')).toBeNull();
  });

  it('names the current equivalent by the card’s title and its place, or Portugal’s ages', () => {
    expect(equivalentLabel(['010103', 'elders_alone'], 'Aguada de Cima', 'pt')).toBe('Pessoas com 65+ que vivem sozinhas, Aguada de Cima');
    expect(equivalentLabel(['010103', 'elders_alone'], null, 'en')).toMatch(/, 010103$/);
    expect(equivalentLabel(['PT', 'national_age'], null, 'pt')).toBe('Idades em Portugal');
    expect(equivalentLabel(undefined, null, 'pt')).toBeNull();
  });
});
