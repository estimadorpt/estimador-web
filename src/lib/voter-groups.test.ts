import { describe, expect, it } from 'vitest';
import type { GroupData } from './simulator/groups';
import {
  ALL, CLEAR, COUNTRY, REST, electorates, groupHash, hundredVotes, leadChance, readGroup, readGroupHash, scaleTop, smallestGroups, voterGroups, within,
  type Group,
} from './voter-groups';
import {
  ageRuns, awayWords, bandWords, electorateTitle, gridTitle, groupFinding, groupName, pageLede, pageTitle, placeWords,
} from './voter-groups-copy';

/**
 * An invented country of two districts and Madeira, where the vote follows a rule: Chega leads from 25
 * to 44 without a degree, PS from 65 with nine years of school, AD elsewhere. No figure here is a real one.
 */
const OPTIONS = ['AD', 'PS', 'CH', 'IL', 'L', 'CDU', 'BE', 'PAN', 'JPP', 'OUT', 'BLANK_NULL', 'ABS'];
const PARTIES = OPTIONS.slice(0, 8);
const AGES = ['18-24', '25-34', '35-44', '45-54', '55-64', '65-74', '75+'];
const BANDS = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
const SEXES = ['men', 'women'];
const LEVELS = ['basic', 'secondary', 'tertiary'];
const STRAY = { parties: { sex: 0.1, age: 0.2, edu: 0.2 }, ABS: { sex: 0.05, age: 0.1, edu: 0.1 }, JPP: { sex: 0.2, age: 0.6, edu: 0.4 } };

function votes(age: string, edu: string): number[] {
  if ((age === '25-34' || age === '35-44') && edu !== 'tertiary') return [20, 10, 50, 4, 4, 2, 2, 1, 0, 4, 3, 40];
  if ((age === '65-74' || age === '75+') && edu === 'basic') return [30, 45, 10, 1, 1, 6, 1, 0, 0, 3, 3, 40];
  return [40, 20, 15, 8, 6, 3, 2, 1, 0, 3, 2, 30];
}

function invented(): GroupData {
  const cells = (scale: number, jpp = 0) => SEXES.flatMap(sex => AGES.flatMap(age => LEVELS.map(edu => votes(age, edu).map((n, o) => {
    const women = OPTIONS[o] === 'BE' && sex === 'women' ? 2 : 1;
    return scale * (OPTIONS[o] === 'JPP' ? jpp : n * women);
  }))));
  const circles = [{ name: 'Setúbal', cells: cells(10) }, { name: 'Guarda', cells: cells(2) }, { name: 'Madeira', cells: cells(2, 12) }];
  const base: GroupData = { sex: SEXES, age: AGES, edu: LEVELS, options: OPTIONS, circles } as unknown as GroupData;
  // Margins of two points either side, and a leader that is sure only when it is five points ahead.
  const rows: Group[] = [ALL, ...SEXES].flatMap(sex => [ALL, ...BANDS].flatMap(band => [ALL, ...LEVELS].map(edu => ({ sex, band, edu }) as Group)));
  const flat = { level: 0.9, bands: BANDS, parties: PARTIES, low: rows.map(() => OPTIONS.map(() => 0)), high: rows.map(() => OPTIONS.map(() => 100)), first: rows.map(() => PARTIES.map(() => 0)), origins: { low: [], high: [] }, district_stray: STRAY };
  const plain = voterGroups({ ...base, precision: flat })!;
  const share = (g: Group, o: string) => {
    const r = readGroup(plain, g);
    return 100 * (o === 'ABS' ? r.away.share : r.parties.find(p => p.list === o)?.share ?? 0);
  };
  const zeros = Array.from({ length: 10 }, () => Array.from({ length: 8 }, () => 0));
  return {
    ...base,
    precision: {
      ...flat,
      low: rows.map(g => OPTIONS.map(o => Math.max(0, share(g, o) - 2))),
      high: rows.map(g => OPTIONS.map(o => share(g, o) + 2)),
      first: rows.map(g => {
        const s = PARTIES.map(p => share(g, p));
        const [a, b] = [...s].sort((x, y) => y - x);
        return s.map(x => (x === a ? (a - b >= 5 ? 1 : 0.6) : x === b && a - b < 5 ? 0.4 : 0));
      }),
      origins: { low: zeros, high: zeros },
    },
  };
}

const data = invented();
const v = voterGroups(data)!;
const everyone: Group = { sex: ALL, band: ALL, edu: ALL } as Group;

