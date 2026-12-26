import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { MUNICIPALITY_AT } from '@/lib/municipalities/map';
import { MARGIN_NOTE, METHOD, PAGE, READY, WORDS, finding, hiddenNote, whoIsIn } from './copy';
import { bitsOf, count, readyFile, readyTables, sumOf, unpack, whereIs, type Column } from './count';
import { csvOf } from './csv';
import {
  CROSSES_DATA, QUESTIONS, SIZES, TOPICS, choices, filtersOf, goTogether, indexProblem, margin, readViewHash, sizeOf, viewHash,
  type Cell, type Cross, type CrossesIndex, type QuestionId, type View,
} from './questions';
import { standsOut, tableOf } from './table';

const folder = path.join(process.cwd(), 'public', CROSSES_DATA);
const open = (file: string) => new Uint8Array(gunzipSync(fs.readFileSync(path.join(folder, file))));
const index = JSON.parse(fs.readFileSync(path.join(folder, 'index.json'), 'utf8')) as CrossesIndex;
const cross = (rows: QuestionId[], columns: QuestionId[], only: Cross['only'] = []): Cross => ({ rows, columns, only });
const ready = (c: Cross) => {
  const { file, order } = readyFile(c, index.ready)!;
  return readyTables(unpack(open(file)), order, c);
};
const sum = (counts: ArrayLike<number>) => Array.from(counts).reduce((a, b) => a + b, 0);
/** Counted person by person, the slow and plain way. */
function plainly(columns: ReadonlyMap<QuestionId, Column>, c: Cross, first: number, people: number): number[] {
  const answer = (q: QuestionId, person: number) => {
    const bits = bitsOf(q), each = 8 / bits;
    const a = (columns.get(q)![Math.floor(person / each)] >> ((person % each) * bits)) & ((1 << bits) - 1);
    return a < SIZES[q] ? a : null;
  };
  const counts = Array<number>(sizeOf([...c.rows, ...c.columns])).fill(0);
  for (let person = first; person < first + people; person += 1) {
    const answers = [...c.rows, ...c.columns].map(q => answer(q, person));
    if (answers.includes(null) || !filtersOf(c).every(o => o.answers.includes(answer(o.question, person)!))) continue;
    counts[[...c.rows, ...c.columns].reduce((at, q, i) => at * SIZES[q] + answers[i]!, 0)] += 1;
  }
  return counts;
}

