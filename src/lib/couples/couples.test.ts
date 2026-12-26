import { describe, expect, it } from 'vitest';
import { ANSWERS, METHOD, fieldsTitle, finding, placeNote } from './copy';
import { AGES, OPENING, SIZES, TRAITS, WHO, agesFor, country, fields, hundred, meHash, partnersOf, readMeHash, readPlace, squares, type PackedPlace } from './couples';
import { loadCouples } from '@/lib/utils/population-data-loader';

describe('the couples page', () => {
  it('has a word for every answer', () => {
    for (const trait of TRAITS) expect(ANSWERS[trait]).toHaveLength(SIZES[trait]);
  });

  it('counts the same couples from her side and from his', async () => {
    const { tables, couples, places } = await loadCouples();
    for (const trait of TRAITS) {
      const n = SIZES[trait];
      const [hers, his] = WHO.map(who => tables[trait][who][0]);
      for (const i of [0, 1]) hers[i].forEach((x, k) => expect(x).toBe(his[i][(k % n) * n + Math.floor(k / n)]));
      // The ages add up to everybody.
      if (trait === 'edu') for (const who of WHO) tables[trait][who][0][0].forEach((all, k) => expect(tables[trait][who].slice(1).reduce((sum, t) => sum + t[0][k], 0)).toBe(all));
    }
    expect(tables.edu.woman[0][0].reduce((a, b) => a + b)).toBe(couples);
    expect(places.reduce((sum, p) => sum + p[2], 0)).toBe(couples);
  });

  it('keeps how many people of each sex give each answer when the couples are shuffled', async () => {
    const { tables } = await loadCouples();
    for (const who of WHO) for (const age of AGES.keys()) {
      const [real, chance] = tables.edu[who][age];
      for (let row = 0; row < 4; row++) {
        const [a, b] = [real, chance].map(t => t.slice(row * 4, row * 4 + 4).reduce((x, y) => x + y));
        expect(Math.abs(a - b)).toBeLessThanOrEqual(4);
      }
    }
  });

  it('draws a hundred squares, and moves only the difference', async () => {
    const { tables } = await loadCouples();
    for (const trait of TRAITS) for (const who of WHO) for (const age of agesFor(trait)) for (let answer = 0; answer < SIZES[trait]; answer++) {
      const p = partnersOf(tables, { trait, who, age, answer });
      const drawn = squares(p.real, p.chance);
      expect(drawn).toHaveLength(100);
      for (const [when, shares] of [['from', p.real], ['to', p.chance]] as const) {
        expect(new Set(drawn.map(s => s[when].join())).size).toBe(100);
        expect(ANSWERS[trait].map((_, row) => drawn.filter(s => s[when][0] === row).length)).toEqual(hundred(shares));
      }
    }
  });

  it('orders the fields by how far above chance they are', async () => {
    const list = fields((await loadCouples()).tables, 'man');
    expect(list).toHaveLength(14);
    for (const f of list) expect(hundred(partnersOf((await loadCouples()).tables, { trait: 'field', who: 'man', age: 'all', answer: f.field }).real)[f.field]).toBe(f.of100[0]);
    list.slice(1).forEach((f, i) => expect(f.real / f.chance).toBeLessThanOrEqual(list[i].real / list[i].chance));
  });

  it('says how far the fields of work are from the census sample', async () => {
    const { tables, places } = await loadCouples();
    // The method note quotes these: a new release must rewrite it.
    expect(fields(tables, 'woman').find(f => f.field === 0)?.of100[0]).toBe(61);
    expect(METHOD.pt.join()).toContain('61% no modelo e 53% na amostra');
    expect(fieldsTitle(country(places), 'pt')).toBe('26 em cada 100 casais em que ambos trabalham são da mesma área. Ao acaso, seriam 11.');
  });

  it('writes the finding from any choice', () => {
    const young = { ...OPENING, age: '15' as const };
    expect(finding(young, { total: 1000, real: [0, 0.1, 0.3, 0.6], chance: [0.1, 0.2, 0.4, 0.3] }, 'pt')).toContain('com menos de 35 anos e com curso superior que vivem em casal, 60 têm');
    const says = finding(OPENING, { total: 1000, real: [0, 0.1, 0.3, 0.6], chance: [0.1, 0.2, 0.4, 0.3] }, 'pt');
    expect(says).toContain('60');
    expect(says).toContain('30');
    for (const trait of TRAITS) for (const who of WHO) for (const age of agesFor(trait)) for (const locale of ['pt', 'en'] as const) {
      const even = Array(SIZES[trait]).fill(1 / SIZES[trait]) as number[];
      expect(finding({ trait, who, age, answer: 1 }, { total: 200, real: even, chance: even }, locale)).not.toMatch(/undefined|NaN| {2}/);
    }
  });

  it('names a municipality’s gap only from ten points', () => {
    const place = (same: number): PackedPlace => ['1009', 'Leiria', 100, same, 40, 20, 100, 25, 10];
    const all = country([place(60)]);
    expect(placeNote(readPlace(place(69)), all, 'pt')).toBeNull();
    expect(placeNote(readPlace(place(71)), all, 'pt')).toContain('11 pontos');
  });

  it('keeps the choice in the address', () => {
    const me = { trait: 'field', who: 'man', age: 'all', answer: 11 } as const;
    expect(readMeHash(meHash(me, '1009'))).toEqual({ me, place: '1009' });
    for (const bad of ['', '#field.man.65.1', '#edu.man.all.4', '#edu.dog.all.1']) expect(readMeHash(bad)).toBeNull();
  });
});