describe('the table behind "Quem votou em quem"', () => {
  it('needs the margins: a file without them gives nothing', () => {
    expect(voterGroups({ ...data, precision: undefined })).toBeNull();
    expect(voterGroups(null)).toBeNull();
  });

  it('keeps every resident of every district, with everyone of 65 or more in one band', () => {
    const all = (rows: number[][]) => rows.flat().reduce((a, b) => a + b, 0);
    expect(v.places).toEqual([COUNTRY, 'Setúbal', 'Guarda', 'Madeira']);
    data.circles.forEach((c, i) => expect(all(v.cells[i + 1])).toBe(all(c.cells)));
    expect(all(v.cells[0])).toBe(data.circles.reduce((sum, c) => sum + all(c.cells), 0));
    expect(smallestGroups(v)).toHaveLength(36);
    const old = data.circles[0].cells.filter((_, i) => Math.floor(i / 3) % 7 >= 5);
    expect(all(v.cells[1].filter((_, i) => Math.floor(i / 3) % 6 === 5))).toBe(all(old));
  });

  it('reads a group as shares of its votes, and who stayed at home as a share of its residents', () => {
    const r = readGroup(v, { sex: 'men', band: '25-34', edu: 'basic' });
    expect(r.parties[0].list).toBe('CH');
    expect(r.voters / r.residents + r.away.share).toBeCloseTo(1, 10);
    expect(r.parties.reduce((sum, p) => sum + p.share, 0) + r.rest.share).toBeCloseTo(1, 10);
    for (const p of r.parties) expect(p.low <= p.share && p.share <= p.high).toBe(true);
    expect(r.clear).toBe(true);
  });

  it('adds the smaller groups up to the larger ones', () => {
    const whole = readGroup(v, { sex: ALL, band: '65+', edu: ALL } as Group);
    const parts = smallestGroups(v).filter(g => within(g, { sex: ALL, band: '65+', edu: ALL } as Group));
    expect(parts).toHaveLength(6);
    expect(parts.reduce((sum, g) => sum + readGroup(v, g).residents, 0)).toBe(whole.residents);
    expect(readGroup(v, everyone).parties.map(p => p.share)).toEqual(readGroup(v, everyone).parties.map(p => p.place));
  });

  it('gives a district wider margins than the country, and none to its whole population', () => {
    const g: Group = { sex: 'women', band: '45-54', edu: 'tertiary' };
    const width = (r: ReturnType<typeof readGroup>, list: string) => { const p = r.parties.find(x => x.list === list)!; return p.high - p.low; };
    // Setúbal has the country's shape, so its shares are close and only the margins differ.
    for (const list of ['AD', 'PS', 'CH', 'IL']) expect(width(readGroup(v, g, 'Setúbal'), list)).toBeGreaterThan(width(readGroup(v, g), list));
    const older = { sex: ALL, band: '45-54', edu: ALL } as Group;
    expect(width(readGroup(v, older, 'Setúbal'), 'PS')).toBeLessThan(width(readGroup(v, g, 'Setúbal'), 'PS'));
    const exact = structuredClone(data);
    exact.precision!.low[0] = OPTIONS.map(o => 100 * (readGroup(v, everyone).parties.find(p => p.list === o)?.share ?? 0));
    exact.precision!.high[0] = exact.precision!.low[0];
    expect(width(readGroup(voterGroups(exact)!, everyone, 'Setúbal'), 'PS')).toBeCloseTo(0, 6);
  });

  it('asks more of a lead than two margins taken apart would', () => {
    const at = (share: number) => ({ share, low: share - 0.02, high: share + 0.02 });
    // Apart, three points are 1.74 standard deviations, 96 in 100; votes that one gains the other loses.
    expect(leadChance(at(0.3), at(0.27))).toBeCloseTo(0.93, 2);
    expect(leadChance(at(0.3), at(0.27))).toBeLessThan(CLEAR);
    expect(leadChance(at(0.27), at(0.3))).toBeCloseTo(1 - leadChance(at(0.3), at(0.27)), 10);
    expect(leadChance(at(0.3), at(0.3))).toBeCloseTo(0.5, 4);
    expect(leadChance(at(0.35), at(0.27))).toBeGreaterThan(CLEAR);
  });

  it('gives JPP a line only where it stood, with the widest margin of its size', () => {
    const g: Group = { sex: 'women', band: '45-54', edu: 'tertiary' };
    const there = readGroup(v, g, 'Madeira');
    expect(there.parties.some(p => p.list === 'JPP')).toBe(true);
    expect(readGroup(v, g, 'Setúbal').parties.some(p => p.list === 'JPP')).toBe(false);
    for (const p of there.parties) expect(p.low <= p.share && p.share <= p.high).toBe(true);
    const relative = (list: string) => { const p = there.parties.find(x => x.list === list)!; return (p.high - p.low) / p.share; };
    expect(relative('JPP')).toBeGreaterThan(relative('PS'));
  });

  it('draws a hundred votes that keep the order and add up', () => {
    for (const g of [...smallestGroups(v), everyone]) for (const place of v.places) {
      const hundred = hundredVotes(readGroup(v, g, place));
      expect(hundred.reduce((sum, h) => sum + h.n, 0)).toBe(100);
      expect(hundred.at(-1)!.list).toBe(REST);
    }
    expect(scaleTop(v)).toBeGreaterThanOrEqual(0.5);
  });

  it('says where the votes come from, everyone first and who stayed at home last', () => {
    const rows = electorates(v);
    expect(rows.map(r => r.list)).toEqual([ALL, ...PARTIES, 'ABS']);
    for (const r of rows) expect(r.parts.slice(0, BANDS.length).reduce((sum, p) => sum + p.share, 0)).toBeCloseTo(1, 10);
    const women = (list: string) => rows.find(r => r.list === list)!.parts[BANDS.length].share;
    expect(women('BE')).toBeCloseTo(2 / 3, 10);
    expect(women('PS')).toBeCloseTo(1 / 2, 10);
  });

  it('writes the chosen group in the address and reads it back', () => {
    const g: Group = { sex: 'women', band: '65+', edu: 'tertiary' };
    expect(readGroupHash(groupHash(g, 'Setúbal'), v)).toEqual({ group: g, place: 'Setúbal' });
    expect(readGroupHash(groupHash(everyone, COUNTRY), v)).toEqual({ group: everyone, place: COUNTRY });
    for (const bad of ['', '#g=women.65+.tertiary', '#g=women.65%2B.tertiary.Lisboa', '#g=x.65%2B.tertiary.Guarda', '#g=%.a.b.c']) expect(readGroupHash(bad, v)).toBeNull();
  });
});