describe('the files', () => {
  const columns = new Map<QuestionId, Column>();
  beforeAll(() => { for (const q of QUESTIONS) columns.set(q, open(`${q}.bin`)); });
  const byTown = (c: Cross) => count(columns, c, 0, index.places.map(p => p[2]));

  it('have an index the page reads, with a place on the map for every municipality', () => {
    expect(indexProblem(index)).toBeNull();
    expect(index.places.filter(([code]) => !MUNICIPALITY_AT[code])).toEqual([]);
    expect(indexProblem({ ...index, questions: [] })).toMatch(/questions/);
    expect(indexProblem({ ...index, people: 1 })).toMatch(/add up/);
  });
  it('hold every person’s answer to every question', () => {
    for (const q of QUESTIONS) expect(columns.get(q)!.length, q).toBe(Math.ceil((index.people * bitsOf(q)) / 8));
  });
  it('give the ready tables when they are counted person by person', async () => {
    for (const c of [cross(['industry'], ['partnerIndustry']), cross(['tenure'], ['family']), ...READY.slice(0, 2).map(r => cross([...r.rows], [...r.columns]))]) {
      const [country, ...towns] = ready(c), counted = await byTown(c);
      towns.forEach((town, i) => expect(counted[i]).toEqual(town));
      expect(sum(country)).toBe(towns.reduce((n, t) => n + sum(t), 0));
    }
  });
  it('give any table with filters, the same as one plain count', async () => {
    const wide = cross(['sex', 'education'], ['tenure', 'youngest'], [{ question: 'age', answers: [1, 2] }, { question: 'partnerIndustry', answers: [3, 6] }, { question: 'job', answers: [] }]);
    for (const code of ['1106', '010103', '0116']) {
      const at = whereIs(index, code)!;
      const [counts] = await count(columns, wide, at.first, [at.people]);
      expect([...counts], code).toEqual(plainly(columns, wide, at.first, at.people));
      if (code === '1106') expect((await byTown(wide))[at.town]).toEqual(counts);
    }
  });
  it('know a parish and leave out the small ones', async () => {
    const at = whereIs(index, '010103')!;
    expect(at).toMatchObject({ name: 'Aguada de Cima', of: 'Águeda', parish: true });
    expect(whereIs(index, '9999')).toBeNull();
    expect(whereIs(index, '0101ZZ')).toMatchObject({ name: 'Águeda', parish: false });
    for (const [code, , people, parishes] of index.places) {
      expect(parishes.reduce((n, p) => n + p[2], 0), code).toBeLessThanOrEqual(people);
      expect(parishes.every(p => p[2] >= 500)).toBe(true);
    }
    const [everyone] = await count(columns, cross(['sex'], ['age']), at.first, [at.people]);
    expect(sum(everyone)).toBe(at.people);
  });
  it('are about couples from both sides alike', () => {
    // Both work, so each couple is counted from either side.
    const [sectors] = ready(cross(['industry'], ['partnerIndustry']));
    for (let i = 0; i < 8; i += 1) for (let j = 0; j < 8; j += 1) expect(sectors[i * 8 + j]).toBe(sectors[j * 8 + i]);
  });
  it('are refused when they are another table’s, or too short', async () => {
    expect(() => readyTables(unpack(open('sex-age.bin')), ['sex', 'job'], cross(['sex'], ['job']))).toThrow();
    await expect(count(new Map([['sex', new Uint8Array(4)], ['age', columns.get('age')!]]), cross(['sex'], ['age']), 0, [100])).rejects.toThrow(/too few/);
  });
  it('have a ready table for every example', () => {
    for (const r of READY) expect(readyFile(cross([...r.rows], [...r.columns]), index.ready)).not.toBeNull();
    expect(readyFile(cross(['age'], ['sex'], [{ question: 'job', answers: [0] }]), index.ready)).toBeNull();
    expect(readyFile(cross(['age'], ['sex', 'rooms']), index.ready)).toBeNull();
  });
});

describe('the questions', () => {
  it('have words for every answer, and a topic each', () => {
    for (const q of QUESTIONS) expect(WORDS[q].answers).toHaveLength(SIZES[q]);
    expect(TOPICS.flatMap(t => t.questions as readonly string[]).sort()).toEqual([...QUESTIONS].sort());
  });
  it('say nothing when one follows from the other', () => {
    expect(goTogether('job', 'transport')).toBe(false);
    expect(goTogether('partnerIndustry', 'partnerJob')).toBe(false);
    expect(goTogether('sex', 'sex')).toBe(false);
    expect(goTogether('transport', 'family')).toBe(false);
  });
  it('are offered while the table stays a table', () => {
    const c = cross(['age', 'occupation'], ['industry']);
    expect(choices(c, 'rows')).toContain('sex');
    expect(choices(c, 'rows')).not.toContain('age');
    expect(choices(c, 'columns')).not.toContain('partnerIndustry');
    expect(choices(c, 'only')).toContain('partnerIndustry');
    expect(choices(c, 'rows', 'age')).toContain('age');
    expect(choices(cross(['transport'], ['sex']), 'only')).not.toContain('family');
  });
  it('have a wider margin for a smaller group', () => {
    expect([margin(9e6, true), margin(9e6, false), margin(2000, true), margin(1999, false), margin(100, true)]).toEqual([2, 3, 3, 5, 8]);
  });
});

