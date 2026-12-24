/**
 * The election night page's files and what is read from them (`public/data/elections/election-night/`,
 * written by estimador-elections `src/election_night/export_web.py`): one past night replayed moment
 * by moment, every parish with its surprise, and the errors of five replayed nights.
 */
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { aArt, art, Art, deArt, partyName } from '@/lib/nowcast-copy';
import { formatElectionNumber } from '@/lib/election-display';

export const NIGHT_DIR = 'elections/election-night';
export const NIGHT_PARISHES_URL = `/data/${NIGHT_DIR}/replay-2025-parishes.json`;

/** Shares are of all votes cast, blank and spoilt included, as the official count prints them. */
export interface NightParty {
  share: number; low: number; high: number;
  seats: number; seatsLow: number; seatsHigh: number;
  /** Chance of winning most seats. */
  first: number;
  /** The plain count so far, and what those same parishes were expected to give; absent before the first parish. */
  count?: number;
  expected?: number;
}
export interface NightSize { from: number; to: number | null; parishes: number; counted: number }
export interface NightMoment {
  /** Share of the votes counted, 0 to 1. */
  at: number;
  parishes: number;
  parties: Record<string, NightParty>;
  sizes: NightSize[];
}
export interface NightReplay {
  election: string;
  previous: string;
  parishes: number;
  /** Seats decided by these parishes; emigration's four are counted days later. */
  seats: number;
  result: Record<string, { share: number; seats: number }>;
  moments: NightMoment[];
}
export interface NightRecord {
  nights: number[];
  /** Shares of the votes counted the errors are measured at. */
  at: number[];
  /** Mean over the nights of the largest error on the big parties, in points. */
  methods: { count: number[]; swing: number[]; regression: number[]; projection: number[] };
  /** How often the 90% margins held. */
  hold: number[];
  /** Seats given to the wrong party. */
  seats: number[];
  /** The most any replay gave a party that did not win. */
  worstCall: { night: number; counted: number; chance: number };
}
/** Every parish, in columns; shares and surprises in tenths of a point. */
export interface NightParishes {
  frame: [number, number];
  /** A parish is a square of side `unit` times the square root of its votes. */
  unit: number;
  parties: string[];
  code: string[];
  name: string[];
  district: string[];
  in: number[];
  x: number[];
  y: number[];
  /** Place in the order of publication, from 0. */
  order: number[];
  votes: number[];
  share: Record<string, number[]>;
  surprise: Record<string, number[]>;
}

/** The parties the night is told with: the three that can win it. */
export const NIGHT_LEADERS = ['AD', 'PS', 'CH'] as const;
/** The table's rows, largest first; "others" closes it. */
export const NIGHT_ROWS = ['AD', 'PS', 'CH', 'IL', 'L', 'CDU', 'BE', 'PAN', 'OTH'] as const;

/** A moment's place on the night's axis: early moments get room, since that is when the count misleads. */
export function onNight(at: number): number {
  return Math.cbrt(Math.min(1, Math.max(0, at)));
}

/** "menos de 1%", "1%", "2,5%", "10%": the share of the votes counted. */
export function countedText(at: number, locale: string): string {
  const pct = at * 100;
  return `${formatElectionNumber(pct, locale, pct > 0 && pct < 1 ? 1 : 0)}%`;
}

export interface NightFinding { party: string; at: number; count: number; projection: number; result: number }

/** At a moment, the leading party the plain count misjudged most, in points. */
export function nightFinding(replay: NightReplay, at: number): NightFinding | null {
  const moment = replay.moments.find(m => m.at === at);
  if (!moment) return null;
  const found = NIGHT_LEADERS.flatMap(party => {
    const row = moment.parties[party];
    const result = replay.result[party]?.share;
    return row?.count == null || result == null ? [] : [{ party, at, count: row.count * 100, projection: row.share * 100, result: result * 100 }];
  });
  return found.sort((a, b) => Math.abs(b.count - b.result) - Math.abs(a.count - a.result))[0] ?? null;
}

const whole = (v: number, locale: string) => `${formatElectionNumber(Math.round(v), locale)}%`;

/** The page's title: the count and the projection at that moment, and what happened. */
export function nightTitle(f: NightFinding, locale: NowcastLocale): string {
  const [counted, count, projection, result] = [countedText(f.at, locale), whole(f.count, locale), whole(f.projection, locale), whole(f.result, locale)];
  return locale === 'pt'
    ? `Com ${counted} dos votos contados, a contagem dava ${count} ${aArt(f.party)}. A projeção dizia ${projection} e o resultado foi ${result}`
    : `With ${counted} of the votes counted, the count had ${partyName(f.party)} on ${count}. The projection said ${projection} and the result was ${result}`;
}

