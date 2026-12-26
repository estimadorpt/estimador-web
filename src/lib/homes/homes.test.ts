import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MUNICIPALITY_AT } from '@/lib/municipalities/map';
import { POPULATION_DATA_DIR } from '@/lib/config/population';
import { WORDS, about, bandLabels, finding, percent } from './copy';
import {
  CHOICES, EVERY_HOME, HOMES_DATA, PARTS, READY, asksSomething, bandCuts, bandOf, ends, homesProblem, questionHash,
  readQuestion, readQuestionHash, share, type HomesFile, type Question,
} from './question';

const publicFile = (file: string) => JSON.parse(readFileSync(path.join(process.cwd(), 'public', file), 'utf8'));
const homes: HomesFile = publicFile(HOMES_DATA);

/** Three kinds of home in two invented municipalities. */
const bit = (...names: string[]) => names.reduce((sum, name) => sum | (1 << homes.facts.indexOf(name)), 0);
const small: HomesFile = {
  schema: 1, release: 'test', homes: 1000, facts: homes.facts,
  kinds: [bit('kid12', 'kid18', 'allAway', 'worker', 'rented'), bit('kid12', 'kid18', 'worker', 'old65'), bit('alone', 'old65', 'old75', 'all65', 'noAccess')],
  places: [['0001', 'Aqui', [1, 1, 1], [300, 100, 200]], ['0002', 'Ali', [2, 1], [100, 300]]],
};

describe('the homes file', () => {
  it('holds every private household of the release, in the 308 municipalities of the map', () => {
    expect(homesProblem(homes)).toBeNull();
    expect(homes.homes).toBe(publicFile(`data/${POPULATION_DATA_DIR}/meta.json`).counts.households);
    for (const [code] of homes.places) expect(MUNICIPALITY_AT[code], code).toBeDefined();
  });

  it('answers with the release’s own homes: who lives alone, by the parish pages’ question', () => {
    const answer = readQuestion(homes, { ...EVERY_HOME, who: 'alone' });
    expect(answer.of).toBe(homes.homes);
    expect(answer.homes).toBeGreaterThan(0);
    // Every home has its place and its country: the municipalities add up.
    expect(answer.places.reduce((sum, p) => sum + p.homes, 0)).toBe(answer.homes);
  });

  it('answers every question the page can ask', () => {
    for (const part of PARTS) for (const choice of CHOICES[part]) {
      const answer = readQuestion(homes, { ...EVERY_HOME, [part]: choice } as Question);
      expect(answer.homes, `${part} ${choice}`).toBeGreaterThan(0);
    }
    for (const [name, question] of Object.entries(READY)) {
      const answer = readQuestion(homes, question);
      expect(asksSomething(question), name).toBe(true);
      expect(ends(answer.places).most, name).toHaveLength(5);
      expect(bandCuts(answer.places).length, name).toBeGreaterThan(1);
    }
  });
});

describe('a question', () => {
  it('is asked of the homes in its first two parts', () => {
    const q: Question = { ...EVERY_HOME, who: 'kid12', work: 'allAway', ages: 'no65' };
    const answer = readQuestion(small, q);
    expect([answer.homes, answer.of]).toEqual([300, 500]);
    expect(answer.places.map(p => [p.homes, p.of])).toEqual([[300, 400], [0, 100]]);
    expect(share(answer)).toBe(60);
  });

  it('with nothing asked, is how many of all homes they are', () => {
    const answer = readQuestion(small, { ...EVERY_HOME, who: 'old75alone' });
    expect([answer.homes, answer.of]).toEqual([500, 1000]);
  });

  it('goes to the address and back', () => {
    for (const q of [EVERY_HOME, ...Object.values(READY)]) {
      expect(readQuestionHash(questionHash(q, null))).toEqual({ question: q, place: null });
      expect(readQuestionHash(questionHash(q, '1009'))).toEqual({ question: q, place: '1009' });
    }
    for (const bad of ['', '#mapa', '#kid12.any.any.any', '#kid12.any.any.any.nope', '#%E0%A4%A']) expect(readQuestionHash(bad), bad).toBeNull();
    expect(readQuestionHash('#any.any.any.any.any~<b>')?.place).toBeNull();
    expect(readQuestionHash('#kid12.any.any.any.any%7E1009')?.place).toBe('1009');
  });
});

describe('the map’s bands', () => {
  const at = (shares: number[]) => shares.map((s, i) => ({ code: String(i), name: '', homes: s * 100, of: 10_000 }));
  it('are whole numbers, evenly apart, over where most municipalities are', () => {
    const cuts = bandCuts(at(Array.from({ length: 100 }, (_, i) => 40 + i / 4)));
    expect(cuts).toEqual([45, 50, 55, 60]);
    expect(bandOf({ homes: 45, of: 100 }, cuts)).toBe(1);
    expect(bandLabels(cuts, 'en')).toHaveLength(5);
  });
  it('leave out what no municipality reaches', () => {
    expect(bandCuts(at([0, 0, 0, 0]))).toEqual([]);
    expect(bandCuts([])).toEqual([]);
  });
});

describe('the words', () => {
  it('give a count to three figures', () => {
    expect([426063, 4149096, 98299, 6333, 234, 7, 0].map(n => about(n, 'pt'))).toEqual(['426\u00a0mil', '4,15\u00a0milhões', '98,3\u00a0mil', '6\u00a0330', '230', 'menos de 10', 'nenhuma']);
    expect([426063, 4149096, 98299, 6333].map(n => about(n, 'en'))).toEqual(['426,000', '4.15\u00a0million', '98,300', '6,330']);
  });
  it('never round a share to all or nothing', () => {
    expect(percent({ homes: 1, of: 100_000 }, 'pt')).toBe('menos de 0,1%');
    expect(percent({ homes: 999, of: 1000 }, 'en')).toBe('over 99%');
    expect(percent({ homes: 37, of: 1000 }, 'pt')).toBe('3,7%');
    expect(percent({ homes: 100, of: 100 }, 'pt')).toBe('100%');
  });
  it('make a sentence of any question, in both languages', () => {
    for (const locale of ['pt', 'en'] as const) for (const part of PARTS) for (const choice of CHOICES[part]) {
      const q = { ...EVERY_HOME, [part]: choice } as Question;
      const text = finding(q, readQuestion(homes, q), null, locale);
      expect(text, `${part} ${choice}`).not.toMatch(/undefined|NaN|\+ |  /);
      if (choice !== 'any') expect(text).toContain((WORDS[part] as Record<string, Record<string, string>>)[choice][locale]);
    }
  });
  it('name the place and the total as Portuguese does', () => {
    const q = { ...EVERY_HOME, work: 'jobless' } as Question;
    const say = (of: number, place: string | null) => finding(q, { homes: Math.ceil(of / 10), of }, place, 'pt');
    expect(say(1_110_000, null)).toMatch(/^Em Portugal, em 111\u00a0mil do 1,11\u00a0milhão de casas, /);
    expect(say(2_670_000, null)).toContain(' dos 2,67\u00a0milhões de casas, ');
    expect(say(5000, 'Fundão')).toMatch(/^No Fundão, em 500 das 5\u00a0000 casas, /);
    expect(['Lagoa', 'Lagoa (Açores)', 'Calheta (Madeira)', 'Leiria'].map(p => say(5000, p).split(',')[0])).toEqual(['Em Lagoa', 'Na Lagoa (Açores)', 'Na Calheta (Madeira)', 'Em Leiria']);
    expect(say(60, 'Corvo')).toBe('No Corvo há menos de 100 casas, poucas para uma percentagem.');
  });
});
