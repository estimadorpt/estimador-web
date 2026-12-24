import { describe, expect, it } from 'vitest';
import { counts, drawnParties, facing, historyRows, hundred, mainParts, partyNet, pastNet, transferProblems, type Range3, type TransferRow, type VoteTransfers } from './vote-transfers';
import { flowLabel, historyTitle, netTitle, placeSentence, transfersCopy, transfersLede, transfersTitle } from './vote-transfers-copy';

// Every figure here is invented.
const r = (v: number, m = 2): Range3 => [v, Math.max(0, v - m), v + m];
const row = (v: Record<string, number>): TransferRow => Object.fromEntries(['AD', 'PS', 'CH', 'OBN'].map(p => [p, r(v[p] ?? 0)]));
const fixture = (over: Partial<VoteTransfers> = {}): VoteTransfers => ({
  schema: 1,
  kind: 'vote-transfers',
  run: { nowcast: 'run', as_of: '2030-01-10', last_poll: '2030-01-05', previous: '2029-10-07', draws: 10, forget: { Casa: 0.3 } },
  parties: ['PS', 'AD', 'CH'],
  surveys: [{ house: 'Casa', fieldwork_end: '2030-01-01' }],
  to: {
    AD: row({ AD: 60, PS: 25, CH: 10, OBN: 5 }),
    PS: row({ AD: 10, PS: 80, CH: 6, OBN: 4 }),
    CH: row({ AD: 5, PS: 3, CH: 90, OBN: 2 }),
    OBN: row({ AD: 20, PS: 20, CH: 20, OBN: 40 }),
    ABST: row({ AD: 20, PS: 45, CH: 30, OBN: 5 }),
  },
  from: Object.fromEntries(['PS', 'AD', 'CH'].map(p => [p, { ...row({ [p]: 80, OBN: 5 }), ABST: r(15) }])),
  net: [
    { from: 'ABST', to: 'PS', points: [9, 5, 12] },
    { from: 'PS', to: 'AD', points: [-4, -6, -2] },
    { from: 'AD', to: 'CH', points: [1, -1, 3] },
  ],
  if_nobody_forgot: { AD: { AD: 70 }, PS: { PS: 85 }, CH: { CH: 92 } },
  history: [{ from: 2025, to: 2029, again: { AD: row({ AD: 90, PS: 10 }), PS: row({ PS: 90, AD: 10 }), CH: row({ CH: 100 }) }, net: [{ from: 'PS', to: 'AD', votes: [500, 200, 800] }] }],
  ...over,
});
const past = (votes: Range3) => fixture({ history: [{ ...fixture().history![0], net: [{ from: 'PS', to: 'AD', votes }] }] });

describe('the vote-transfer file', () => {
  it('passes when it is whole and names what is wrong when it is not', () => {
    expect(transferProblems(fixture())).toEqual([]);
    expect(transferProblems({} as VoteTransfers)).toEqual(['not a schema 1 vote-transfers file']);
    const f = fixture();
    expect(transferProblems({ ...f, to: { ...f.to, AD: row({ AD: 60 }) } })).toEqual(['to: AD adds up to 60.0']);
    expect(transferProblems({ ...f, to: { ...f.to, AD: { ...f.to.AD, PS: [25, 30, 40] } } })[0]).toContain('outside its range');
    expect(transferProblems({ ...f, from: {} })).toHaveLength(3);
    expect(transferProblems({ ...f, net: [{ from: 'AD', to: 'PS', points: [NaN, 0, 1] }] })[0]).toContain('net');
    const pair = f.history![0];
    expect(transferProblems({ ...f, history: [{ ...pair, net: undefined as never }] })).toEqual(['2025 to 2029: a balance is missing or outside its range']);
    expect(transferProblems({ ...f, history: [null as never] })).toEqual(['history: a pair without its years']);
    expect(transferProblems({ ...f, history: {} as never })).toEqual(['history: not a list']);
    expect(transferProblems({ ...f, if_nobody_forgot: { AD: { AD: 70 } } })).toEqual(['if_nobody_forgot: a party has no figure']);
  });

  it('draws one hundred whole people, the own party first and the others last', () => {
    const parts = hundred({ OBN: r(5.4), PS: r(33.3), AD: r(28), CH: r(33.3) }, 'AD');
    expect(parts.map(p => p.party)).toEqual(['AD', 'PS', 'CH', 'OBN']);
    expect(parts.reduce((s, p) => s + p.n, 0)).toBe(100);
    const { main, rest } = mainParts(parts);
    expect(main.map(p => p.party)).toEqual(['AD', 'PS', 'CH']);
    expect(main.reduce((s, p) => s + p.n, rest)).toBe(100);
  });

  it('gives one count for a part wherever it is printed', () => {
    const f = fixture();
    f.to.AD = row({ AD: 64.9, PS: 14.5, CH: 9.8, OBN: 10.8 });
    const n = counts(f.to.AD, 'AD').PS.n;
    expect(n).toBe(14); // 14.5 alone would round to 15
    expect(transfersTitle(f, 'pt')).toContain(`${n} escolheriam`.split(' ')[0]);
    expect(historyRows(f).rows.find(x => x.from === 'AD' && x.to === 'PS')!.values.at(-1)!.n).toBe(n);
  });

  it('writes a balance from the party that loses, and keeps abstention apart', () => {
    expect(facing({ from: 'PS', to: 'AD', votes: [-4, -6, 1] })).toEqual({ from: 'AD', to: 'PS', votes: [4, -1, 6] });
    expect(partyNet(fixture()).map(n => [n.from, n.to, n.points[0]])).toEqual([['AD', 'PS', 4], ['AD', 'CH', 1]]);
    expect(pastNet(fixture().history![0], 'AD', 'PS')).toEqual([-500, -800, -200]);
    expect(pastNet(fixture().history![0], 'AD', 'CH')).toBeNull();
  });

  it('puts the party that keeps the fewest first, in the drawing and in the history', () => {
    expect(drawnParties(fixture())).toEqual(['AD', 'PS', 'CH']);
    const { periods, rows } = historyRows(fixture());
    expect(periods).toEqual([[2025, 2029], [2029, null]]);
    expect(rows).toHaveLength(9);
    expect(rows[3]).toMatchObject({ from: 'AD', to: 'PS' });
    expect(rows[3].values.map(v => v.n)).toEqual([10, 25]);
  });
});