/** Who the projection has first, in words: "A AD fica em 1.º em 90 de cada 100 resultados possíveis". */
export function firstSentence(moment: NightMoment, locale: NowcastLocale): string {
  const ranked = Object.entries(moment.parties).map(([party, row]) => ({ party, p: row.first })).sort((a, b) => b.p - a.p);
  const [lead, next] = ranked;
  if (!lead) return '';
  const pt = locale === 'pt';
  if (moment.at === 1) {
    const won = moment.parties[lead.party].seats;
    return pt ? `Com tudo contado, ${art(lead.party)} foi quem elegeu mais deputados: ${won}.` : `With everything counted, ${partyName(lead.party)} won the most seats: ${won}.`;
  }
  const out = (p: number) => Math.min(99, Math.max(1, Math.round(p * 100)));
  if (lead.p > 0.99) return pt ? `${Art(lead.party)} elege mais deputados em mais de 99 de cada 100 resultados possíveis.` : `${partyName(lead.party)} wins the most seats in more than 99 of every 100 possible results.`;
  const second = next && next.p >= 0.01 ? (pt ? `, ${art(next.party)} em ${out(next.p)}` : `, ${partyName(next.party)} in ${out(next.p)}`) : '';
  return pt
    ? `${Art(lead.party)} elege mais deputados em ${out(lead.p)} de cada 100 resultados possíveis${second}.`
    : `${partyName(lead.party)} wins the most seats in ${out(lead.p)} of every 100 possible results${second}.`;
}

/** Of the parishes counted, those where a party did better than expected, and by how much overall. */
export function surpriseTally(parishes: NightParishes, party: string, counted: number): { above: number; of: number; points: number } {
  const values = parishes.surprise[party] ?? [];
  let above = 0, of = 0, votes = 0, sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    if (parishes.order[i] >= counted) continue;
    of += 1;
    if (values[i] > 0) above += 1;
    votes += parishes.votes[i];
    sum += values[i] * parishes.votes[i];
  }
  return { above, of, points: votes > 0 ? sum / votes / 10 : 0 };
}

/** What the map says of a party at a moment. */
export function surpriseSentence(parishes: NightParishes, party: string, counted: number, locale: NowcastLocale): string {
  const { above, of, points } = surpriseTally(parishes, party, counted);
  const pt = locale === 'pt';
  if (of === 0) return pt ? 'Ainda não chegou nenhuma freguesia.' : 'No parish has reported yet.';
  const n = (v: number) => formatElectionNumber(v, locale);
  const size = formatElectionNumber(Math.abs(points), locale, 1);
  const way = pt ? (points >= 0 ? 'acima' : 'abaixo') : points >= 0 ? 'above' : 'below';
  return pt
    ? `${Art(party)} ficou acima do esperado em ${n(above)} das ${n(of)} freguesias contadas. Somadas, dão-lhe ${size} pontos ${way} do que se esperava delas.`
    : `${partyName(party)} did better than expected in ${n(above)} of the ${n(of)} parishes counted. Together they put it ${size} points ${way} what was expected of them.`;
}

/** One parish: what it gave a party and what was expected of it. */
export function parishReadout(parishes: NightParishes, i: number, party: string, locale: NowcastLocale): string {
  const share = parishes.share[party][i] / 10;
  const expected = share - parishes.surprise[party][i] / 10;
  const f = (v: number) => `${formatElectionNumber(Math.max(0, v), locale, 1)}%`;
  return locale === 'pt'
    ? `${f(share)} ${deArt(party)}, esperavam-se ${f(expected)}`
    : `${partyName(party)} ${f(share)}, expected ${f(expected)}`;
}

/** The square under a point of the drawing, or the nearest within `reach` units; -1 when none is. */
export function parishAt(parishes: NightParishes, x: number, y: number, reach: number): number {
  let best = -1, closest = reach;
  for (let i = 0; i < parishes.x.length; i += 1) {
    const half = (parishes.unit * Math.sqrt(parishes.votes[i])) / 2;
    const d = Math.max(0, Math.abs(parishes.x[i] - x) - half, Math.abs(parishes.y[i] - y) - half);
    if (d < closest) { closest = d; best = i; if (d === 0) break; }
  }
  return best;
}

/** What stops the page from being published with this file (also checked by scripts/validate-data.mjs). */
export function nightProblems(replay: NightReplay): string[] {
  const problems: string[] = [];
  let last = -1;
  for (const m of replay.moments ?? []) {
    if (!(m.at > last)) problems.push(`moment ${m.at} is out of order`);
    last = m.at;
    const rows = Object.values(m.parties);
    if (rows.reduce((sum, r) => sum + r.seats, 0) !== replay.seats) problems.push(`moment ${m.at}: seats do not add up to ${replay.seats}`);
    if (!rows.every(r => r.low <= r.share + 1e-9 && r.share <= r.high + 1e-9)) problems.push(`moment ${m.at}: a share outside its own margin`);
    if (m.at > 0 && !rows.every(r => typeof r.count === 'number')) problems.push(`moment ${m.at}: no count`);
  }
  if ((replay.moments ?? []).length < 2 || last !== 1) problems.push('the night does not end with every vote counted');
  if (Object.values(replay.result ?? {}).reduce((sum, r) => sum + r.seats, 0) !== replay.seats) problems.push('the result does not hold every seat');
  return problems;
}
