import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { MUNICIPALITY_AT } from '@/lib/municipalities/map';
import { PAGE, READY, WORDS, finding, marginNote, whoIsIn } from './copy';
import {
  CROSSES_DATA, QUESTIONS, SIZES, goTogether, indexProblem, isPublished, margin, pairFile, pairTables, parishTable, readViewHash, share, unpack, viewHash,
  type CrossesIndex, type QuestionId,
} from './questions';

const folder = path.join(process.cwd(), 'public', CROSSES_DATA);
const open = (file: string) => unpack(gunzipSync(fs.readFileSync(path.join(folder, file))));
const index = JSON.parse(fs.readFileSync(path.join(folder, 'index.json'), 'utf8')) as CrossesIndex;
const pairs = QUESTIONS.flatMap(a => QUESTIONS.filter(b => goTogether(a, b)).map(b => [a, b] as const));

describe('the files', () => {
  it('have an index the page reads, with a place on the map for every municipality', () => {
    expect(indexProblem(index)).toBeNull();
    expect(index.places.filter(([code]) => !MUNICIPALITY_AT[code])).toEqual([]);
    expect(indexProblem({ ...index, questions: [] })).toMatch(/questions/);
  });
  it('add up: the municipalities to the country, and a question asked of everyone to everyone', () => {
    const [country, ...towns] = pairTables(open(pairFile('sex', 'age')), 'sex', 'age');
    country.forEach((row, r) => row.counts.forEach((n, c) => expect(towns.reduce((sum, t) => sum + t[r].counts[c], 0)).toBe(n)));
    expect(country.reduce((sum, row) => sum + row.total, 0)).toBe(index.people);
  });
  it('read the same from either side', () => {
    const file = open(pairFile('tenure', 'family'));
    const one = pairTables(file, 'family', 'tenure')[7], other = pairTables(file, 'tenure', 'family')[7];
    one.forEach((row, r) => row.counts.forEach((n, c) => expect(other[c].counts[r]).toBe(n)));
  });
  it('have parishes that never pass their municipality, and equal it when it has only one', () => {
    const all = pairTables(open(pairFile('education', 'partnerEducation')), 'education', 'partnerEducation');
    for (const town of ['1106', '0101', '0116']) {
      const at = index.places.findIndex(([code]) => code === town), file = open(`${town}.bin`);
      const own = index.places[at][2].map((_, p) => parishTable(file, p, 'education', 'partnerEducation'));
      all[at + 1].forEach((row, r) => {
        const sum = own.reduce((n, t) => n + t[r].total, 0);
        if (town === '0116') expect(sum).toBe(row.total);
        else expect(sum).toBeLessThanOrEqual(row.total);
      });
    }
  });
  it('refuse a file of another pair', () => {
    expect(() => pairTables(open(pairFile('sex', 'age')), 'sex', 'job')).toThrow();
    expect(() => parishTable(open(pairFile('sex', 'age')), 0, 'sex', 'age')).toThrow();
  });
  it('are about couples from both sides alike', () => {
    const t = pairTables(open(pairFile('sex', 'partnerEducation')), 'sex', 'partnerEducation')[0];
    expect(Math.abs(t[0].total - t[1].total) / t[0].total).toBeLessThan(0.02);
    // Both work, so each couple is counted from either side.
    const sectors = pairTables(open(pairFile('industry', 'partnerIndustry')), 'industry', 'partnerIndustry')[0];
    sectors.forEach((r, i) => r.counts.forEach((n, j) => expect(sectors[j].counts[i]).toBe(n)));
  });
});