describe('the table', () => {
  const c = cross(['sex', 'education'], ['tenure']);
  const counts = Uint32Array.from({ length: 24 }, (_, i) => (i < 3 ? 10 : 100 + i));
  const table = tableOf(counts, c);
  it('has a subtotal over the rows of each answer, and leaves out small groups', () => {
    expect(table.rows.map(r => r.row.join(''))).toEqual(['0', '01', '02', '03', '1', '10', '11', '12', '13']);
    expect(table.small).toBe(1);
    expect(table.rows[0].total).toBe(sum(counts.slice(0, 12)));
    expect(table.total).toBe(sum(counts));
    expect(table.columns.map(x => x.total).reduce((a, b) => a + b)).toBe(table.total);
  });
  it('gives the same figure as the sum of its cells', () => {
    expect(sumOf(counts, c, { row: [0], column: [2] })).toBe(table.rows[0].counts[2]);
    expect(sumOf(counts, c, { row: [1, 3], column: [] })).toBe(table.rows.at(-1)!.total);
    expect(sumOf(counts, c, { row: [], column: [1] })).toBe(table.columns[1].total);
  });
  it('points to the figure furthest above everyone’s', () => {
    expect(standsOut(tableOf([500, 500, 900, 100], cross(['sex'], ['access'])))).toEqual({ row: [1], column: [0] });
    expect(standsOut(tableOf([0, 0, 0, 0], cross(['sex'], ['access'])))).toBeNull();
  });
  it('is a file a spreadsheet reads in either language', () => {
    const pt = csvOf(table, c, 'rows', null, 'pt', 'https://estimador.pt/').split('\r\n');
    expect(pt[0]).toBe('\ufeffSexo;Escolaridade;Própria;Arrendada;Outra situação;Pessoas');
    expect(pt[1]).toMatch(/^Mulheres;Total;\d+,\d;\d+,\d;\d+,\d;\d+$/);
    expect(csvOf(table, c, 'people', { name: 'Belém', of: 'Lisboa' }, 'en', 'https://estimador.pt/')).toMatch(/Women,9 years,100,100,110,310/);
  });
});

