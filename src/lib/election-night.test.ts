import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  afterAnswer, afterFailure, liveAge, mapParty, countedText, firstSentence, heldSentence, keepSilence, leadRange, leadText, lisbonTime, liveProblems, liveTitle, mostSurprising, needlePairs, needleReading, NIGHT_ROWS, NIGHTS, nightClock, nightFinding, nightProblems, nightReference, nightRows, nightTitle, NO_NIGHT, onNight, parishAt, parishReadout, surpriseSentence, surpriseTally,
  type LiveNight, type NightLead, type NightMoment, type NightParishes, type NightReplay,
} from './election-night';

const read = <T,>(name: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/data/elections/election-night', name), 'utf8')) as T;
const party = (share: number, first = 0, count?: number) => ({ share, low: share - 0.01, high: share + 0.01, seats: Math.round(share * 100), seatsLow: 0, seatsHigh: 100, first, second: 0, majority: 0, ...(count == null ? {} : { count, expected: count }) });
/** A pair's lead as the files hold it, here straight from the two shares. */
const lead = (parties: NightMoment['parties'], left: string, right: string) => {
  const by = (parties[right].share - parties[left].share) * 100;
  const row: NightLead = [by - 2, by, by + 2, by > 0 ? 0.9 : 0.1];
  return { votes: row, seats: row };
};
const moment = (at: number, parties: NightMoment['parties']): NightMoment => ({
  at, parishes: at * 100, parties, sizes: [],
  lead: { 'PS-AD': lead(parties, 'PS', 'AD'), 'PS-CH': lead(parties, 'PS', 'CH'), 'AD-CH': lead(parties, 'AD', 'CH') },
});
const night: NightReplay = {
  election: '2025-05-18', previous: '2024-03-10', parishes: 100, seats: 100, order: 'simulated',
  result: { AD: { share: 0.33, seats: 33 }, PS: { share: 0.24, seats: 24 }, CH: { share: 0.43, seats: 43 } },
  moments: [
    moment(0, { AD: party(0.31, 0.2), PS: party(0.26, 0.1), CH: party(0.43, 0.7) }),
    moment(0.01, { AD: party(0.34, 0, 0.43), PS: party(0.24, 0, 0.25), CH: party(0.42, 1, 0.32) }),
    moment(1, { AD: party(0.33, 0, 0.33), PS: party(0.24, 0, 0.24), CH: party(0.43, 1, 0.43) }),
  ],
};
/** The same night with every row of the table, as a live file has them. */
const wholeNight: NightReplay = {
  ...night,
  moments: night.moments.map(m => ({
    ...m,
    parties: { ...Object.fromEntries(NIGHT_ROWS.map(p => [p, { share: 0, low: 0, high: 0, seats: 0, seatsLow: 0, seatsHigh: 0, first: 0, second: 0, majority: 0, count: 0, expected: 0 }])), ...m.parties },
  })),
};
/** Three parishes in a row: two counted, one still out. */
const parishes: NightParishes = {
  frame: [30, 10], unit: 0.1, parties: ['CH'], code: ['1', '2', '3'], name: ['Um', 'Dois', 'Três'], district: ['Évora'], in: [0, 0, 0],
  x: [5, 15, 25], y: [5, 5, 5], order: [0, 1, 2], votes: [100, 300, 10000], share: { CH: [200, 300, 250] }, surprise: { CH: [40, -20, 90] },
};

describe('the replayed night', () => {
  it('states the leading party the count misjudged most', () => {
    const finding = nightFinding(night, 0.01)!;
    expect(finding.party).toBe('CH');
    expect(nightTitle(finding, 'pt')).toBe('Com 1% dos votos apurados, a contagem dava 32% ao Chega. A projeção apontava para 42% e o resultado foi 43%');
    expect(nightTitle(finding, 'en')).toBe('With 1% of the vote in, the count put Chega on 32%. The projection pointed to 42% and the result was 43%');
    expect(nightFinding(night, 0)).toBeNull();
  });

  it('says who comes first and never claims certainty', () => {
    expect(firstSentence(night.moments[0], 'pt')).toBe('O Chega elege mais deputados em 70 de cada 100 resultados possíveis, e a AD em 20.');
    expect(firstSentence(night.moments[0], 'en')).toBe('Chega wins the most seats in 70 out of 100 possible results, and AD in 20.');
    expect(firstSentence(night.moments[1], 'pt')).toBe('O Chega elege mais deputados em mais de 99 de cada 100 resultados possíveis.');
    expect(firstSentence(night.moments[2], 'pt')).toBe('Com todos os votos apurados, foi o Chega quem elegeu mais deputados, 43.');
  });

  it('prints the share counted, and the time where it is known', () => {
    expect([0, 0.002, 0.01, 0.5, 1].map(at => countedText(at, 'pt'))).toEqual(['0%', '0,2%', '1%', '50%', '100%']);
    expect([-1, 0, 0.25, 1, 2].map(onNight)).toEqual([0, 0, 0.25, 1, 1]);
    expect([nightClock({ time: '20:10' }, 'pt'), nightClock({ time: '20:10' }, 'en'), nightClock({}, 'pt')]).toEqual(['20h10', '20:10', null]);
  });

  it('reads surprises from the counted parishes only', () => {
    expect(surpriseTally(parishes, 'CH', 2)).toEqual({ above: 1, of: 2, points: (40 * 100 - 20 * 300) / 400 / 10 });
    expect(surpriseSentence(parishes, 'CH', 2, 'pt')).toBe('O Chega ficou acima do esperado em 1 das 2 freguesias apuradas. No conjunto, fica 0,5 pontos abaixo do previsto.');
    expect(surpriseSentence(parishes, 'CH', 0, 'pt')).toBe('Ainda não há freguesias apuradas.');
    expect(parishReadout(parishes, 0, 'CH', 'pt')).toBe('20,0% do Chega, esperavam-se 16,0%');
    const two: NightParishes = { ...parishes, parties: ['CH', 'AD'], share: { ...parishes.share, AD: [100, 100, 100] }, surprise: { CH: [40, -20, 1], AD: [-30, -30, -30] } };
    expect(mostSurprising(two)).toBe('AD');
    expect(surpriseSentence(two, 'AD', 2, 'pt', { AD: 'PSD+CDS' })).toBe('PSD+CDS ficou acima do esperado em 0 das 2 freguesias apuradas. No conjunto, fica 3,0 pontos abaixo do previsto.');
  });

  it('keeps the map on a party its file has', () => {
    expect([mapParty(parishes, 'CH'), mapParty(parishes, 'L'), mapParty(parishes, null), mapParty(null, 'L'), mapParty(null, null)]).toEqual(['CH', 'CH', 'CH', 'L', '']);
  });

  it('finds the square under a tap', () => {
    expect(parishAt(parishes, 15.5, 5.5, 2)).toBe(1);
    expect(parishAt(parishes, 10, 5, 2)).toBe(-1);
    expect(parishAt(parishes, 19.5, 5, 2)).toBe(2);
  });

  it('refuses a night whose seats or order do not hold', () => {
    expect(nightProblems(night)).toEqual([]);
    expect(nightProblems({ ...night, moments: [night.moments[1], night.moments[0]] }).length).toBeGreaterThan(0);
    expect(nightProblems({ ...night, seats: 99 }).length).toBeGreaterThan(0);
  });
});

describe('a night under way', () => {
  const night = wholeNight;
  const last = Object.fromEntries(NIGHT_ROWS.map(p => [p, { share: 0.1, seats: 10 }]));
  const under = (more: Partial<LiveNight> = {}): LiveNight => ({
    ...night, result: undefined, order: 'live', last, absent: [], opens: '2029-10-07T20:00:00+01:00', updated: '2029-10-07T20:21:10+00:00', held: [], moments: night.moments.slice(0, 2), ...more,
  });

  it('is not shown when it would open before the last polls close', () => {
    const early = (opens: string) => liveProblems(under({ election: '2029-10-07', opens })).filter(problem => problem.includes('polls close'));
    expect(early('2029-10-07T20:00:00+01:00')).toEqual([]);
    expect(early('2029-10-07T19:00:00+01:00')).toHaveLength(1);
    expect(early('2029-10-07T20:00:00+02:00')).toHaveLength(1);
  });
  it('says when it opens, then what the projection says now', () => {
    expect(liveTitle(under({ moments: [] }), 'pt')).toBe('A projeção começa a 7 de outubro, às 20h00, quando fecham as últimas urnas');
    expect(liveTitle(under({ moments: night.moments.slice(0, 1) }), 'pt')).toBe('As urnas fecharam. As sondagens dão 43 deputados ao Chega, 31 à AD e 26 ao PS');
    expect(liveTitle(under(), 'pt')).toBe('Com 1% dos votos apurados, a projeção dá 42 deputados ao Chega, 34 à AD e 24 ao PS');
    expect(liveTitle(under(), 'en')).toBe('With 1% of the vote in, the projection gives Chega 42 seats, AD 34 and PS 24');
    expect(liveTitle(under({ moments: night.moments, names: { AD: 'PSD+CDS' } }), 'pt')).toBe('Com todas as freguesias apuradas, o resultado dá 43 deputados ao Chega, 33 a PSD+CDS e 24 ao PS');
  });

  it('gives times on the clock of mainland Portugal, summer and winter', () => {
    expect([lisbonTime('2029-10-07T20:21:10+00:00', 'pt'), lisbonTime('2027-01-31T20:21:10+00:00', 'en')]).toEqual(['21h21', '20:21']);
  });

  it('is read against the election before, and leaves out a party inside another’s list', () => {
    expect(nightReference(night).by).toBe('result');
    expect(nightReference(under())).toEqual({ by: 'previous', outcome: last });
    expect(nightRows(under({ absent: ['IL'] }))).toEqual(NIGHT_ROWS.filter(p => p !== 'IL'));
    expect(nightRows(night)).toEqual(NIGHT_ROWS);
  });

  it('names the parishes that wait to be confirmed, the first five of them', () => {
    const held = (n: number) => under({ held: Array.from({ length: n }, (_, k) => ({ parish: `P${k}, Fafe`, why: 'unlike' as const })) });
    expect(heldSentence(held(0), 'pt')).toBeNull();
    expect(heldSentence(held(1), 'pt')).toBe('Deixámos P0 (Fafe) de fora da projeção. Os números desta freguesia não parecem certos e aguardam confirmação.');
    expect(heldSentence(held(7), 'en')).toBe('We have left 7 parishes out of the projection for now because their figures do not look right and await confirmation. Those held back are P0 (Fafe), P1 (Fafe), P2 (Fafe), P3 (Fafe), P4 (Fafe) and 2 more.');
  });

  it('is refused when it is another file, or its figures do not hold', () => {
    expect(liveProblems(under())).toEqual([]);
    expect(liveProblems(under({ moments: [] }))).toEqual([]);
    expect(liveProblems(night as LiveNight)).toEqual(['this is not a live night']);
    expect(liveProblems(under({ last: {} }))).toHaveLength(1);
    expect(liveProblems(under({ seats: 99 })).length).toBeGreaterThan(0);
    expect(liveProblems(under({ updated: '' }))).toHaveLength(1);
    // Left on the host by a rehearsal of another vote.
    expect(liveProblems(under(), '2025-05-18')).toEqual([]);
    expect(liveProblems(under(), '2029-10-07')).toEqual(['it is about the vote of 2025-05-18']);
    const [first] = structuredClone(night.moments);
    delete first.lead['PS-CH'];
    expect(liveProblems(under({ moments: [first] }))).toHaveLength(1);
  });
  it('does not stop for a figure a hair outside its own margin, which a past night may not have', () => {
    // 2019 at 22:00: nearly every draw had PS 24 seats ahead, and the mean of them all was 24.1.
    const moments = structuredClone(night.moments);
    moments[1].lead['PS-AD'].seats = [-24, -24.1, -24, 0];
    expect(liveProblems(under({ moments: moments.slice(0, 2) }))).toEqual([]);
    expect(nightProblems({ ...night, moments })).toEqual([`moment ${moments[1].at}: a figure outside its own margin`]);
  });

  it('shows nothing before the polls close, by the file’s clock or by the reader’s', () => {
    const after = Date.parse('2029-10-07T20:30:00+01:00');
    expect(keepSilence(under(), after + 3_600_000).moments).toHaveLength(2);
    expect(keepSilence(under(), after - 3_600_000).moments).toEqual([]);
    // Left over from a rehearsal in the week before.
    expect(keepSilence(under({ updated: '2029-10-03T21:00:00+01:00' }), after).moments).toEqual([]);
  });

  describe('as its server answers', () => {
    const now = Date.parse('2029-10-07T21:30:00+00:00');
    const answer = (more: Partial<LiveNight> = {}) => JSON.stringify(under(more));
    const first = afterAnswer(NO_NIGHT, answer(), now);

    it('moves on with each new file and leaves the page alone while nothing changes', () => {
      expect(first.night?.moments).toHaveLength(2);
      expect(afterAnswer(first, answer(), now)).toBe(first);
      const next = afterAnswer(first, answer({ updated: '2029-10-07T20:22:10+00:00', moments: night.moments }), now);
      expect(next.night?.moments).toHaveLength(3);
    });

    it('keeps the last good file through failures, says so at the second in a row, and stops saying so at the next answer', () => {
      const once = afterFailure(first);
      expect(once).toEqual({ ...first, missed: 1 });
      expect(afterAnswer(once, answer(), now)).toEqual(first);
      const lost = afterFailure(once);
      expect(lost).toEqual({ ...first, missed: 2, lost: true });
      expect(afterFailure(lost)).toBe(lost);
      expect(afterAnswer(lost, answer(), now)).toEqual(first);
      // With nothing on the page yet, the first failure is worth saying.
      expect(afterFailure(NO_NIGHT)).toEqual({ ...NO_NIGHT, missed: 1, lost: true });
    });

    it('refuses an answer it cannot show, with the reason', () => {
      expect(() => afterAnswer(first, '<html>', now)).toThrow();
      expect(() => afterAnswer(first, answer({ seats: 99 }), now)).toThrow('seats do not add up');
      expect(() => afterAnswer(NO_NIGHT, answer(), now, '2029-10-07')).toThrow('about the vote of 2025-05-18');
    });

    it('takes two moments on the same place of the axis, at the start of the night and at its end', () => {
      const [polls, , all] = night.moments;
      const few = { ...night.moments[1], at: 0, parishes: 1 };
      expect(afterAnswer(NO_NIGHT, answer({ moments: [polls, few] }), now).night?.moments).toEqual([polls]);
      const late = { ...all, parishes: 101 };
      const end = afterAnswer(first, answer({ updated: '2029-10-08T00:52:00+00:00', moments: [polls, night.moments[1], all, late] }), now);
      expect(end.night?.moments).toEqual([polls, night.moments[1], late]);
    });

    it('says when the count stopped moving, though its server still answers', () => {
      const at = (iso: string) => Date.parse(iso);
      const fresh = afterAnswer(NO_NIGHT, answer(), at('2029-10-07T20:25:00+00:00'));
      expect(liveAge(fresh, 'pt')).toBe('Números das 21h21, hora de Lisboa.');
      const late = afterAnswer(fresh, answer(), at('2029-10-07T22:30:00+00:00'));
      expect(late.quiet).toBe(true);
      expect(liveAge(late, 'pt')).toBe('Os números não mudam desde as 21h21, hora de Lisboa. Podem estar atrasados.');
      expect(afterAnswer(late, answer(), at('2029-10-07T22:31:00+00:00'))).toBe(late);
      expect(afterAnswer(late, answer({ updated: '2029-10-07T22:31:00+00:00' }), at('2029-10-07T22:32:00+00:00')).quiet).toBe(false);
      // Every parish is in: there is nothing left to wait for.
      expect(afterAnswer(NO_NIGHT, answer({ moments: night.moments }), at('2029-10-08T09:00:00+00:00')).quiet).toBe(false);
      expect(liveAge(NO_NIGHT, 'en')).toBeNull();
    });

    it('refuses a moment without a party or a figure that the page draws', () => {
      const without = (cut: (m: NightMoment) => void) => { const moments = structuredClone(under().moments); cut(moments[1]); return () => afterAnswer(first, answer({ moments, updated: '2029-10-07T20:40:00+00:00' }), now); };
      expect(without(m => { delete m.parties.PAN; })).toThrow('lacks a party');
      expect(without(m => { m.parties.AD.first = null as unknown as number; })).toThrow('lacks a party');
      expect(without(m => { delete (m as Partial<NightMoment>).sizes; })).toThrow('lacks a party');
      expect(() => afterAnswer(first, answer({ held: undefined }), now)).toThrow('not whole');
    });

    it('does not go back to an older copy', () => {
      const older = afterAnswer(afterFailure(first), answer({ updated: '2029-10-07T20:20:10+00:00', moments: night.moments.slice(0, 1) }), now);
      expect(older.night).toBe(first.night);
      expect(older.lost).toBe(false);
      expect(afterAnswer(older, answer(), now).night?.moments).toHaveLength(2);
    });

    it('goes on when the official clock, which was ahead, is put right', () => {
      const ahead = afterAnswer(NO_NIGHT, answer({ updated: '2029-10-07T21:30:00+00:00' }), now);
      const right = answer({ updated: '2029-10-07T20:35:00+00:00', moments: night.moments });
      expect(afterAnswer(ahead, right, now).night?.moments).toHaveLength(night.moments.length);
    });

    it('reads a file kept silent again once it is time', () => {
      const early = answer({ updated: '2029-10-07T19:00:30+00:00' });
      const silent = afterAnswer(NO_NIGHT, early, Date.parse('2029-10-07T18:59:50+00:00'));
      expect(silent.night?.moments).toEqual([]);
      expect(afterAnswer(silent, early, Date.parse('2029-10-07T19:00:40+00:00')).night?.moments).toHaveLength(2);
    });
  });
});

describe('the needle', () => {
  /** Chances of coming first and seats of PS, AD and CH, moment by moment. */
  const pairs = (rows: [ps: number[], ad: number[], ch: number[]][]) => needlePairs(rows.map(([ps, ad, ch], i) => {
    const row = ([first, seats]: number[]) => ({ ...party(0.3, first), seats });
    return moment(i / rows.length, { PS: row(ps), AD: row(ad), CH: row(ch) });
  })).map(p => p.join('-'));

  it('stands between the two parties likeliest to win, left to right as they sit in parliament', () => {
    expect(needlePairs(night.moments)[0]).toEqual(['AD', 'CH']);
    expect(pairs([[[0.2, 70], [0.8, 85], [0, 50]]])).toEqual(['PS-AD']);
  });

  it('changes sides only when the third party is clearly ahead of one of the two', () => {
    // Nobody but AD can still win: the order of the other two is read from their seats.
    expect(pairs([
      [[0.2, 70], [0.8, 85], [0, 50]],
      [[0, 58], [1, 88], [0, 60]],
      [[0, 58], [1, 88], [0, 62]],
      [[0, 60], [1, 88], [0, 61]],
      [[0.3, 74], [0.4, 78], [0.33, 75]],
      [[0.25, 74], [0.4, 78], [0.35, 75]],
    ])).toEqual(['PS-AD', 'PS-AD', 'AD-CH', 'AD-CH', 'AD-CH', 'AD-CH']);
  });

  it('reads the lead, its margin and the count', () => {
    const reading = needleReading(night.moments[1], ['AD', 'CH'], 'votes');
    expect(reading.mid).toBeCloseTo(8);
    expect(reading.count).toBeCloseTo(-11);
    expect(needleReading(night.moments[0], ['AD', 'CH'], 'votes').count).toBeNull();
    expect(needleReading(night.moments[1], ['AD', 'CH'], 'seats').count).toBeNull();
  });

  it('says who leads, by how much and between what', () => {
    const say = (low: number, mid: number, high: number, locale: 'pt' | 'en' = 'pt', view: 'votes' | 'seats' = 'votes') => [
      leadText(mid, ['PS', 'AD'], view, locale), leadRange({ low, mid, high, chance: 0.5, count: null }, ['PS', 'AD'], view, locale),
    ];
    expect(say(6.4, 8.7, 11)).toEqual(['AD +8,7', 'entre 6,4 e 11,0']);
    expect(say(-7.2, -4.7, -2.1)).toEqual(['PS +4,7', 'entre 2,1 e 7,2']);
    expect(say(-1, 0.4, 1.8)).toEqual(['AD +0,4', 'entre PS +1,0 e AD +1,8']);
    expect(say(-1, 0.02, 1.1, 'en')).toEqual(['Tie', 'between PS +1.0 and AD +1.1']);
    expect(say(12, 24, 37, 'pt', 'seats')).toEqual(['AD +24', 'entre 12 e 37']);
  });
});

describe.each(NIGHTS)('the published files of %i', year => {
  const replay = read<NightReplay>(`replay-${year}.json`);
  const map = read<NightParishes>(`replay-${year}-parishes.json`);

  it('pass the page’s own checks', () => {
    expect(nightProblems(replay)).toEqual([]);
    expect(needlePairs(replay.moments)).toHaveLength(replay.moments.length);
  });

  it('name the time of every moment of a night whose timing is known, and of no other', () => {
    expect(replay.moments.filter(m => m.at > 0).every(m => Boolean(m.time) === (replay.order === 'clock'))).toBe(true);
  });

  it('keep every parish inside the drawing, in one order of publication', () => {
    expect(map.code).toHaveLength(replay.parishes);
    expect([...map.order].sort((a, b) => a - b)).toEqual(map.order.map((_, i) => i));
    const outside = map.x.filter((x, i) => {
      const half = (map.unit * Math.sqrt(map.votes[i])) / 2 - 0.1;
      return x - half < 0 || map.y[i] - half < 0 || x + half > map.frame[0] || map.y[i] + half > map.frame[1];
    });
    expect(outside).toEqual([]);
  });
});