describe('the questions', () => {
  it('have words for every answer, in both languages', () => {
    for (const q of QUESTIONS) expect(WORDS[q].answers).toHaveLength(SIZES[q]);
  });
  it('say nothing when one follows from the other', () => {
    expect(goTogether('job', 'transport')).toBe(false);
    expect(goTogether('partnerIndustry', 'partnerJob')).toBe(false);
    expect(goTogether('sex', 'sex')).toBe(false);
    expect(goTogether('family', 'transport')).toBe(false);
    expect(QUESTIONS.every(q => pairs.some(([a]) => a === q))).toBe(true);
    expect(READY.every(r => goTogether(r.rows, r.columns))).toBe(true);
  });
  it('know which pairs INE publishes', () => {
    expect(isPublished('education', 'sex')).toBe(true);
    expect(isPublished('education', 'partnerEducation')).toBe(false);
  });
  it('have a wider margin for a smaller group', () => {
    expect([margin(9e6, true), margin(2000, false), margin(1999, false), margin(100, false)]).toEqual([2, 3, 4, 5]);
  });
});

describe('the words', () => {
  const row = { total: 1000, counts: [250, 750] };
  it('make a sentence of any cell of any pair, by the rules of the site’s text', () => {
    for (const locale of ['pt', 'en'] as const) for (const [a, b] of pairs) for (let r = 0; r < SIZES[a]; r += 1) for (let c = 0; c < SIZES[b]; c += 1) {
      const text = finding(a, b, [r, c], { total: 1000, counts: Array.from({ length: SIZES[b] }, () => 250) }, null, locale);
      expect(text).toMatch(/^(Em|In) Portugal, .*25% .*\.$/);
      expect(text).not.toMatch(/undefined|·|—| {2}|,,|\bnull\b/);
    }
    expect(JSON.stringify([PAGE, marginNote(true, 'pt'), marginNote(false, 'en')])).not.toMatch(/[·—]/);
  });
  it('say that the partner works when the question is about their sector', () => {
    const t = { total: 1000, counts: Array(8).fill(125) as number[] };
    expect(finding('industry', 'partnerIndustry', [2, 1], t, null, 'pt')).toBe('Em Portugal, das pessoas que trabalham na construção e cujo companheiro também trabalha, 13% têm o companheiro a trabalhar na indústria e energia.');
    expect(finding('education', 'partnerIndustry', [3, 1], t, null, 'en')).toBe('In Portugal, of people aged 25 or over with a degree and whose partner works, 13% have a partner working in industry and energy.');
    expect(finding('partnerIndustry', 'industry', [0, 0], t, null, 'pt')).toContain('entre as que trabalham');
  });
  it('name the parish and its municipality', () => {
    expect(finding('sex', 'nationality', [0, 0], row, { name: 'Belém', of: 'Lisboa' }, 'pt')).toContain('Belém, Lisboa,');
  });
  it('say who is counted', () => {
    expect(whoIsIn('sex', 'age', 'en')).toBe('people aged 15 or over');
    expect(whoIsIn('education', 'partnerEducation', 'pt')).toBe('pessoas com 25 ou mais anos que vivem em casal');
    expect(whoIsIn('industry', 'partnerIndustry', 'pt')).toBe('pessoas que trabalham e cujo companheiro também trabalha');
  });
  it('give no share of an empty group', () => expect(share({ total: 0, counts: [0] }, 0)).toBe(0));
});

describe('the address', () => {
  it('keeps the view', () => {
    const view = { rows: 'education' as QuestionId, columns: 'partnerEducation' as QuestionId, place: '1106AB', cell: [3, 3] as const };
    expect(readViewHash(viewHash(view))).toEqual(view);
    expect(readViewHash(viewHash({ ...view, place: null, cell: null }))).toEqual({ ...view, place: null, cell: null });
    expect(readViewHash(viewHash(view).replace(/~/g, '%7E'))).toEqual(view);
  });
  it('refuses what it cannot show', () => {
    for (const hash of ['', '#sex', '#sex.sex', '#sex.foo', '#toString.age', '#job.transport', '#sex.age.job']) expect(readViewHash(hash)).toBeNull();
    expect(readViewHash('#sex.age~x~9.9')).toEqual({ rows: 'sex', columns: 'age', place: null, cell: null });
  });
});
