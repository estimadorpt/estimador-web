import { describe, expect, it } from 'vitest';
import { counts, drawnParties, facing, historyRows, hundred, leastChanged, mainParts, monthSeries, partyNet, pastNet, pastOrigin, seriesChange, transferProblems, unaskedGroups, type Range3, type TransferRow, type VoteTransfers } from './vote-transfers';
import { flowLabel, historyTitle, leastTitle, monthsTitle, monthText, netTitle, originTitle, placeSentence, transfersCopy, transfersLede, transfersTitle } from './vote-transfers-copy';

// Every figure here is invented.
const r = (v: number, m = 2): Range3 => [v, Math.max(0, v - m), v + m];
const row = (v: Record<string, number>): TransferRow => Object.fromEntries(['AD', 'PS', 'CH', 'OBN'].map(p => [p, r(v[p] ?? 0)]));
const fixture = (over: Partial<VoteTransfers> = {}): VoteTransfers => ({
  schema: 2,
  kind: 'vote-transfers',
  run: { nowcast: 'run', as_of: '2030-01-10', last_poll: '2030-01-05', previous: '2029-10-07', draws: 10, new_voters: 0.1 },
  parties: ['PS', 'AD', 'CH'],
  surveys: [{ house: 'Casa', fieldwork_start: '2029-12-28', fieldwork_end: '2030-01-01' }],
  people: { AD: 900, PS: 800, CH: 700, OBN: 120 },
  to: {
    AD: row({ AD: 60, PS: 25, CH: 10, OBN: 5 }),
    PS: row({ AD: 10, PS: 80, CH: 6, OBN: 4 }),
    CH: row({ AD: 5, PS: 3, CH: 90, OBN: 2 }),
    OBN: row({ AD: 20, PS: 20, CH: 20, OBN: 40 }),
  },
  from: Object.fromEntries(['PS', 'AD', 'CH'].map(p => [p, { ...row({ [p]: 80, OBN: 5 }), ABST: r(15) }])),
  net: [
    { from: 'PS', to: 'AD', points: [-4, -6, -2] },
    { from: 'AD', to: 'CH', points: [1, -1, 3] },
  ],
  if_nobody_forgot: { AD: { AD: 70 }, PS: { PS: 85 }, CH: { CH: 92 } },
  history: [{ from: 2025, to: 2029, again: { AD: row({ AD: 90, PS: 10 }), PS: row({ PS: 90, AD: 10 }), CH: row({ CH: 100 }) }, net: [{ from: 'PS', to: 'AD', votes: [500, 200, 800] }] }],
  ...over,
});
/** The three parties' voters on three dates, AD's falling from `kept` to today's 60. */
const months = (kept = 80, change: Range3 = [60 - kept, 55 - kept, 65 - kept]): VoteTransfers['months'] => {
  const { to } = fixture();
  const series = (first: TransferRow, last: TransferRow) => Object.fromEntries(Object.keys(last).map(c => [c, [first[c], first[c], last[c]]]));
  const still = row({});
  return {
    dates: ['2029-10-20', '2029-11-15', '2030-01-10'],
    to: { AD: series(row({ AD: kept, PS: 95 - kept - 5, CH: 5, OBN: 5 }), to.AD), PS: series(to.PS, to.PS), CH: series(to.CH, to.CH) },
    change: { AD: { AD: change, PS: [15, 8, 22], CH: [5, -1, 11], OBN: [0, -2, 2] }, PS: still, CH: still },
  };
};
const past = (votes: Range3) => fixture({ history: [{ ...fixture().history![0], net: [{ from: 'PS', to: 'AD', votes }] }] });