describe('the words over the figures', () => {
  it('names the party that keeps the fewest and where the others go', () => {
    for (const locale of ['pt', 'en'] as const) {
      const title = transfersTitle(fixture(), locale);
      for (const part of ['AD', '2029', '60', '25', 'PS']) expect(title).toContain(part);
      const lede = transfersLede(fixture(), locale);
      for (const part of ['PS', '80', 'Chega', '90', '45', '30']) expect(lede).toContain(part);
      const still = fixture();
      for (const p of ['AD', 'PS', 'CH']) still.to[p] = row({ [p]: 95, OBN: 5 });
      expect(transfersTitle(still, locale)).not.toMatch(/95|100/);
    }
  });

  it('claims a loss only when its margin stays clear of zero', () => {
    expect(netTitle(fixture(), 'pt')).toContain('da AD para o PS');
    expect(netTitle(fixture({ net: [{ from: 'AD', to: 'PS', points: [1, -1, 3] }] }), 'pt')).not.toContain('AD');
  });

  it('says the flow turned round, goes on, or neither', () => {
    const turned = historyTitle(fixture(), 'pt');
    const same = historyTitle(past([-500, -800, -200]), 'pt');
    const unclear = historyTitle(past([100, -200, 400]), 'pt');
    expect(turned).toContain('A AD ganhava');
    expect(same).toContain('A AD já perdia');
    expect(unclear).not.toContain('AD');
    expect(historyTitle(fixture({ history: [] }), 'en')).toBe(historyTitle(past([100, -200, 400]), 'en'));
  });

  it('names a município’s largest exchange, or none', () => {
    const count = (n: number) => String(n);
    expect(placeSentence([{ from: 'PS', to: 'ABST', votes: [40, 10, 80] }, { from: 'AD', to: 'CH', votes: [90, -5, 200] }], 'pt', count)).toMatch(/do PS para a abstenção.*40/);
    expect(placeSentence([{ from: 'AD', to: 'CH', votes: [90, -5, 200] }], 'en', count)).not.toMatch(/\d/);
    expect(flowLabel('CH', 'AD', 'pt')).toBe('Do Chega para a AD');
    expect(flowLabel('AD', 'AD', 'en')).toBe('Stayed with AD');
  });

  it('keeps to the site’s voice in both languages', () => {
    const text = (locale: string) => Object.values(transfersCopy(locale)).flatMap(v => {
      const out = typeof v === 'function' ? (v as (...a: unknown[]) => string | string[])('2029', ['A', 'B'], '1', '2') : v;
      return Array.isArray(out) ? out : [out];
    }).join('\n');
    for (const locale of ['pt', 'en']) expect(text(locale)).not.toMatch(/—|·|undefined|simulaç|você|média das sondagens/i);
    expect(transfersCopy('pt').metaDescription.length).toBeLessThanOrEqual(160);
    expect(transfersCopy('en').metaDescription.length).toBeLessThanOrEqual(160);
  });
});