describe('its words', () => {
  it('counts citizens, not residents, and says so for everyone together', () => {
    const all = readGroup(v, everyone);
    all.away = { ...all.away, low: all.away.share, high: all.away.share }; // the official result has no margin
    expect(awayWords(all, COUNTRY, 'pt')).toMatch(/^Em cada 100 cidadãos portugueses com 18 ou mais anos, \d+ não votaram\.$/);
    expect(placeWords('Lisboa', 'en')).toBe('in the Lisbon district');
  });

  it('says which ages other parties than the winner led', () => {
    expect(ageRuns(v).map(r => `${r.list} ${r.from} ${r.to}`)).toEqual(['AD 18-24 18-24', 'CH 25-34 35-44', 'AD 45-54 65+']);
    expect(pageTitle(v, 'pt')).toBe('O Chega ganhou entre os eleitores dos 25 aos 44 anos');
    expect(pageTitle(v, 'en')).toBe('Chega won among voters aged 25 to 44');
    expect(pageLede(v, 'pt')).toBe('A AD, que venceu as eleições de 2025, ficou à frente entre os 18 e os 24 anos e a partir dos 45 anos. Escolhe um grupo para ver como votou.');
  });

  it('never calls a lead within the margin a win', () => {
    const near = structuredClone(data);
    near.precision!.first = near.precision!.first.map(row => row.map(x => Math.min(x, 0.8)));
    const w = voterGroups(near)!;
    expect(pageTitle(w, 'pt')).toBe('Quem votou em quem nas legislativas de 2025');
    expect(pageLede(w, 'pt')).toMatch(/^A diferença está dentro da margem entre os 18 e os 24 anos \(AD e PS\), entre os 25 e os 44 anos \(Chega e AD\) e /);
    expect(groupFinding(readGroup(w, { sex: ALL, band: '25-34', edu: ALL } as Group), 'pt')).toMatch(/A diferença está dentro da margem\.$/);
    expect(gridTitle(w, COUNTRY, 'en')).toBe('Who led in each group');
  });

  it('heads the grid with its largest block, the winner’s own last', () => {
    expect(gridTitle(v, COUNTRY, 'pt')).toBe('A AD ficou à frente em todos os grupos com curso superior');
    const young = structuredClone(data);
    // Without graduates' lead for AD, Chega's four groups on each side are the largest block left.
    young.precision!.first = young.precision!.first.map(row => row.map((x, p) => (PARTIES[p] === 'AD' ? Math.min(x, 0.8) : x)));
    const w = voterGroups(young)!;
    expect(gridTitle(w, COUNTRY, 'pt')).toBe('O Chega ficou à frente em todos os grupos entre os 25 e os 44 anos sem curso superior');
    expect(gridTitle(w, COUNTRY, 'en')).toBe('Chega led in every group aged 25 to 44 without a degree');
    expect(gridTitle(v, 'Guarda', 'pt')).toMatch(/^No distrito da Guarda, a AD ficou à frente/);
  });

  it('names groups and places in both languages', () => {
    expect(groupName({ sex: 'women', band: '25-34', edu: 'tertiary' }, 'pt')).toBe('Mulheres de 25 a 34 anos com curso superior');
    expect(groupName(everyone, 'en')).toBe('Men and women');
    expect(bandWords('65+', 'pt')).toBe('com 65 ou mais anos');
    expect(placeWords('Setúbal', 'pt')).toBe('no distrito de Setúbal');
    expect(placeWords('Madeira', 'en')).toBe('in Madeira');
    expect(electorateTitle(v, 'pt')).toMatch(/^Em cada 100 votos do (PS|Chega), \d+ vieram de pessoas /);
    expect(awayWords(readGroup(v, { sex: ALL, band: '25-34', edu: ALL } as Group), COUNTRY, 'pt')).toMatch(/^Neste grupo, \d+ em cada 100 pessoas não votaram \(\d+ a \d+\)\. No país foram \d+\.$/);
  });
});
