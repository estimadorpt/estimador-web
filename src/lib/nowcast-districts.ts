/**
 * The live nowcast, district by district, from the two files the page already has:
 * `district_forecast.json` (each party's vote share) and `contested_summary.json` (the
 * district's most frequent allocation against the previous election, and each party's chance
 * of ending above or below its own most frequent count). When the first file also says how often
 * each party reaches each seat, the rows show the seats as `nowcast-seats.ts` places them, and those
 * add up to the national estimate. Pure functions; the Círculos page prints them.
 */
import { Art, art, deArt, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import { ABROAD_CIRCLES, lastPlace, openSeats, SAFE_FROM, type CircleDetails, type PlacedCircle, type PlacedSeat } from '@/lib/nowcast-seats';
import { circleName } from '@/lib/simulator/circle-names';
import { ordinal } from '@/lib/typography';
import type { ContestedSummary, DistrictForecast } from '@/types';

/** A party is named under "em aberto" from one chance in five of a seat more, or a seat fewer. */
export const OPEN_FROM = 0.2;
/** At most this many parties on each of the cell's two lines: Lisboa has seven above one in five. */
export const OPEN_SHOWN = 2;

export interface DistrictRow {
  district: string;
  /** The two parties with the most votes, as fractions of the eight modelled parties' vote. */
  lead: Array<{ party: string; share: number }>;
  /** The most frequent allocation minus the previous election's seats: gains first, largest first. */
  change: Array<{ party: string; delta: number }>;
  /** The parties most likely to end one seat or more above their own most frequent count. */
  oneMore: Array<{ party: string; p: number }>;
  /** And those most likely to end one seat or more below it. */
  oneFewer: Array<{ party: string; p: number }>;
  /** A seat is open here: the row names at least one party under "em aberto", so the page's count and its table agree. */
  inPlay: boolean;
  /** The file's uncertainty score, used only to order the rows. */
  score: number;
}

/** Every district, the least settled first. */
export function districtRows(forecast: readonly DistrictForecast[], contested: ContestedSummary): DistrictRow[] {
  return forecast
    .map(d => {
      const summary = contested.districts[d.district_name];
      const lead = Object.entries(d.probs).sort(([, a], [, b]) => b - a).slice(0, 2).map(([party, share]) => ({ party, share }));
      const change = Object.entries(summary?.delta_previous ?? {})
        .filter(([, delta]) => delta !== 0)
        .map(([party, delta]) => ({ party, delta }))
        .sort((a, b) => b.delta - a.delta);
      const open = (side: 1 | -1) => Object.entries(summary?.parties ?? {})
        .map(([party, steps]) => ({ party, p: Object.entries(steps).reduce((sum, [step, p]) => (Math.sign(Number(step)) === side ? sum + p : sum), 0) }))
        .filter(x => x.p >= OPEN_FROM)
        .sort((a, b) => b.p - a.p)
        .slice(0, OPEN_SHOWN);
      const oneMore = open(1);
      const oneFewer = open(-1);
      return { district: d.district_name, lead, change, oneMore, oneFewer, inPlay: oneMore.length + oneFewer.length > 0, score: summary?.ENSC ?? 0 };
    })
    .sort((a, b) => b.score - a.score || a.district.localeCompare(b.district, 'pt'));
}

/** In how many districts each party gains or loses seats in the most frequent allocation. */
export function districtTally(rows: ReadonlyArray<Pick<DistrictRow, 'change'>>): { gains: Array<[string, number]>; losses: Array<[string, number]> } {
  const count = (pick: (delta: number) => boolean) => {
    const tally = new Map<string, number>();
    for (const row of rows) for (const c of row.change) if (pick(c.delta)) tally.set(c.party, (tally.get(c.party) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return { gains: count(d => d > 0), losses: count(d => d < 0) };
}

/**
 * The party that loses seats in most districts and the one that gains in most, when each does so in
 * at least a quarter of them; else how many districts have a seat in play. The page's h1, or part of
 * its standfirst once the h1 can count the open seats (`openTitle`).
 */
export function districtsTitle(rows: ReadonlyArray<Pick<DistrictRow, 'change' | 'inPlay'>>, locale: NowcastLocale): string {
  const total = rows.length;
  const { gains, losses } = districtTally(rows);
  const floor = Math.max(2, total / 4);
  const lose = losses[0] && losses[0][1] >= floor ? losses[0] : null;
  const gain = gains[0] && gains[0][1] >= floor ? gains[0] : null;
  const pt = locale === 'pt';
  if (lose && gain) {
    return pt
      ? `${Art(lose[0])} perderia deputados em ${lose[1]} dos ${total} círculos e ${lose[0] === gain[0] ? 'ganharia' : `${art(gain[0])} ganharia`} em ${gain[1]}`
      : `${partyName(lose[0])} would lose seats in ${lose[1]} of the ${total} districts and ${lose[0] === gain[0] ? 'gain' : `${partyName(gain[0])} would gain`} in ${gain[1]}`;
  }
  if (lose) return pt ? `${Art(lose[0])} perderia deputados em ${lose[1]} dos ${total} círculos` : `${partyName(lose[0])} would lose seats in ${lose[1]} of the ${total} districts`;
  if (gain) return pt ? `${Art(gain[0])} ganharia deputados em ${gain[1]} dos ${total} círculos` : `${partyName(gain[0])} would gain seats in ${gain[1]} of the ${total} districts`;
  const inPlay = rows.filter(r => r.inPlay).length;
  if (inPlay === 0) return pt ? `Nenhum dos ${total} círculos tem deputados em aberto` : `None of the ${total} districts has an open seat`;
  if (inPlay === 1) return pt ? `Há deputados em aberto em 1 dos ${total} círculos` : `One of the ${total} districts has seats open`;
  return pt ? `Há deputados em aberto em ${inPlay} dos ${total} círculos` : `${inPlay} of the ${total} districts have seats open`;
}

const AT: Record<NowcastLocale, Record<string, string>> = {
  pt: { Porto: 'no Porto', Guarda: 'na Guarda', Madeira: 'na Madeira', Açores: 'nos Açores', Europa: 'na Europa', 'Fora da Europa': 'fora da Europa' },
  en: { Açores: 'in the Azores', 'Fora da Europa': 'outside Europe' },
};
/** "em Lisboa", "no Porto", "nos Açores", "fora da Europa"; "in Lisbon", "in the Azores", "outside Europe". */
export const inCircle = (name: string, locale: NowcastLocale) => AT[locale][name] ?? `${locale === 'pt' ? 'em' : 'in'} ${circleName(name, locale)}`;

/** One party's deputy in a circle: "3.º do Chega", "Chega’s 3rd". */
export const seatName = ({ party, nth }: Pick<PlacedSeat, 'party' | 'nth'>, locale: NowcastLocale) =>
  (locale === 'pt' ? `${ordinal(nth, 'pt')} ${deArt(party)}` : `${partyName(party)}’s ${ordinal(nth, 'en')}`);

/** One line of the list beside the map: a circle at home, how many of its seats are open, what changes since the last election and who disputes the last place. */
export interface CircleLine { name: string; seats: number; open: number; change: Array<{ party: string; delta: number }>; last: [PlacedSeat, PlacedSeat] | null }

/** The 20 circles at home, the ones with most open seats first; between equals, the one with the closest last place. */
export function circleLines(circles: readonly CircleDetails[]): CircleLine[] {
  const gap = (l: CircleLine) => (l.last ? l.last[0].p - l.last[1].p : 1);
  return circles
    .filter(c => !ABROAD_CIRCLES.includes(c.name))
    .map((c): CircleLine => ({
      name: c.name,
      seats: c.seats.length,
      open: openSeats(c).length,
      change: c.parties.map(p => ({ party: p.party, delta: p.seats - p.before })).filter(x => x.delta !== 0).sort((a, b) => b.delta - a.delta),
      last: lastPlace(c)?.between ?? null,
    }))
    .sort((a, b) => b.open - a.open || gap(a) - gap(b) || a.name.localeCompare(b.name, 'pt'));
}

/** How many seats are open, of how many, and in which circles, most first. */
export function openTally(circles: readonly PlacedCircle[]): { seats: number; open: number; where: Array<{ name: string; open: number }> } {
  const where = circles.map(c => ({ name: c.name, open: openSeats(c).length })).filter(c => c.open > 0)
    .sort((a, b) => b.open - a.open || a.name.localeCompare(b.name, 'pt'));
  return { seats: circles.reduce((sum, c) => sum + c.seats.length, 0), open: where.reduce((sum, c) => sum + c.open, 0), where };
}

/** The page's h1 once it can place the seats: how many are open, and the circle or two that hold most of them. */
export function openTitle(circles: readonly PlacedCircle[], locale: NowcastLocale): string {
  const { seats, open, where } = openTally(circles);
  const pt = locale === 'pt';
  if (open === 0) return pt ? `Nenhum dos ${seats} lugares está em aberto` : `None of the ${seats} seats is open`;
  const [a, b] = where;
  if (open === 1) return pt ? `Só um dos ${seats} lugares está em aberto, ${inCircle(a.name, 'pt')}` : `Only one of the ${seats} seats is open, ${inCircle(a.name, 'en')}`;
  const head = pt ? `${open} dos ${seats} lugares estão em aberto` : `${open} of ${seats} seats are open`;
  // A circle is named for having three or more, and the second only when it has more than the third.
  if (a.open < 3) return `${head}${pt ? `, em ${where.length} círculos` : `, in ${where.length} districts`}`;
  const second = b && b.open >= 3 && b.open > (where[2]?.open ?? 0) ? b : null;
  return pt
    ? `${head}, ${a.open} ${inCircle(a.name, 'pt')}${second ? ` e ${second.open} ${inCircle(second.name, 'pt')}` : ''}`
    : `${head}, ${a.open} ${inCircle(a.name, 'en')}${second ? ` and ${second.open} ${inCircle(second.name, 'en')}` : ''}`;
}

/** What the h1 leaves out: the seats that go to one party in nearly every possible result (`SAFE_FROM`). */
export function safeLine(circles: readonly PlacedCircle[], locale: NowcastLocale): string {
  const { seats, open } = openTally(circles);
  const sure = Math.round(100 * SAFE_FROM);
  return locale === 'pt'
    ? `Cada um dos ${open > 0 ? 'outros ' : ''}${seats - open} vai para o mesmo partido em pelo menos ${sure} de cada 100 resultados possíveis.`
    : `Each of the ${open > 0 ? 'other ' : ''}${seats - open} goes to the same party in at least ${sure} of every 100 possible results.`;
}

/** Under the list of the 20 circles at home: the open seats of the two abroad, which the h1 counts too. */
export function abroadLine(circles: readonly PlacedCircle[], locale: NowcastLocale): string | null {
  const { where } = openTally(circles.filter(c => ABROAD_CIRCLES.includes(c.name)));
  if (where.length === 0) return null;
  const pt = locale === 'pt';
  const parts = where.map(c => `${c.open} ${inCircle(c.name, locale)}`).join(pt ? ' e ' : ' and ');
  const many = where.reduce((sum, c) => sum + c.open, 0) > 1;
  return pt ? `Na emigração ${many ? 'há mais lugares' : 'há mais um lugar'} em aberto, ${many ? parts : inCircle(where[0].name, 'pt')}.` : `Among emigrant voters, ${many ? `more seats are open, ${parts}` : `one more seat is open, ${inCircle(where[0].name, 'en')}`}.`;
}