describe('the vote-transfer file', () => {
  it('passes when it is whole and names what is wrong when it is not', () => {
    expect(transferProblems(fixture())).toEqual([]);
    expect(transferProblems({} as VoteTransfers)).toEqual(['not a schema 2 vote-transfers file']);
    const f = fixture();
    expect(transferProblems({ ...f, to: { ...f.to, AD: row({ AD: 60 }) } })).toEqual(['to: AD adds up to 60.0']);
    expect(transferProblems({ ...f, to: { ...f.to, AD: { ...f.to.AD, PS: [25, 30, 40] } } })[0]).toContain('outside its range');
    expect(transferProblems({ ...f, from: {} })).toHaveLength(3);
    expect(transferProblems({ ...f, surveys: [{ house: 'Casa', fieldwork_start: '2030-01-02', fieldwork_end: '2030-01-01' }] })[0]).toContain('fieldwork date');
    expect(transferProblems({ ...f, people: { ...f.people, CH: 90 } })[0]).toContain('fewer than 100');
    expect(transferProblems({ ...f, to: { ...f.to, ABST: f.to.OBN } })[0]).toContain('fewer than 100 people');
    expect(transferProblems({ ...f, run: { ...f.run, new_voters: undefined as never } })[0]).toContain('new voters');
    expect(transferProblems({ ...f, net: [{ from: 'AD', to: 'PS', points: [NaN, 0, 1] }] })[0]).toContain('net');
    const pair = f.history![0];
    expect(transferProblems({ ...f, history: [{ ...pair, net: undefined as never }] })).toEqual(['2025 to 2029: a balance is missing or outside its range']);
    expect(transferProblems({ ...f, history: [null as never] })).toEqual(['history: a pair without its years']);
    expect(transferProblems({ ...f, history: {} as never })).toEqual(['history: not a list']);
    expect(transferProblems({ ...f, if_nobody_forgot: { AD: { AD: 70 } } })).toEqual(['if_nobody_forgot: a party has no figure']);
  });

  it('checks the months, the least that changed and where past voters came from when they are there', () => {
    const m = months()!;
    const came = Object.fromEntries(['AD', 'PS', 'CH'].map(p => [p, { ...row({ [p]: 60, OBN: 10 }), ABST: r(30) }]));
    const pair = fixture().history![0];
    const whole = fixture({ months: m, least_changed: [{ from: 2025, to: 2029, people: 9.8 }], history: [{ ...pair, came }] });
    whole.run.memory = [30, 20, 45];
    expect(transferProblems(whole)).toEqual([]);
    expect(transferProblems({ ...whole, months: { ...m, dates: ['2029-11-15', '2029-10-20', '2030-01-10'] } })).toEqual(['months: dates missing or out of order']);
    expect(transferProblems({ ...whole, months: { ...m, dates: ['2029-10-20', '2029-11-15', '2030-01-09'] } })).toEqual(["months: the last date is not the estimate's"]);
    expect(transferProblems({ ...whole, months: { ...m, to: { ...m.to, CH: { ...m.to.CH, AD: m.to.CH.AD.slice(1) } } } })).toEqual(['months: a party without a figure for each date']);
    expect(transferProblems({ ...whole, months: { ...m, to: { ...m.to, AD: { ...m.to.AD, AD: [r(50), r(80), r(60)] } } } })).toEqual(['months 2029-10-20: AD adds up to 70.0']);
    expect(transferProblems({ ...whole, months: { ...m, change: { AD: m.change.AD, PS: m.change.PS } } })).toEqual(['months: a change is missing or outside its range']);
    expect(transferProblems({ ...whole, months: null as never })).toEqual(['months: dates missing or out of order']);
    expect(transferProblems({ ...whole, least_changed: [] })[0]).toContain('least_changed');
    expect(transferProblems({ ...whole, least_changed: [{ from: 2025, to: 2029, people: 0.6 }] })[0]).toContain('least_changed'); // would print "at least 0"
    expect(transferProblems({ ...whole, run: { ...whole.run, memory: [30, 40, 45] } })[0]).toContain('forget');
    expect(transferProblems({ ...whole, history: [{ ...pair, came: { AD: came.AD, PS: came.PS } }] })[0]).toContain('where they came from');
  });

  it('names the groups the polls did not reach, which have no row', () => {
    expect(unaskedGroups(fixture())).toEqual(['ABST']);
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
    expect(historyRows(f).rows.find(x => x.from === 'AD' && x.to === 'PS')!.values.at(-1)!.n).toBe(n);
  });

  it('writes a balance from the party that loses', () => {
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

  it('follows the voters of the party that keeps the fewest, ending on the page’s own figures', () => {
    expect(monthSeries(fixture())).toBeNull();
    const file = fixture({ months: months() });
    const { party, lines } = monthSeries(file)!;
    expect(party).toBe('AD');
    expect(lines.map(l => l.to)).toEqual(['AD', 'PS', 'CH']);
    expect(lines.map(l => l.values.at(-1)!.n)).toEqual(['AD', 'PS', 'CH'].map(p => counts(file.to.AD, 'AD')[p].n));
    expect(lines.map(l => seriesChange(l))).toEqual([{ n: -20, clear: true }, { n: 15, clear: true }, { n: 5, clear: false }]);
  });

  it('finds the past voters among whom most had not voted, and rounds the least down', () => {
    expect(pastOrigin(fixture())).toBeNull();
    const pair = fixture().history![0];
    const came = { AD: { ABST: r(12) }, PS: { ABST: r(10) }, CH: { ABST: r(35) } };
    expect(pastOrigin(fixture({ history: [pair, { ...pair, from: 2029, to: 2030, came }] }))).toMatchObject({ party: 'CH', from: 2029, to: 2030 });
    expect(leastChanged(fixture({ least_changed: [{ from: 2025, to: 2029, people: 9.8 }, { from: 2022, to: 2025, people: 14.2 }] })).map(l => [l.from, l.people])).toEqual([[2022, 14], [2025, 9]]);
    expect(leastChanged(fixture())).toEqual([]);
  });
});

describe('the words over the figures', () => {
  it('names the party that keeps the fewest and where the others go', () => {
    for (const locale of ['pt', 'en'] as const) {
      const title = transfersTitle(fixture(), locale);
      for (const part of ['AD', '2029', '60']) expect(title).toContain(part);
      const lede = transfersLede(fixture(), locale);
      for (const part of ['PS', '80', 'Chega', '90']) expect(lede).toContain(part);
      const still = fixture();
      for (const p of ['AD', 'PS', 'CH']) still.to[p] = row({ [p]: 95, OBN: 5 });
      expect(transfersTitle(still, locale)).not.toMatch(/95|100/);
    }
  });

  it('says what the party kept at the first survey only when the change is clear', () => {
    for (const locale of ['pt', 'en'] as const) {
      const first = monthText('2029-10-20', locale);
      const clear = transfersLede(fixture({ months: months() }), locale);
      expect(clear).toContain(first);
      expect(clear).toContain('80');
      expect(transfersLede(fixture({ months: months(62, [-2, -9, 5]) }), locale)).not.toContain(first);
      expect(transfersLede(fixture(), locale)).not.toContain(first);
    }
    expect(monthText('2029-10-20', 'pt')).toBe('outubro de 2029');
    expect(monthText('2029-10-20', 'pt', 'short')).toBe('out. 2029');
  });

  it('names over the months only the parties whose gain is beyond its margin', () => {
    const pt = monthsTitle(fixture({ months: months() }), 'pt');
    expect(pt).toContain('PS');
    expect(pt).toContain('outubro de 2029');
    expect(pt).not.toContain('Chega');
    const both = months()!;
    both.change.AD.CH = [5, 1, 9];
    expect(monthsTitle(fixture({ months: both }), 'en')).toContain('PS and Chega');
    both.change.AD.CH = [5, 0.3, 9]; // the page prints +0
    expect(monthsTitle(fixture({ months: both }), 'en')).not.toContain('Chega');
    const still = monthsTitle(fixture({ months: months(62, [-2, -9, 5]) }), 'pt');
    expect(still).toContain('AD');
    expect(still).not.toMatch(/PS|perd/);
  });

  it('heads the past voters and the least that changed with their own figures', () => {
    const pair = { ...fixture().history![0], came: { CH: { ...row({ CH: 40, OBN: 25 }), ABST: r(35) } } };
    const file = fixture({ history: [pair], least_changed: [{ from: 2022, to: 2025, people: 14.7 }, { from: 2025, to: 2029, people: 9 }] });
    for (const locale of ['pt', 'en'] as const) {
      for (const part of ['Chega', '35', '2025', '2029']) expect(originTitle(file, locale)).toContain(part);
      for (const part of ['14', '2022', '2025']) expect(leastTitle(file, locale)).toContain(part);
    }
  });

  it('claims a loss only when its margin stays clear of zero', () => {
    expect(netTitle(fixture(), 'pt')).toBe('A AD perde votos para o PS');
    const both = fixture({ net: [{ from: 'AD', to: 'PS', points: [4, 2, 6] }, { from: 'AD', to: 'CH', points: [3, 1, 5] }, { from: 'PS', to: 'CH', points: [2, 1, 3] }] });
    expect(netTitle(both, 'pt')).toBe('A AD perde votos para o PS e para o Chega');
    expect(netTitle(both, 'en')).toBe('AD is losing votes to PS and Chega');
    expect(netTitle(fixture({ net: [{ from: 'AD', to: 'PS', points: [1, -1, 3] }] }), 'pt')).not.toContain('AD');
    const printed = fixture({ net: [{ from: 'AD', to: 'PS', points: [4, 2, 6] }, { from: 'AD', to: 'CH', points: [1, 0.04, 2] }] }); // the page prints 0,0
    expect(netTitle(printed, 'pt')).toBe('A AD perde votos para o PS');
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

  it('names an exchange in a município beyond its margin, or none', () => {
    const count = (n: number) => String(n);
    expect(placeSentence([{ from: 'PS', to: 'ABST', votes: [40, 10, 80] }, { from: 'AD', to: 'CH', votes: [90, -5, 200] }], 'pt', count)).toBe('O PS perdeu cerca de 40 votos para a abstenção.');
    expect(placeSentence([{ from: 'ABST', to: 'CH', votes: [40, 10, 80] }], 'pt', count)).toBe('O Chega ganhou cerca de 40 votos à abstenção.');
    expect(placeSentence([{ from: 'AD', to: 'CH', votes: [40, 10, 80] }], 'en', count)).toBe('AD lost about 40 votes to Chega.');
    expect(placeSentence([{ from: 'AD', to: 'CH', votes: [90, -5, 200] }], 'en', count)).not.toMatch(/\d/);
    expect(flowLabel('CH', 'AD', 'pt')).toBe('Do Chega para a AD');
    expect(flowLabel('AD', 'AD', 'en')).toBe('Stayed with AD');
  });

  it('gives the share who misremember and the first month only when the file has them', () => {
    for (const locale of ['pt', 'en'] as const) {
      const copy = transfersCopy(locale);
      expect(copy.memory('2029', [31, 21, 47])).toMatch(/31.*21.*47/);
      expect(copy.memory('2029')).not.toMatch(/\d+ (?:em|in) /);
      expect(copy.how('2029', '2029-10-20').join(' ')).toContain(monthText('2029-10-20', locale));
      expect(copy.how('2029')).toHaveLength(copy.how('2029', '2029-10-20').length - 1);
    }
  });

  it('says how a firm treats its undecided voters only when its polls are used', () => {
    for (const locale of ['pt', 'en']) {
      const undecided = (houses: string[]) => transfersCopy(locale).limits('2029', { n: 3, houses, from: '1', to: '2' }, [], 14)[1];
      expect(undecided(['Aximage', 'Pitagórica'])).toMatch(/Pitagórica.*Aximage/);
      expect(undecided(['Pitagórica'])).not.toMatch(/Aximage/);
      expect(undecided(['Aximage'])).not.toMatch(/Pitagórica/);
      expect(undecided(['Outra'])).toMatch(/^(Um partido perde|A party loses) /);
    }
  });

  it('keeps to the site’s voice in both languages', () => {
    const text = (locale: string) => Object.entries(transfersCopy(locale)).flatMap(([k, v]) => {
      const out = typeof v === 'function' ? (v as (...a: unknown[]) => string | string[])('2029', k === 'limits' ? { n: 3, houses: ['Aximage', 'Pitagórica'], from: '1', to: '2' } : k === 'how' ? '2029-10-20' : ['A', 'B', 'C'], k === 'limits' ? ['CDU', 'BE'] : '1', '2') : v;
      return Array.isArray(out) ? out : [out];
    }).join('\n');
    for (const locale of ['pt', 'en']) expect(text(locale)).not.toMatch(/—|·|undefined|simulaç|você|média das sondagens/i);
    expect(transfersCopy('pt').metaDescription.length).toBeLessThanOrEqual(160);
    expect(transfersCopy('en').metaDescription.length).toBeLessThanOrEqual(160);
  });
});