describe('the words', () => {
  const half = { homes: 250, of: 1000 };
  it('make a sentence of any figure of any table', () => {
    const wrong: string[] = [];
    for (const locale of ['pt', 'en'] as const) for (const a of QUESTIONS) for (const b of QUESTIONS) {
      if (!goTogether(a, b)) continue;
      const third = QUESTIONS.find(q => goTogether(q, a) && goTogether(q, b))!;
      for (const c of [cross([a], [b]), cross([third, a], [b]), cross([a], [b], [{ question: third, answers: [0] }])]) {
        if (!/^(Pessoas|People|Mulheres|Women) .*[a-zà-ú\d]$/.test(whoIsIn(c, locale))) wrong.push(whoIsIn(c, locale));
        for (let r = 0; r < SIZES[a]; r += 1) for (const measure of ['rows', 'columns', 'all', 'people'] as const) {
          const k = r % SIZES[b];
          const text = finding(c, measure, { row: c.rows.length === 2 ? [0, r] : [r], column: [k] }, half, null, locale);
          const right = measure === 'people' ? /^(Em Portugal há|In Portugal there are) 250 .*\.$/ : /^(Em|In) Portugal, (d[ao]s|among) .*25% .*\.$/;
          if (!right.test(text) || /undefined|·|—| {2}|,,|\bnull\b|\b(\w{3,}) \1\b/.test(text)) wrong.push(text);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(JSON.stringify([PAGE, METHOD, MARGIN_NOTE, hiddenNote(2, 'pt')])).not.toMatch(/[·—]/);
  });
  it('read as somebody would say them', () => {
    const c = cross(['sex', 'education'], ['partnerEducation']);
    const say = (x: Cross, measure: View['measure'], cell: Cell, locale: 'pt' | 'en' = 'pt') => finding(x, measure, cell, half, null, locale);
    expect(say(c, 'rows', { row: [0, 3], column: [3] })).toBe('Em Portugal, das mulheres com 25 ou mais anos e curso superior que vivem em casal, 25% têm um companheiro com curso superior.');
    expect(say(c, 'columns', { row: [0, 3], column: [3] }, 'en')).toBe('In Portugal, among people aged 25 or over whose partner has a degree, 25% are women and have a degree.');
    expect(say(cross(['sex', 'marital'], ['job']), 'rows', { row: [1, 1], column: [1] })).toBe('Em Portugal, dos homens casados, 25% estão desempregados.');
    expect(say(cross(['industry'], ['sex'], [{ question: 'age', answers: [1, 2, 3] }]), 'rows', { row: [2], column: [0] })).toBe('Em Portugal, das pessoas com 25 a 54 anos que trabalham na construção, 25% são mulheres.');
    expect(say(cross(['sex', 'age'], ['job']), 'people', { row: [0, 1], column: [0] })).toBe('Em Portugal há 250 mulheres com 25 a 34 anos que trabalham.');
    expect(say(cross(['marital', 'nationality'], ['tenure'], [{ question: 'sex', answers: [1] }, { question: 'family', answers: [4] }]), 'rows', { row: [0, 1], column: [1] })).toBe('Em Portugal, dos homens solteiros de nacionalidade estrangeira que vivem sozinhos, 25% vivem numa casa arrendada.');
    expect(say(cross(['job'], ['access'], [{ question: 'tenure', answers: [0, 1] }, { question: 'partnerJob', answers: [0, 1] }]), 'rows', { row: [2], column: [0] })).toBe('Em Portugal, das pessoas que estudam, cujo companheiro trabalha ou está desempregado e que vivem numa casa própria ou arrendada, 25% vivem numa casa com acesso para cadeira de rodas.');
    expect(say(cross(['sex', 'age', 'industry'], ['place'], [{ question: 'nationality', answers: [1] }, { question: 'tenure', answers: [1] }]), 'rows', { row: [1, 1, 2], column: [0] })).toBe('Em Portugal, 25% trabalham em casa. Grupo: pessoas com 15 ou mais anos que trabalham; Nacionalidade: Estrangeira; Casa própria ou arrendada: Arrendada; Sexo: Homens; Idade: 25 a 34; Setor: Construção.');
    expect(finding(c, 'people', { row: [0], column: [3] }, { homes: 1_234_000, of: 1 }, { name: 'Belém', of: 'Lisboa' }, 'pt')).toMatch(/^Em Belém, Lisboa há 1,23\u00a0milhão de mulheres/);
  });
  it('say who is counted', () => {
    expect(whoIsIn(cross(['sex'], ['age']), 'en')).toBe('People aged 15 or over');
    expect(whoIsIn(cross(['sex'], ['transport']), 'pt')).toBe('Pessoas com 15 ou mais anos que trabalham');
    expect(whoIsIn(cross(['education'], ['partnerIndustry']), 'pt')).toBe('Pessoas com 25 ou mais anos cujo companheiro trabalha');
    expect(whoIsIn(cross(['tenure'], ['job'], [{ question: 'sex', answers: [0] }, { question: 'age', answers: [5, 6] }]), 'pt')).toBe('Mulheres com 65 ou mais anos');
  });
});

describe('the address', () => {
  const view: View = {
    rows: ['sex', 'education'], columns: ['partnerEducation'], only: [{ question: 'age', answers: [1, 2] }, { question: 'tenure', answers: [] }],
    place: '1106AB', cell: { row: [0, 3], column: [3] }, measure: 'columns',
  };
  it('keeps the view', () => {
    expect(viewHash(view)).toBe('#sex-education.partnerEducation~1106AB~03.3~age_12-tenure_~columns');
    for (const v of [view, { ...view, place: null }, { ...view, cell: { row: [1], column: [0] }, only: [] }, { ...view, cell: null, only: [], measure: 'rows' as const, place: null }])
      expect(readViewHash(viewHash(v))).toEqual(v);
    expect(readViewHash(viewHash(view).replace(/~/g, '%7E'))).toEqual(view);
  });
  it('opens the links shared before there were several questions', () => {
    expect(readViewHash('#education.partnerEducation~1106AB~3.3')).toEqual({
      rows: ['education'], columns: ['partnerEducation'], only: [], place: '1106AB', cell: { row: [3], column: [3] }, measure: 'rows',
    });
  });
  it('refuses what it cannot show', () => {
    for (const hash of ['', '#sex', '#sex.sex', '#sex.foo', '#toString.age', '#job.transport', '#sex.age.job', '#sex-age.job-sex', '#occupation-industry-age-job.sex', '#sex.age~~~sex_0', '#occupation-partnerIndustry-age-place.sex'])
      expect(readViewHash(hash), hash).toBeNull();
    expect(readViewHash('#sex.age~x~9.9~foo_1-job_99~x')).toEqual({ rows: ['sex'], columns: ['age'], only: [{ question: 'job', answers: [] }], place: null, cell: null, measure: 'rows' });
  });
});

