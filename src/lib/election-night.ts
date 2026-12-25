/**
 * The election night page's files and what is read from them (`public/data/elections/election-night/`,
 * written by estimador-elections `src/election_night/export_web.py`): past nights replayed moment by
 * moment, every parish with its surprise, and the errors of the replayed nights. A night under way comes
 * in the same shape from `src/election_night/live.py` (see `src/lib/config/live-night.ts`).
 */
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { aArt, art, Art, deArt, partyName } from '@/lib/nowcast-copy';
import { formatElectionNumber } from '@/lib/election-display';

export const NIGHT_DIR = 'elections/election-night';
/** The nights on the page, the latest first; the page opens on it. */
export const NIGHTS = [2025, 2024, 2022, 2019] as const;
export type NightYear = (typeof NIGHTS)[number];
export const nightUrl = (year: number) => `/data/${NIGHT_DIR}/replay-${year}.json`;
export const nightParishesUrl = (year: number) => `/data/${NIGHT_DIR}/replay-${year}-parishes.json`;

/** Shares are of all votes cast, blank and spoilt included, as the official count prints them. */
export interface NightParty {
  share: number; low: number; high: number;
  seats: number; seatsLow: number; seatsHigh: number;
  /** Chance of winning most seats, second most, and 116 or more. */
  first: number;
  second: number;
  majority: number;
  /** The plain count so far, and what those same parishes were expected to give; absent before the first parish. */
  count?: number;
  expected?: number;
}
export interface NightSize { from: number; to: number | null; parishes: number; counted: number }
/** How far ahead the second party of a pair is: low, mean and high of the 90% range, and its chance of being ahead. */
export type NightLead = [low: number, mid: number, high: number, chance: number];
export interface NightMoment {
  /** Share of the votes counted, 0 to 1. */
  at: number;
  /** The time on the night, where it is known: "20:10". */
  time?: string;
  parishes: number;
  /** On a live night, how many of the map's squares the projection has taken in: its map is the model's, with
   * the parishes merged in 2013 drawn as one, and leaves out those still to be confirmed. */
  units?: number;
  parties: Record<string, NightParty>;
  /** By pair, "PS-AD": the second party's lead over the first, in points of the vote and in seats. */
  lead: Record<string, { votes: NightLead; seats: NightLead }>;
  sizes: NightSize[];
}
/** What an election gave each list. */
export type NightOutcome = Record<string, { share: number; seats: number }>;
export interface NightReplay {
  election: string;
  previous: string;
  parishes: number;
  /** Seats decided by these parishes; emigration's four are counted days later. */
  seats: number;
  /** `clock`: the parishes come in at the time they did; `simulated`: nobody kept their order; `live`: now. */
  order: 'clock' | 'simulated' | 'live';
  /** What a party stood as that year, where it differs: PSD and CDS had lists of their own until 2022. */
  names?: Record<string, string>;
  /** Absent while the night is under way. */
  result?: NightOutcome;
  moments: NightMoment[];
}
/** A night under way. */
export interface LiveNight extends NightReplay {
  order: 'live';
  /** What each list had at the election before. */
  last: NightOutcome;
  /** Parties with no list of their own this time. */
  absent: string[];
  /** When the last polls close. Until then nothing made from polls may be published, so there is no moment. */
  opens: string;
  /** When the official count last moved, by the official site's own clock. */
  updated: string | null;
  /** Parishes left out of the projection until their figures are confirmed. */
  held: Array<{ parish: string; why: 'name' | 'sum' | 'unlike' }>;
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
  /** The one night whose timing is known, 2019, at some of its times: largest error on the two big parties. */
  clock: { time: string[]; counted: number[]; count: number[]; regression: number[]; projection: number[] };
}
/** Every parish, in columns; shares and surprises in tenths of a point. */
export interface NightParishes {
  /** A live night's: the instant of its figures, the same as the main file's. */
  updated?: string;
  frame: [number, number];
  /** A parish is a square of side `unit` times the square root of its votes. */
  unit: number;
  /** The five largest parties of that night. */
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

/** A moment's place on the night's axis, which is the share of the votes counted. */
export function onNight(at: number): number {
  return Math.min(1, Math.max(0, at));
}

/** The night is happening, and its file grows. */
export const isLive = (night: NightReplay): night is LiveNight => night.order === 'live';

/** What the projection is read against: the night's own result, or the election before while there is none. */
export function nightReference(night: NightReplay): { by: 'result' | 'previous'; outcome: NightOutcome } {
  return night.result ? { by: 'result', outcome: night.result } : { by: 'previous', outcome: isLive(night) ? night.last : {} };
}

/** The table's rows on this night: a party inside another's list has none of its own. */
export const nightRows = (night: NightReplay) => NIGHT_ROWS.filter(party => !(isLive(night) && night.absent.includes(party)));

/** A party's name on a night: "PSD+CDS" for AD in the years they stood apart. */
export const nightName = (replay: Pick<NightReplay, 'names'>, party: string) => replay.names?.[party] ?? partyName(party);

// --- the needle ---

/** The parties that can come first, as they sit in parliament: the needle leans to the side of the one ahead. */
const LEFT_TO_RIGHT = ['PS', 'AD', 'CH'];
export type NightPair = readonly [left: string, right: string];
/** A new party takes a side of the dial only when it is this much likelier to win, or this many seats ahead. */
const TAKES_OVER = { chance: 0.05, seats: 4 } as const;

/**
 * The two parties the needle stands between at each moment: the two likeliest to win most seats. The
 * pair is read forwards, as it would be on the night, and holds until another party is clearly ahead of
 * one of the two, so the dial's sides do not flicker.
 */
export function needlePairs(moments: readonly NightMoment[]): NightPair[] {
  let pair: string[] = [];
  return moments.map(m => {
    const row = (p: string) => m.parties[p];
    const better = (a: string, b: string) => row(b).first - row(a).first || row(b).seats - row(a).seats;
    const ranked = [...LEFT_TO_RIGHT].sort(better);
    if (pair.length === 0) pair = ranked.slice(0, 2);
    const out = ranked.find(p => !pair.includes(p))!;
    const weaker = [...pair].sort(better)[1];
    const gain = row(out).first - row(weaker).first;
    if (gain > TAKES_OVER.chance || (gain >= 0 && row(out).seats - row(weaker).seats >= TAKES_OVER.seats)) pair = pair.map(p => (p === weaker ? out : p));
    const [left, right] = [...pair].sort((a, b) => LEFT_TO_RIGHT.indexOf(a) - LEFT_TO_RIGHT.indexOf(b));
    return [left, right] as const;
  });
}

export type NightView = 'votes' | 'seats';
/** The needle at one moment: positive leans right. `count` is the plain count's own lead, in votes only. */
export interface NeedleReading { low: number; mid: number; high: number; /** The right-hand party's chance of being ahead. */ chance: number; count: number | null }

export function needleReading(moment: NightMoment, [left, right]: NightPair, view: NightView): NeedleReading {
  const [low, mid, high, chance] = moment.lead[`${left}-${right}`][view];
  const [a, b] = [moment.parties[left].count, moment.parties[right].count];
  return { low, mid, high, chance, count: view === 'votes' && a != null && b != null ? (b - a) * 100 : null };
}

/** Who leads and by how much: "AD +8,7", "PS +24", or a tie. */
export function leadText(value: number, [left, right]: readonly [string, string], view: NightView, locale: NowcastLocale): string {
  const digits = view === 'votes' ? 1 : 0;
  const size = formatElectionNumber(Math.abs(value), locale, digits);
  if (Number(Math.abs(value).toFixed(digits)) === 0) return locale === 'pt' ? 'Empate' : 'Tie';
  return `${value > 0 ? right : left} +${size}`;
}

/** The 90% range of the lead: "entre 6,4 e 11,0", with both ends named when it crosses a tie. */
export function leadRange(r: NeedleReading, names: readonly [string, string], view: NightView, locale: NowcastLocale): string {
  const [from, to] = r.low < 0 && r.high > 0
    ? [r.low, r.high].map(v => leadText(v, names, view, locale))
    : [r.low, r.high].sort((a, b) => Math.abs(a) - Math.abs(b)).map(v => formatElectionNumber(Math.abs(v), locale, view === 'votes' ? 1 : 0));
  return locale === 'pt' ? `entre ${from} e ${to}` : `between ${from} and ${to}`;
}

/** "menos de 1%", "1%", "2,5%", "10%": the share of the votes counted. */
export function countedText(at: number, locale: string): string {
  const pct = at * 100;
  return `${formatElectionNumber(pct, locale, pct > 0 && pct < 1 ? 1 : 0)}%`;
}

/** The time of a moment on the night, where it is known: "21h30", "21:30". */
export function nightClock(moment: Pick<NightMoment, 'time'>, locale: NowcastLocale): string | null {
  return moment.time ? (locale === 'pt' ? moment.time.replace(':', 'h') : moment.time) : null;
}

export interface NightFinding { party: string; at: number; count: number; projection: number; result: number }

/** At a moment, the leading party the plain count misjudged most, in points. */
export function nightFinding(replay: NightReplay, at: number): NightFinding | null {
  const moment = replay.moments.find(m => m.at === at);
  if (!moment) return null;
  const found = NIGHT_LEADERS.flatMap(party => {
    const row = moment.parties[party];
    const result = replay.result?.[party]?.share;
    return row?.count == null || result == null ? [] : [{ party, at, count: row.count * 100, projection: row.share * 100, result: result * 100 }];
  });
  return found.sort((a, b) => Math.abs(b.count - b.result) - Math.abs(a.count - a.result))[0] ?? null;
}

const whole = (v: number, locale: string) => `${formatElectionNumber(Math.round(v), locale)}%`;

/** The page's title: the count and the projection at that moment, and what happened. */
export function nightTitle(f: NightFinding, locale: NowcastLocale): string {
  const [counted, count, projection, result] = [countedText(f.at, locale), whole(f.count, locale), whole(f.projection, locale), whole(f.result, locale)];
  return locale === 'pt'
    ? `Com ${counted} dos votos apurados, a contagem dava ${count} ${aArt(f.party)}. A projeção apontava para ${projection} e o resultado foi ${result}`
    : `With ${counted} of the vote in, the count put ${partyName(f.party)} on ${count}. The projection pointed to ${projection} and the result was ${result}`;
}

/** Who the projection has first, in words: "A AD elege mais deputados em 90 de cada 100 resultados possíveis". */
export function firstSentence(moment: NightMoment, locale: NowcastLocale, names?: NightReplay['names']): string {
  const ranked = Object.entries(moment.parties).map(([party, row]) => ({ party, p: row.first })).sort((a, b) => b.p - a.p);
  const [lead, next] = ranked;
  if (!lead) return '';
  const pt = locale === 'pt';
  // "PSD+CDS" takes no article; the parties' own names do in Portuguese.
  const Who = (party: string) => names?.[party] ?? (pt ? Art(party) : partyName(party));
  const who = (party: string) => names?.[party] ?? (pt ? art(party) : partyName(party));
  if (moment.at === 1) {
    const won = moment.parties[lead.party].seats;
    return pt ? `Com todos os votos apurados, foi ${who(lead.party)} quem elegeu mais deputados, ${won}.` : `With all votes counted, ${who(lead.party)} won the most seats, with ${won}.`;
  }
  const out = (p: number) => Math.min(99, Math.max(1, Math.round(p * 100)));
  if (lead.p > 0.99) return pt ? `${Who(lead.party)} elege mais deputados em mais de 99 de cada 100 resultados possíveis.` : `${Who(lead.party)} wins the most seats in more than 99 out of 100 possible results.`;
  const second = next && next.p >= 0.01 ? (pt ? `, e ${who(next.party)} em ${out(next.p)}` : `, and ${who(next.party)} in ${out(next.p)}`) : '';
  return pt
    ? `${Who(lead.party)} elege mais deputados em ${out(lead.p)} de cada 100 resultados possíveis${second}.`
    : `${Who(lead.party)} wins the most seats in ${out(lead.p)} out of 100 possible results${second}.`;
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

/** The party whose vote strayed most from what was expected of it over the whole night: the one the map opens on. */
export function mostSurprising(parishes: NightParishes): string {
  const size = (party: string) => Math.abs(surpriseTally(parishes, party, Infinity).points);
  return parishes.parties.reduce((best, party) => (size(party) > size(best) ? party : best));
}

/**
 * The party the map shows: the reader's pick while the file has it. A live night's file holds the five largest
 * of that moment, so a pick can leave it between two answers.
 */
export const mapParty = (parishes: NightParishes | null, picked: string | null): string =>
  parishes ? (picked && parishes.surprise[picked] ? picked : mostSurprising(parishes)) : picked ?? '';

/** What the map says of a party at a moment. */
export function surpriseSentence(parishes: NightParishes, party: string, counted: number, locale: NowcastLocale, names?: NightReplay['names']): string {
  const { above, of, points } = surpriseTally(parishes, party, counted);
  const pt = locale === 'pt';
  if (of === 0) return pt ? 'Ainda não há freguesias apuradas.' : 'No parish has reported yet.';
  const n = (v: number) => formatElectionNumber(v, locale);
  const size = formatElectionNumber(Math.abs(points), locale, 1);
  const way = pt ? (points >= 0 ? 'acima' : 'abaixo') : points >= 0 ? 'above' : 'below';
  return pt
    ? `${names?.[party] ?? Art(party)} ficou acima do esperado em ${n(above)} das ${n(of)} freguesias apuradas. No conjunto, fica ${size} pontos ${way} do previsto.`
    : `${names?.[party] ?? partyName(party)} did better than expected in ${n(above)} of the ${n(of)} parishes counted. Across those parishes, it is ${size} points ${way} expectations.`;
}

/** One parish: what it gave a party and what was expected of it. */
export function parishReadout(parishes: NightParishes, i: number, party: string, locale: NowcastLocale, names?: NightReplay['names']): string {
  const share = parishes.share[party][i] / 10;
  const expected = share - parishes.surprise[party][i] / 10;
  const f = (v: number) => `${formatElectionNumber(Math.max(0, v), locale, 1)}%`;
  return locale === 'pt'
    ? `${f(share)} ${names?.[party] ? `de ${names[party]}` : deArt(party)}, esperavam-se ${f(expected)}`
    : `${names?.[party] ?? partyName(party)} ${f(share)}, expected ${f(expected)}`;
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

// --- a night under way ---

const LISBON = 'Europe/Lisbon';
/** "20h00", "20:00": an instant on the clock of mainland Portugal. */
export function lisbonTime(instant: string, locale: NowcastLocale): string {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: LISBON, hour: '2-digit', minute: '2-digit' }).format(new Date(instant));
  return locale === 'pt' ? time.replace(':', 'h') : time;
}

/** The page's title on a live night: when it opens, what the polls give, or what the projection says now. */
export function liveTitle(night: LiveNight, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const moment = night.moments.at(-1);
  if (!moment) {
    const at = lisbonTime(night.opens, locale);
    // The page says this from the day before the eve on, so the hour alone would read as tonight's.
    const day = new Intl.DateTimeFormat(pt ? 'pt-PT' : 'en-GB', { timeZone: LISBON, day: 'numeric', month: 'long' }).format(new Date(night.opens));
    return pt ? `A projeção começa a ${day}, às ${at}, quando fecham as últimas urnas` : `The projection starts on ${day} at ${at}, when the last polls close`;
  }
  const three = Object.entries(moment.parties).sort(([, a], [, b]) => b.seats - a.seats || b.share - a.share).slice(0, 3);
  const [a, b, c] = three.map(([party, row], k) => {
    const name = night.names?.[party];
    if (pt) return `${row.seats}${k ? '' : ' deputados'} ${name ? `a ${name}` : aArt(party)}`;
    return `${name ?? partyName(party)} ${row.seats}${k ? '' : ' seats'}`;
  });
  const seats = pt ? `${a}, ${b} e ${c}` : `${a}, ${b} and ${c}`;
  if (moment.at === 0) return pt ? `As urnas fecharam. As sondagens dão ${seats}` : `Voting has closed. The polls give ${seats}`;
  if (moment.at === 1) return pt ? `Com todas as freguesias apuradas, o resultado dá ${seats}` : `With every parish counted, the result gives ${seats}`;
  const counted = countedText(moment.at, locale);
  return pt ? `Com ${counted} dos votos apurados, a projeção dá ${seats}` : `With ${counted} of the vote in, the projection gives ${seats}`;
}

/** The most parishes named one by one. */
const NAMED = 5;
/** Which parishes wait to be confirmed, and why; null when there are none. */
export function heldSentence(night: LiveNight, locale: NowcastLocale): string | null {
  const n = night.held.length;
  if (n === 0) return null;
  const pt = locale === 'pt';
  const names = night.held.slice(0, NAMED).map(h => h.parish.replace(/, (.*)$/, ' ($1)'));
  const more = n - names.length;
  const list = `${names.join(', ')}${more > 0 ? (pt ? ` e mais ${more}` : ` and ${more} more`) : ''}`;
  if (pt) return n === 1
    ? `Deixámos ${list} de fora da projeção. Os números desta freguesia não parecem certos e aguardam confirmação.`
    : `Deixámos ${n} freguesias de fora da projeção porque os números não parecem certos e aguardam confirmação. Ficaram em espera ${list}.`;
  return n === 1
    ? `We have left one parish, ${list}, out of the projection for now. Its figures do not look right and await confirmation.`
    : `We have left ${n} parishes out of the projection for now because their figures do not look right and await confirmation. Those held back are ${list}.`;
}

/**
 * The law's silence (Lei 10/2000): what rests on polls shows only once the last ones have closed. The file
 * holds no moments before that; one left over from a rehearsal, or written too early, is emptied here, by its
 * own clock and by the reader's.
 */
export function keepSilence(night: LiveNight, now: number): LiveNight {
  const opens = Date.parse(night.opens);
  return now >= opens && Date.parse(night.updated) >= opens ? night : { ...night, moments: [] };
}

/** An instant as Lisbon's date and time, "2026-01-18 20:00". */
const lisbonMinute = (time: string) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon', dateStyle: 'short', timeStyle: 'short' }).format(new Date(time));

/** What stops a live file from being shown: the page then keeps the last good one. `election`: the vote it must be about. */
export function liveProblems(night: LiveNight, election: string | null = null): string[] {
  if (night?.order !== 'live' || !Array.isArray(night.moments)) return ['this is not a live night'];
  const problems = momentProblems(night);
  if (election && night.election !== election) problems.push(`it is about the vote of ${night.election}`);
  if ([night.opens, night.updated].some(time => Number.isNaN(Date.parse(time)))) problems.push('no opening time, or none of its own');
  // Nothing made from polls may be read before the last polls close, at 20:00 in Lisbon on the day of the vote.
  else if (lisbonMinute(night.opens) < `${night.election} 20:00`) problems.push('it opens before the last polls close');
  if (!NIGHT_ROWS.every(party => night.last?.[party])) problems.push('the election before is missing a list');
  if (typeof night.previous !== 'string' || !Array.isArray(night.absent) || !Array.isArray(night.held)) problems.push('the file is not whole');
  else if (!night.moments.every(m => drawable(m, nightRows(night)))) problems.push('a moment lacks a party or a figure the page draws');
  return problems;
}

const FIGURES = ['share', 'low', 'high', 'seats', 'seatsLow', 'seatsHigh', 'first', 'second', 'majority'] as const;
/** Everything the page reads of a moment is there: one missing figure would take the whole page down. */
export const drawable = (m: NightMoment, rows: readonly string[]): boolean =>
  Number.isFinite(m?.at) && Number.isFinite(m.parishes) && Array.isArray(m.sizes)
  && [...new Set([...rows, ...NIGHT_LEADERS])].every(party => FIGURES.every(k => Number.isFinite(m.parties?.[party]?.[k])));

/**
 * A live night's moments as the page can draw them. The axis has four decimals, about 600 votes: a small parish,
 * or a correction once everything is in, lands on the place of the moment before it, and the later one stands for
 * both. The first few votes still round to the start of the night, which is the polls' own.
 */
export const onePerPlace = (moments: readonly NightMoment[]): NightMoment[] =>
  moments.filter((m, k) => (k === 0 || m.at > 0) && !(k > 0 && moments[k + 1]?.at === m.at));

/** What the page holds of the night under way, between one answer of its server and the next. */
export interface LiveState {
  /** The last good file. */
  night: LiveNight | null;
  /** The page has nothing newer to show: `MISSES` requests in a row failed, or the very first one did. */
  lost: boolean;
  /** Requests in a row that brought nothing the page can show. */
  missed: number;
  /** The server answers, but the count has not moved for `QUIET_MS` and is not over: the figures may be old. */
  quiet: boolean;
  /** The answer already read, so that the same one is not read again. */
  text: string;
}
export const NO_NIGHT: LiveState = { night: null, lost: false, missed: 0, quiet: false, text: '' };
/** One request lost on the way is made good half a minute later: only the second in a row is news. */
const MISSES = 2;
/** In 2019, the one night whose clock is known, the count stood still for up to 25 minutes. */
const QUIET_MS = 40 * 60_000;
const isQuiet = (night: LiveNight | null, now: number) =>
  (night?.moments.length ?? 0) > 0 && night!.moments.at(-1)!.at < 1 && now - Date.parse(night!.updated!) > QUIET_MS;
/** "Números das 22h00, hora de Lisboa.", and that they stopped there when they did; null before the first ones. */
export function liveAge(state: LiveState, locale: NowcastLocale): string | null {
  if (!state.night?.updated || state.night.moments.length === 0) return null;
  const at = lisbonTime(state.night.updated, locale);
  if (locale === 'pt') return state.quiet ? `Os números não mudam desde as ${at}, hora de Lisboa. Podem estar atrasados.` : `Números das ${at}, hora de Lisboa.`;
  return state.quiet ? `The figures have not changed since ${at}, Lisbon time. They may be delayed.` : `Figures as of ${at}, Lisbon time.`;
}

/** What the page holds after an answer; throws, with the reason, when the answer is not a night it can show. */
export function afterAnswer(state: LiveState, answer: string, now: number, election: string | null = null): LiveState {
  const still = isQuiet(state.night, now);
  const found = state.missed > 0 || state.quiet !== still ? { ...state, lost: false, missed: 0, quiet: still } : state;
  if (answer === state.text) return found;
  const read = JSON.parse(answer) as LiveNight;
  const file: LiveNight = Array.isArray(read?.moments) ? { ...read, moments: onePerPlace(read.moments) } : read;
  const problems = liveProblems(file, election);
  if (problems.length > 0) throw new Error(problems.join('; '));
  const night = keepSilence(file, now);
  // A file emptied by the silence is read again at the next turn, when it may be time.
  const text = night === file ? answer : state.text;
  // A copy older than the one on the page comes from a cache on the way: the night does not go back. One that has
  // counted more is newer whatever its time says: the official clock, which it carries, was put right.
  const counted = (n: LiveNight) => n.moments.at(-1)?.at ?? -1;
  const older = state.night !== null && Date.parse(night.updated) < Date.parse(state.night.updated) && counted(night) <= counted(state.night);
  const shown = older ? state.night : night;
  return { night: shown, lost: false, missed: 0, quiet: isQuiet(shown, now), text };
}

/** What the page holds after a request that failed, or whose answer it cannot show: the last good file, and in time that it may be late. */
export function afterFailure(state: LiveState): LiveState {
  if (state.lost) return state;
  const missed = state.missed + 1;
  return { ...state, missed, lost: state.night === null || missed >= MISSES };
}

function momentProblems(replay: NightReplay): string[] {
  const problems: string[] = [];
  let last = -1;
  for (const m of replay.moments ?? []) {
    if (!(m.at > last)) problems.push(`moment ${m.at} is out of order`);
    last = m.at;
    const rows = Object.values(m.parties ?? {});
    if (rows.reduce((sum, r) => sum + r.seats, 0) !== replay.seats) problems.push(`moment ${m.at}: seats do not add up to ${replay.seats}`);
    if (m.at > 0 && !rows.every(r => typeof r.count === 'number')) problems.push(`moment ${m.at}: no count`);
    if (!needleHolds(m.lead)) problems.push(`moment ${m.at}: a pair the needle needs is missing`);
  }
  return problems;
}

/** The needle can turn to any two of the three largest, in votes or in seats. */
const needleHolds = (lead: NightMoment['lead'] | undefined) =>
  ['PS-AD', 'PS-CH', 'AD-CH'].every(pair => (['votes', 'seats'] as const).every(view => {
    const row = lead?.[pair]?.[view];
    return row?.length === 4 && row.every(Number.isFinite) && row[0] <= row[2];
  }));

/** Every figure lies within its own margin. */
const inMargins = (m: NightMoment) =>
  Object.values(m.parties).every(r => r.low <= r.share && r.share <= r.high && r.seatsLow <= r.seats && r.seats <= r.seatsHigh)
  && Object.values(m.lead).every(pair => Object.values(pair).every(([low, mid, high]) => low <= mid && mid <= high));

/**
 * What stops the page from being published with a past night's file (also checked by scripts/validate-data.mjs).
 * A live one is not refused for a figure a hair outside its margin: the page can draw it, and refusing would stop the night.
 */
export function nightProblems(replay: NightReplay): string[] {
  const problems = momentProblems(replay);
  for (const m of replay.moments ?? []) if (!inMargins(m)) problems.push(`moment ${m.at}: a figure outside its own margin`);
  if ((replay.moments ?? []).length < 2 || replay.moments.at(-1)?.at !== 1) problems.push('the night does not end with every vote counted');
  if (Object.values(replay.result ?? {}).reduce((sum, r) => sum + r.seats, 0) !== replay.seats) problems.push('the result does not hold every seat');
  return problems;
}
