import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { baseVotes, isScenarioHash, presetShares, presetVotes, runScenario, setShare, sharesToVotes, type SimulatorData } from './engine';
import { SEAT_ORDER, inSeatOrder } from './hemicycle';
import { jointKey, listParties } from './lists';
import {
  JOINT_LISTS, NATIONAL_SIZES, TODAY, applyRules, compensate, decodeRules, deputiesByCircle, encodeRules, joinLists, sameRules, withRules, type Rules,
} from './rules';

const data = JSON.parse(readFileSync(path.join(process.cwd(), 'public/data/elections/parliamentary-2025/simulator.json'), 'utf8')) as SimulatorData;
const base = runScenario(data, baseVotes(data));
const total = (seats: Record<string, number>) => Object.values(seats).reduce((a, b) => a + b, 0);
const [rightList] = JOINT_LISTS.right;
const [psLivre, smallLeft, wholeLeft] = JOINT_LISTS.left;

describe('applyRules', () => {
  it('leaves the scenario as it was when no rule changes', () => {
    const r = applyRules(data, base, TODAY);
    expect(r.circles).toEqual(base.circles);
    expect(r.totals).toEqual(base.totals);
    expect(r.compensation).toBeNull();
  });

  // The figures below were worked out apart from this code, in Python, from the same file.
  it('gives 2025 the parliaments of the three national circles proposed in 2024', () => {
    const with30 = { AD: 80, PS: 55, CH: 55, IL: 13, L: 10, CDU: 7, BE: 4, PAN: 3, ADN: 3 };
    const expected: Record<number, Record<string, number>> = {
      10: { AD: 87, PS: 57, CH: 57, IL: 9, L: 7, CDU: 5, BE: 3, PAN: 2, JPP: 1, ADN: 2 },
      30: with30,
      37: with30,
    };
    for (const national of NATIONAL_SIZES) {
      const r = applyRules(data, base, { national, joint: [] });
      expect(r.totals, String(national)).toEqual(expected[national]);
      expect(total(r.compensation!.won)).toBe(national);
      expect(r.circles.reduce((a, c) => a + c.seats, 0) + national).toBe(230);
    }
  });

  it('gives 2025 the parliaments its joint lists would have had, with and without a national circle', () => {
    const cases: Array<[Rules, Record<string, number>]> = [
      [{ national: 0, joint: [rightList] }, { 'AD+IL': 102, PS: 57, CH: 60, L: 5, CDU: 3, BE: 1, PAN: 1, JPP: 1 }],
      [{ national: 0, joint: [psLivre] }, { 'PS+L': 69, AD: 87, CH: 60, IL: 9, CDU: 3, BE: 1, JPP: 1 }],
      [{ national: 0, joint: [smallLeft] }, { 'L+CDU+BE+PAN': 20, AD: 87, PS: 57, CH: 56, IL: 9, JPP: 1 }],
      [{ national: 0, joint: [rightList, wholeLeft] }, { 'AD+IL': 95, 'PS+L+CDU+BE+PAN': 81, CH: 53, JPP: 1 }],
      [{ national: 10, joint: [smallLeft] }, { 'L+CDU+BE+PAN': 24, AD: 82, PS: 55, CH: 54, IL: 12, JPP: 1, ADN: 2 }],
      [{ national: 30, joint: [rightList, wholeLeft] }, { 'AD+IL': 92, 'PS+L+CDU+BE+PAN': 80, CH: 55, ADN: 3 }],
    ];
    for (const [rules, seats] of cases) expect(applyRules(data, base, rules).totals, encodeRules(rules)).toEqual(seats);
  });

  it('never costs a joint list a deputy its parties had apart (a property of D\'Hondt)', () => {
    for (const preset of ['2025', '2024', '2022']) {
      const scenario = runScenario(data, presetVotes(data, preset));
      for (const group of [...JOINT_LISTS.right, ...JOINT_LISTS.left]) {
        const joined = applyRules(data, scenario, { national: 0, joint: [group] }).totals[jointKey(group)];
        expect(joined, `${preset} ${jointKey(group)}`).toBeGreaterThanOrEqual(group.reduce((a, p) => a + (scenario.totals[p] ?? 0), 0));
      }
    }
  });

  it('leaves the emigration alone, under the joint list\'s name', () => {
    const r = applyRules(data, base, { national: 30, joint: [rightList] });
    const abroad = r.circles.filter(c => c.fixed);
    expect(abroad.map(c => c.won)).toEqual([{ 'AD+IL': 1, CH: 1 }, { 'AD+IL': 1, CH: 1 }]);
    expect(abroad.map(c => c.seats)).toEqual([2, 2]);
  });

  it('counts each small list on its own in the national circle, and names the largest', () => {
    // Four times their 2025 vote: ADN elects under its name, the next ones as other lists.
    const scenario = runScenario(data, sharesToVotes(data, setShare(data, presetShares(data, '2025'), data.others, 0.1)));
    const r = applyRules(data, scenario, { national: 30, joint: [] });
    expect(r.compensation!.won.ADN).toBeGreaterThan(3);
    expect(r.compensation!.won[data.others]).toBeGreaterThan(0);
    expect(total(r.totals)).toBe(230);
    expect(Object.keys(r.totals).every(p => SEAT_ORDER.includes(p))).toBe(true);
    // Without a national circle they still elect nobody.
    expect(applyRules(data, scenario, TODAY).totals.ADN).toBeUndefined();
  });

  it('counts the votes that elect nobody', () => {
    // 2025: 567,745 of the 5,820,550 valid votes cast in Portugal.
    expect(applyRules(data, base, TODAY).unrepresented.votes).toBeCloseTo(567745, 3);
    expect(applyRules(data, base, TODAY).unrepresented.share).toBeCloseTo(567745 / 5820550, 10);
    const shares = [0, 10, 30].map(national => applyRules(data, base, { national, joint: [] }).unrepresented.share);
    expect(shares[1]).toBeCloseTo(0.0334, 3);
    expect(shares[2]).toBeCloseTo(0.0151, 3);
  });
});

