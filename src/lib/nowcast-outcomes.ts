/**
 * The homepage's hundred: the live nowcast's seat draws as one hundred possible results,
 * each a whole parliament, in the proportions the draws have. The selection runs at build
 * time; the sentences are shared with the client component that shows one result at a time.
 *
 * The count of each colour is the published chance of first place, rounded as the Deputados
 * page prints it ("46%" there is 46 of the hundred here). Only when the rounded chances pass
 * a hundred does the leader give up the extra one.
 */
import { quantileSorted, type SeatDraw } from '@/lib/election-aggregates';
import { Art, art, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import { mulberry32 } from '@/lib/population/game';

export const HUNDRED = 100;
/** The runner-up is named in the headline from this many of the hundred. */
export const NAMED_FROM = 5;
const MAJORITY = 116;

export interface HundredOutcomes {
  /** The order of the seats in `outcomes`. */
  parties: string[];
  /** Who comes first and in how many of the hundred, most often first; no party with none. */
  first: Array<{ party: string; count: number }>;
  /** Results where two parties or more share first place. */
  tie: number;
  /** One hundred parliaments, grouped by who comes first (ties last), the widest leads first. */
  outcomes: number[][];
}

const seatsOf = (draw: SeatDraw, party: string) => {
  const value = draw[party];
  return typeof value === 'number' ? value : 0;
};

/** The parties with the most seats: one, or every party that shares first place. */
export function leadersOf(seats: readonly number[]): number[] {
  const most = Math.max(...seats);
  return seats.flatMap((s, i) => (s === most ? [i] : []));
}

/**
 * How many of the hundred each party comes first in: each chance as the site prints it
 * (rounded), with what is left over going to the ties. `tiedDraws` is how many draws end
 * in a tie, so a hundred without ties never shows one.
 */
export function firstPlaceCounts(first: Readonly<Record<string, number>>, tiedDraws: number): { first: Array<{ party: string; count: number }>; tie: number } {
  const counts = Object.entries(first)
    .map(([party, p]) => ({ party, count: Math.round(p * HUNDRED) }))
    .sort((a, b) => b.count - a.count);
  if (counts.length === 0) return { first: [], tie: 0 };
  const rest = HUNDRED - counts.reduce((sum, c) => sum + c.count, 0);
  const tie = Math.max(0, Math.min(rest, tiedDraws));
  counts[0].count += rest - tie;
  return { first: counts.filter(c => c.count > 0), tie };
}

const QUANTILES = [0.05, 0.25, 0.5, 0.75, 0.95];
const TRIES = 1500;

/** Each measured party's spread: five quantiles and the mean, what a chosen hundred must reproduce. */
function spread(rows: ReadonlyArray<readonly number[]>, measured: readonly number[]): number[] {
  return measured.flatMap(k => {
    const sorted = rows.map(r => r[k]).sort((a, b) => a - b);
    return [...QUANTILES.map(q => quantileSorted(sorted, q)), sorted.reduce((a, b) => a + b, 0) / sorted.length];
  });
}

/**
 * One hundred of the draws: the right number for each first place, picked at random within
 * it, and of many such hundreds the one whose seats spread most like the whole set (the
 * quantiles and means of the four largest parties). The seed is fixed, so the same files
 * always give the same hundred.
 */
export function hundredOutcomes(draws: readonly SeatDraw[], parties: readonly string[], first: Readonly<Record<string, number>>): HundredOutcomes | null {
  if (draws.length < HUNDRED) return null;
  const rows = draws.map(d => parties.map(p => seatsOf(d, p)));
  const pools = new Map<string, number[]>();
  rows.forEach((row, i) => {
    const lead = leadersOf(row);
    const key = lead.length === 1 ? parties[lead[0]] : 'tie';
    const pool = pools.get(key);
    if (pool) pool.push(i); else pools.set(key, [i]);
  });
  const counts = firstPlaceCounts(first, pools.get('tie')?.length ?? 0);
  const wanted: Array<[string, number]> = [...counts.first.map((c): [string, number] => [c.party, c.count]), ['tie', counts.tie]];
  if (wanted.some(([key, n]) => n > (pools.get(key)?.length ?? 0))) return null;

  const means = parties.map((_, k) => rows.reduce((sum, r) => sum + r[k], 0));
  const measured = parties.map((_, k) => k).sort((a, b) => means[b] - means[a]).slice(0, 4);
  const target = spread(rows, measured);
  const random = mulberry32(20250518);
  let best: { error: number; groups: number[][] } | null = null;
  for (let t = 0; t < TRIES; t++) {
    const groups = wanted.map(([key, n]) => {
      const pool = pools.get(key) ?? [];
      const picked = new Set<number>();
      while (picked.size < n) picked.add(pool[Math.floor(random() * pool.length)]);
      return [...picked];
    });
    const got = spread(groups.flat().map(i => rows[i]), measured);
    const error = got.reduce((sum, v, i) => sum + Math.abs(v - target[i]), 0);
    if (!best || error < best.error) best = { error, groups };
  }
  const lead = (row: readonly number[]) => {
    const [a, b] = [...row].sort((x, y) => y - x);
    return a - b;
  };
  return {
    parties: [...parties],
    ...counts,
    outcomes: best!.groups.flatMap(group => group.map(i => rows[i]).sort((a, b) => lead(b) - lead(a) || b[measured[0]] - a[measured[0]])),
  };
}

const list = (items: readonly string[], locale: NowcastLocale) => {
  const and = locale === 'pt' ? ' e ' : ' and ';
  return items.length > 1 ? `${items.slice(0, -1).join(', ')}${and}${items.at(-1)}` : items.join('');
};

/** The homepage's headline: who comes first in how many of the hundred. */
export function hundredTitle({ first }: Pick<HundredOutcomes, 'first'>, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const [a, b] = first;
  if (!a) return pt ? 'Cem resultados possíveis' : 'One hundred possible results';
  const level = first.filter(f => f.count === a.count).map(f => partyName(f.party));
  if (a.count === HUNDRED) return pt ? `${Art(a.party)} fica em primeiro nos ${HUNDRED} resultados possíveis` : `${partyName(a.party)} comes first in all ${HUNDRED} possible results`;
  if (level.length > 1) {
    return pt
      ? `${list(level, 'pt')} empatam no topo, com ${a.count} de ${HUNDRED} resultados possíveis cada`
      : `${list(level, 'en')} each come first in ${a.count} of ${HUNDRED} possible results`;
  }
  const lead = pt ? `${Art(a.party)} fica em primeiro em ${a.count} de ${HUNDRED} resultados possíveis` : `${partyName(a.party)} comes first in ${a.count} of ${HUNDRED} possible results`;
  if (!b || b.count < NAMED_FROM) return lead;
  return pt ? `${lead} e ${art(b.party)} em ${b.count}` : `${lead} and ${partyName(b.party)} in ${b.count}`;
}

/** A group without Chega, as a sentence names it. The left's five parties are "a esquerda". */
function groupName(parties: readonly string[], locale: NowcastLocale): string {
  if (parties.length > 2) return locale === 'pt' ? 'a esquerda' : 'the left';
  return list(parties.map(partyName), locale);
}

/**
 * One result in words: who comes first and with how many seats, then who could reach 116
 * without Chega (owner's rule: a sum with Chega is never offered as a government).
 */
export function outcomeWords(seats: readonly number[], parties: readonly string[], groups: ReadonlyArray<readonly string[]>, locale: NowcastLocale): { first: string; majority: string } {
  const pt = locale === 'pt';
  const lead = leadersOf(seats);
  const top = seats[lead[0]];
  const name = parties[lead[0]];
  const first = lead.length > 1
    ? (pt ? `${list(lead.map((k, i) => (i === 0 ? Art(parties[k]) : art(parties[k]))), 'pt')} empatam com ${top}` : `${list(lead.map(k => partyName(parties[k])), 'en')} tie on ${top}`)
    : (pt ? `${Art(name)} fica em primeiro com ${top}` : `${partyName(name)} comes first with ${top}`);
  if (top >= MAJORITY) return { first, majority: pt ? 'Tem maioria absoluta.' : 'That is an outright majority.' };
  const reach = groups
    .map(g => ({ g, total: g.reduce((sum, p) => sum + (seats[parties.indexOf(p)] ?? 0), 0) }))
    .filter(x => x.total >= MAJORITY)
    .sort((x, y) => y.total - x.total)
    .map(x => ({ text: `${groupName(x.g, locale)} (${x.total})`, plural: x.g.length === 2 }));
  if (reach.length === 0) return { first, majority: pt ? 'Sem o Chega, ninguém tem maioria.' : 'Without Chega, nobody has a majority.' };
  if (reach.length === 1) {
    return {
      first,
      majority: pt
        ? `Sem o Chega, só há maioria com ${reach[0].text}.`
        : `Without Chega, only ${reach[0].text} ${reach[0].plural ? 'have' : 'has'} a majority.`,
    };
  }
  const or = pt ? ' ou ' : ' or ';
  const joined = `${reach.slice(0, -1).map(r => r.text).join(', ')}${or}${reach.at(-1)!.text}`;
  return {
    first,
    majority: pt ? `Sem o Chega, há maioria com ${joined}.` : `Without Chega, there is a majority with ${joined}.`,
  };
}

/** One party in the last forecast: the seats we expected and the seats it won. */
export interface RecordRow { party: string; forecast: number; result: number }

/** The three largest parties of a past forecast (mean seats, rounded as its archive page shows them) and what they won. */
export function forecastRecord(draws: readonly SeatDraw[], results: Readonly<Record<string, number>>, shown = 3): RecordRow[] {
  if (draws.length === 0) return [];
  return Object.entries(results)
    .map(([party, result]) => ({ party, result, forecast: Math.round(draws.reduce((sum, d) => sum + seatsOf(d, party), 0) / draws.length) }))
    .sort((a, b) => b.forecast - a.forecast)
    .slice(0, shown);
}

/**
 * What we forecast last time and, beside each figure, what happened, in one sentence
 * (published on the owner's word, 22 December 2026, only beside the live estimate).
 * `before` and `linked` split it at the word that links to the archived forecast.
 */
export function recordWords(rows: readonly RecordRow[], year: string, locale: NowcastLocale): { before: string; linked: string; after: string } | null {
  if (rows.length < 2) return null;
  const pt = locale === 'pt';
  const paraArt = (p: string) => (pt ? `para ${art(p)}` : `for ${partyName(p)}`);
  const said = list(rows.map((r, i) => `${r.forecast}${i === 0 ? (pt ? ' deputados' : ' seats') : ''} ${paraArt(r.party)} (${pt ? 'elegeu' : 'it won'} ${r.result})`), locale);
  return {
    before: pt ? `Em ${year} ` : `In ${year} `,
    linked: pt ? 'prevíamos' : 'we forecast',
    after: ` ${said}.`,
  };
}

/** Seats of the parties outside the table, in the rows' order: "IL 10, Livre 5 e PAN 0". */
export function otherSeats(rows: ReadonlyArray<{ party: string; seats: number }>, locale: NowcastLocale): string {
  return list(rows.map(r => `${partyName(r.party)} ${r.seats}`), locale);
}