describe('deputiesByCircle', () => {
  it('gives the official seat map from the registered voters, and takes the national deputies by the same rule', () => {
    const domestic = data.circles.filter(c => !c.fixed);
    expect(deputiesByCircle(data, 0)).toEqual(Object.fromEntries(domestic.map(c => [c.name, c.seats])));
    const left = deputiesByCircle(data, 30);
    expect(total(left)).toBe(196);
    expect([left.Lisboa, left.Porto, left.Portalegre, left.Madeira]).toEqual([42, 34, 2, 5]);
    // No circle gains from having fewer to share.
    for (const c of domestic) expect(left[c.name]).toBeLessThanOrEqual(c.seats);
  });
});

describe('compensate', () => {
  it('counts the deputies already won, and gives a tie to the list with fewer votes', () => {
    // Next quotients: A 100/4 = 25, B 60/2 = 30, C 30/1 = 30. C takes the tie, then B.
    expect(compensate({ A: 100, B: 60, C: 30 }, { A: 3, B: 1 }, 2)).toEqual({ C: 1, B: 1 });
  });

  it('stops when no list has a vote', () => {
    expect(compensate({ A: 0 }, {}, 3)).toEqual({});
  });
});

describe('joinLists', () => {
  it('adds up the parties of a joint list, so a scenario is compared with what they had apart', () => {
    const joined = joinLists(base, [rightList]);
    expect(joined.totals['AD+IL']).toBe(100);
    expect(joined.totals.AD).toBeUndefined();
    expect(total(joined.totals)).toBe(230);
    const lisbon = joined.circles.find(c => c.name === 'Lisboa')!;
    const apart = data.circles.find(c => c.name === 'Lisboa')!;
    expect(lisbon.votes['AD+IL']).toBeCloseTo(apart.votes.AD + apart.votes.IL, 6);
    expect(joinLists(base, [])).toBe(base);
  });

  it('is drawn where its first party sits', () => {
    expect(inSeatOrder({ CH: 60, 'AD+IL': 102, 'PS+L': 69, CDU: 3, OUT: 0 })).toEqual(['CDU', 'PS+L', 'AD+IL', 'CH']);
    expect(listParties('AD+IL')).toEqual(['AD', 'IL']);
  });
});

describe('the rules in the address', () => {
  it('writes nothing for today\'s rules and reads back every one it offers', () => {
    expect(encodeRules(TODAY)).toBe('');
    expect(withRules('#s=AD.30', TODAY)).toBe('#s=AD.30');
    for (const national of [0, ...NATIONAL_SIZES]) {
      for (const right of [null, ...JOINT_LISTS.right]) {
        for (const left of [null, ...JOINT_LISTS.left]) {
          const rules: Rules = { national, joint: [right, left].filter(g => g != null) };
          for (const votes of ['', '#s=AD.30.512~PS.26']) {
            const hash = withRules(votes, rules);
            expect(sameRules(decodeRules(hash), rules), hash).toBe(true);
            if (hash) expect(isScenarioHash(hash)).toBe(true);
          }
        }
      }
    }
    expect(withRules('#s=AD.30', { national: 30, joint: [rightList, psLivre] })).toBe('#s=AD.30&c=30&l=AD.IL~PS.L');
  });

  it('drops what the page does not offer', () => {
    for (const hash of ['', '#mover-votos', '#c=200', '#c=-10', '#c=abc', '#l=AD.CH', '#l=', '#c=&l=~']) expect(decodeRules(hash), hash).toEqual(TODAY);
    // One joint list a side: a party cannot stand on two.
    expect(decodeRules('#l=PS.L~L.CDU.BE.PAN').joint).toEqual([psLivre]);
    expect(isScenarioHash('#mover-votos')).toBe(false);
    expect(isScenarioHash('#c=30')).toBe(true);
  });
});
