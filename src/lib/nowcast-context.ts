/**
 * What stands behind the live estimate and what would change it: `context.json`, written
 * beside the estimate by estimador-elections `src/nowcast_context.py`. Today's seats if the
 * polls missed as they did in past elections, the seats of joint lists, what each recent poll
 * changed, the estimate without each firm, the last governments at the same point, and how far
 * the polls were from the vote by how long before it they were taken.
 *
 * The file is optional: the loader hands it over only when it passes `contextProblems` and
 * belongs to the run on show, and without it the pages leave these blocks out. Headings are
 * rules over the figures, as in `nowcast-copy.ts`; nothing here pins a value.
 */
import { aArt, Art, art, deArt, partyName, points, pollsterArt, type NowcastLocale } from '@/lib/nowcast-copy';
import { roundToTotal } from '@/lib/nowcast-summary';

type ByParty = Record<string, number>;

export interface ContextMiss { year: number; miss: ByParty; seats: ByParty }
export interface ContextList { parties: string[]; apart: number; together: number; first_apart: number; first_together: number; majority_together: number; seats: ByParty }
export interface ContextPoll { pollster: string; date: string; change: ByParty; estimate: ByParty }
export interface ContextEstimate { shares: ByParty; first: ByParty }
export interface ContextFirms {
  all: ContextEstimate;
  without: Array<ContextEstimate & { pollster: string; polls: number; last: string }>;
  /** Each party's leans measured only against the firms that ever asked about it. */
  measured: ContextEstimate & { never_asked_chega: string[] };
}
export interface ContextGovernment {
  name: string;
  party: string;
  start: string;
  end: string | null;
  months: number;
  /** The share that put it in office, among the eight parties. */
  result: number;
  quarters: Array<{ month: number; gap: number; polls: number; firms: number }>;
  /** Its party's change at the next election, and whether it came first there; null while in office. */
  next: number | null;
  next_first: boolean | null;
}
/** A party with a seat that no poll asks about: how often it would win it again with this much of its last share. */
export interface ContextOutside {
  party: string;
  circle: string;
  year: number;
  had: number;
  keeps: Array<{ part: number; wins: number; from: ByParty }>;
}
export interface ContextDistance { days: [number, number]; error: number; elections: number; cases: number }
export interface NowcastContext {
  schema: 1;
  run: { id: string; as_of: string; last_poll: string };
  misses: ContextMiss[];
  lists: ContextList[];
  polls: ContextPoll[];
  firms: ContextFirms;
  /** Absent from files written before 24 December 2026. */
  outside?: ContextOutside[];
  governments: ContextGovernment[];
  distance: ContextDistance[];
}

const HOUSE = 230;
const list = (items: readonly string[], and: string) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}` : items.join(''));
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const total = (seats: ByParty) => Object.values(seats).reduce((sum, v) => sum + v, 0);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const numbers = (value: unknown): value is ByParty => value != null && typeof value === 'object' && Object.values(value).length > 0 && Object.values(value).every(finite);

/** What the file must hold for the blocks to be drawn, and for the run on show. */
export function contextProblems(value: unknown, runId: string): string[] {
  const c = value as Partial<NowcastContext> | null;
  if (!c || typeof c !== 'object' || c.schema !== 1) return ['schema 1 expected'];
  const problems: string[] = [];
  if (c.run?.id !== runId) problems.push(`of run ${c.run?.id}, not ${runId}`);
  const whole = (seats: unknown) => numbers(seats) && Math.abs(total(seats) - HOUSE) < 0.5;
  if (!c.misses?.length || !c.misses.every(m => finite(m.year) && numbers(m.miss) && whole(m.seats))) problems.push('misses');
  if (!c.lists?.length || !c.lists.every(l => l.parties?.length > 1 && finite(l.first_apart) && finite(l.first_together) && whole(l.seats))) problems.push('lists');
  if (!c.polls?.length || !c.polls.every(p => p.pollster && p.date && numbers(p.change))) problems.push('polls');
  if (!numbers(c.firms?.all?.first) || !c.firms?.without?.length || !c.firms.without.every(f => f.pollster && numbers(f.first)) || !numbers(c.firms.measured?.shares)) problems.push('firms');
  const kept = (k: ContextOutside['keeps'][number]) => finite(k.part) && finite(k.wins) && k.from != null;
  if (c.outside != null && !(Array.isArray(c.outside) && c.outside.every(o => o.party && o.circle && finite(o.had) && o.keeps?.length > 0 && o.keeps.every(kept)))) problems.push('outside');
  const inOffice = c.governments?.filter(g => g.end == null) ?? [];
  if (inOffice.length !== 1 || !c.governments!.every(g => finite(g.months) && Array.isArray(g.quarters))) problems.push('governments');
  if (!Array.isArray(c.distance) || !c.distance.every(d => d.days?.length === 2 && finite(d.error))) problems.push('distance');
  return problems;
}

/** Whole seats that add up to 230, as the page rounds its own. */
export function wholeSeats(mean: ByParty): ByParty {
  const names = Object.keys(mean);
  const seats = roundToTotal(names.map(n => mean[n]), HOUSE);
  return Object.fromEntries(names.map((n, i) => [n, seats[i]]));
}

// --- if the polls miss as before ---------------------------------------------------------

/** The party with the most seats, or 'tie'. */
function leader(seats: ByParty): string {
  const [a, b] = Object.entries(seats).sort((x, y) => y[1] - x[1]);
  return b && a[1] === b[1] ? 'tie' : a[0];
}

/** Who would come first with each past year's miss, the years with the same leader together. */
export function missTitle(misses: ReadonlyArray<{ year: number; seats: ByParty }>, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const groups = new Map<string, number[]>();
  for (const m of misses) groups.set(leader(m.seats), [...(groups.get(leader(m.seats)) ?? []), m.year]);
  const [first, ...others] = [...groups];
  if (!first) return pt ? 'Se as sondagens falharem' : 'If the polls miss';
  const years = (ys: readonly number[]) => list(ys.map(String), pt ? 'ou' : 'or');
  if (others.length === 0) {
    if (first[0] === 'tie') return pt ? `Se as sondagens falharem como em ${years(first[1])}, há um empate no primeiro lugar` : `If the polls miss as in ${years(first[1])}, first place is a tie`;
    return pt ? `Se as sondagens falharem como em ${years(first[1])}, ${art(first[0])} fica em primeiro na mesma` : `If the polls miss as in ${years(first[1])}, ${partyName(first[0])} still finishes first`;
  }
  const one = ([party, ys]: [string, number[]], opens: boolean) => {
    if (pt) return `${opens ? `Se as sondagens falharem como em ${years(ys)}` : `como em ${years(ys)}`}, ${party === 'tie' ? 'há um empate' : opens ? `${art(party)} fica em primeiro` : `fica ${art(party)}`}`;
    return `${opens ? `If the polls miss as in ${years(ys)}` : `as in ${years(ys)}`}, ${party === 'tie' ? 'it is a tie' : opens ? `${partyName(party)} finishes first` : `${partyName(party)} does`}`;
  };
  return [one(first, true), ...others.map(o => one(o, false))].join('; ');
}

/** The largest miss of each year in words: "Em 2022 o PS teve mais 6 pontos do que o modelo dava e em 2025 o Chega mais 4." */
export function missesInWords(misses: ReadonlyArray<{ year: number; miss: ByParty }>, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const each = misses.map(({ year, miss }, i) => {
    const [party, by] = Object.entries(miss).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    if (pt) return `em ${year} ${art(party)} ${i === 0 ? 'teve ' : ''}${by > 0 ? 'mais' : 'menos'} ${points(by, 'pt')}${i === 0 ? ' do que o modelo dava' : ''}`;
    return `in ${year} ${partyName(party)} got ${points(by, 'en')} ${by > 0 ? 'more' : 'less'}${i === 0 ? ' than the model had' : ''}`;
  });
  return `${cap(list(each, pt ? 'e' : 'and'))}.`;
}

/** Labels at `places` (percentages of the width), pushed apart until each has `room`, and kept inside. */
export function spread(places: readonly number[], room: number): number[] {
  const order = places.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
  // Close labels move apart around their common middle, as many times as it takes.
  const groups = order.map(({ x }) => ({ middle: x, n: 1 }));
  for (let i = 1; i < groups.length;) {
    const [a, b] = [groups[i - 1], groups[i]];
    if (b.middle - a.middle >= ((a.n + b.n) / 2) * room - 1e-9) { i++; continue; }
    groups.splice(i - 1, 2, { middle: (a.middle * a.n + b.middle * b.n) / (a.n + b.n), n: a.n + b.n });
    i = Math.max(1, i - 1);
  }
  const at = groups.flatMap(g => {
    const half = ((g.n - 1) / 2) * room;
    const middle = Math.min(100 - half, Math.max(half, g.middle));
    return Array.from({ length: g.n }, (_, k) => middle - half + k * room);
  });
  const out = [...places];
  order.forEach(({ i }, k) => { out[i] = at[k]; });
  return out;
}

// --- joint lists -------------------------------------------------------------------------

export interface ListRow { parties: string[]; apart: number; together: number; firstApart: number; firstTogether: number }

/** Each joint list in whole seats: the page's own seats added up, and the list's. */
export function listRows(context: NowcastContext, seats: ReadonlyArray<{ party: string; seats: number }>): ListRow[] {
  return context.lists.map(l => {
    const joined = Object.keys(l.seats).find(name => name.includes('+'));
    const together = joined ? wholeSeats(l.seats)[joined] : Math.round(l.together);
    const parties = [...l.parties].sort((a, b) => NAMED.indexOf(a) - NAMED.indexOf(b));
    return { parties, apart: seats.filter(s => l.parties.includes(s.party)).reduce((sum, s) => sum + s.seats, 0), together, firstApart: l.first_apart, firstTogether: l.first_together };
  });
}

/** The order the page names the left in: PS, Livre, CDU, BE and PAN. */
const NAMED = ['AD', 'PS', 'CH', 'IL', 'L', 'CDU', 'BE', 'PAN'];

/** "a esquerda" for PS with the four small ones, else the parties' names. */
export function listName(parties: readonly string[], locale: NowcastLocale): string {
  if (parties.length >= 5 && parties.includes('PS')) return locale === 'pt' ? 'a esquerda' : 'the left';
  return list(parties.map(partyName), locale === 'pt' ? 'e' : 'and');
}

/** The list that would gain the most from running together. */
export function listsTitle(rows: readonly ListRow[], locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const best = [...rows].sort((a, b) => (b.together - b.apart) - (a.together - a.apart))[0];
  const gain = best ? best.together - best.apart : 0;
  if (!best || gain < 2) return pt ? 'Listas conjuntas quase não mudariam os deputados' : 'Joint lists would hardly change the seats';
  const name = cap(listName(best.parties, locale));
  const plural = !(best.parties.length >= 5 && best.parties.includes('PS'));
  return pt
    ? `${name} numa só lista ${plural ? 'elegeriam' : 'elegeria'} mais ${gain} deputados com os mesmos votos`
    : `${name} on a single list would win ${gain} more seats with the same votes`;
}

// --- poll by poll ------------------------------------------------------------------------

/** The poll that moved the estimate most among those shown, and which way. */
export function pollLogTitle(polls: ReadonlyArray<{ name: string; day: string; change: ByParty }>, parties: readonly string[], locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const moves = polls.flatMap(p => parties.map(party => ({ p, party, by: p.change[party] ?? 0 }))).sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  const top = moves[0];
  if (!top || Math.abs(top.by) < 0.3) return pt ? 'As últimas sondagens quase não mexeram na estimativa' : 'The latest polls hardly moved the estimate';
  const size = Math.abs(top.by).toFixed(1).replace('.', pt ? ',' : '.');
  if (!pt) return `The poll that moved the estimate most was ${top.p.name}’s of ${top.p.day}, which took ${partyName(top.party)} ${top.by < 0 ? 'down' : 'up'} ${size} points`;
  const of = pollsterArt(top.p.name).startsWith('o ') ? 'do' : 'da';
  return `A sondagem que mais mexeu na estimativa foi a ${of} ${top.p.name} de ${top.p.day}, que ${top.by < 0 ? 'tirou' : 'deu'} ${size} ${size === '1,0' ? 'ponto' : 'pontos'} ${aArt(top.party)}`;
}

// --- a seat the polls do not see ---------------------------------------------------------

/** "85 de cada 100 resultados possíveis", never 0 or 100 for what is only rare or likely. */
function ofHundred(share: number, pt: boolean): string {
  if (share > 0 && share < 0.01) return pt ? 'menos de 1' : 'under 1';
  if (share < 1 && share > 0.99) return pt ? 'mais de 99' : 'over 99';
  return String(Math.round(100 * share));
}

/** What a party the model leaves out would change if it kept its votes, and with three quarters of them. */
export function outsideLine(party: ContextOutside, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const whole = party.keeps.find(k => k.part === 1);
  const part = party.keeps.find(k => k.part === 0.75);
  const intro = pt
    ? `${Art(party.party)}, que elegeu ${party.had} ${party.had === 1 ? 'deputado' : 'deputados'} em ${party.year} (${party.circle}), não aparece nas sondagens e fica fora desta estimativa.`
    : `${partyName(party.party)}, which won ${party.had} ${party.had === 1 ? 'seat' : 'seats'} in ${party.year} (${party.circle}), does not appear in the polls and is left out of this estimate.`;
  if (!whole) return intro;
  // Whose seat it would be, when one party is the usual answer.
  const [first] = Object.entries(whole.from).sort((a, b) => b[1] - a[1]);
  const lost = Object.values(whole.from).reduce((sum, x) => sum + x, 0);
  const at = first && first[1] > 0.5 * lost ? (pt ? `, a maior parte das vezes à custa ${deArt(first[0])}` : `, most often at ${partyName(first[0])}’s expense`) : '';
  const again = pt
    ? `Com a mesma percentagem de votos, voltaria a ${party.had === 1 ? 'elegê-lo' : 'eleger pelo menos um'} em ${ofHundred(whole.wins, pt)} de cada 100 resultados possíveis${at}.`
    : `With the same share of the vote it would win ${party.had === 1 ? 'it' : 'at least one'} again in ${ofHundred(whole.wins, pt)} of 100 possible results${at}.`;
  const less = !part ? '' : pt ? ` Com três quartos dessa percentagem, em ${ofHundred(part.wins, pt)}.` : ` With three quarters of that share, in ${ofHundred(part.wins, pt)}.`;
  return `${intro} ${again}${less}`;
}

// --- without each firm -------------------------------------------------------------------

/** The party most often first; the ties are nobody's. */
export function mostOftenFirst(first: ByParty): string {
  return Object.entries(first).filter(([p]) => p !== 'tie').sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

/** Whether leaving one firm out changes who is most often first. */
export function firmsTitle(firms: { all: { first: ByParty }; without: ReadonlyArray<{ name: string; first: ByParty }> }, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const now = mostOftenFirst(firms.all.first);
  const others = firms.without.map(f => ({ name: f.name, leads: mostOftenFirst(f.first) })).filter(f => f.leads !== now);
  if (others.length === 0) return pt ? `Sem qualquer uma das empresas, ${art(now)} continuaria à frente` : `Leave out any one pollster and ${partyName(now)} would still be ahead`;
  const same = others.every(o => o.leads === others[0].leads);
  const names = others.map(o => (pt ? `sem ${pollsterArt(o.name)}` : `without ${o.name}`));
  if (same) return pt ? `${cap(list(names, 'ou'))}, quem estaria à frente era ${art(others[0].leads)}` : `${cap(list(names, 'or'))}, ${partyName(others[0].leads)} would be ahead`;
  return pt ? 'Quem está à frente depende das empresas que se contam' : 'Who is ahead depends on which pollsters are counted';
}

// --- the last governments ----------------------------------------------------------------

export interface GovernmentLine {
  name: string;
  /** "Costa, 2015". */
  label: string;
  party: string;
  now: boolean;
  months: number;
  /** The line: months since the election and points above or below its result, from (0, 0). */
  path: Array<[number, number]>;
  /** Where it ends: the next election, or today. */
  end: number;
  /** The polls around the point the government in office has reached; null if it was over by then. */
  same: number | null;
  /** The year of the vote that ended it, and whether its party came first; null while in office. */
  next: string | null;
  first: boolean | null;
}

const surname = (name: string) => name.replace(/\s+[IVX]+$/, '');

/**
 * The governments as lines. The one in office ends on today's estimate (`today`, the page's own
 * figure), so the block and the rest of the page never say two things.
 */
export function governmentLines(governments: readonly ContextGovernment[], today: number): GovernmentLine[] {
  const age = governments.find(g => g.end == null)?.months ?? 0;
  return governments.map(g => {
    const now = g.end == null;
    const end = now ? today : g.next ?? 0;
    const inside = g.quarters.filter(q => q.month < g.months - 0.75);
    const path: Array<[number, number]> = [[0, 0], ...inside.map(q => [q.month, q.gap] as [number, number])];
    // The last polls of a government that fell belong before the vote that ended it.
    const late = g.quarters.find(q => q.month >= g.months - 0.75);
    if (late && !now) path.push([Math.max(path.at(-1)![0], g.months - 0.75), late.gap]);
    path.push([g.months, end]);
    const same = now ? today : g.months < age - 1.5 ? null : g.quarters.find(q => Math.abs(q.month - age) <= 1.5)?.gap ?? null;
    return { name: g.name, label: `${surname(g.name)}, ${g.start.slice(0, 4)}`, party: g.party, now, months: g.months, path, end, same, next: g.end?.slice(0, 4) ?? null, first: g.next_first };
  });
}

/** How this government compares with the earlier ones after the same number of months. */
export function governmentsTitle(lines: readonly GovernmentLine[], locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const now = lines.find(l => l.now);
  const others = lines.filter(l => !l.now && l.same != null);
  const months = now ? Math.floor(now.months) : 0;
  if (!now || others.length < 2 || months < 2) return pt ? 'O partido do governo nas sondagens, governo a governo' : 'The governing party in the polls, government by government';
  const down = now.end < 0;
  if (Math.abs(now.end) < 1) return pt ? `Ao fim de ${months} meses, ${art(now.party)} está perto do resultado que levou ao governo` : `After ${months} months, ${partyName(now.party)} is close to the result that put it in office`;
  const beyond = others.filter(o => (down ? o.same! < now.end : o.same! > now.end)).sort((a, b) => Math.abs(b.same!) - Math.abs(a.same!));
  const verb = pt ? (down ? 'perdido' : 'ganho') : (down ? 'lost' : 'gained');
  if (beyond.length === 0) {
    const since = lines.map(l => l.label.slice(-4)).sort()[0];
    return pt ? `Nenhum governo desde ${since} tinha ${verb} tanto ao fim de ${months} meses` : `No government since ${since} had ${verb} as much after ${months} months`;
  }
  if (beyond.length <= 2) {
    // The year only where the same person led more than one government.
    const who = beyond.map(b => {
      const person = b.label.split(',')[0];
      const twice = lines.filter(l => l.label.split(',')[0] === person).length > 1;
      return `${pt ? 'de ' : ''}${person}${twice ? `${pt ? ' em ' : ' in '}${b.label.slice(-4)}` : ''}`;
    });
    return pt
      ? `Ao fim de ${months} meses, só ${beyond.length === 1 ? 'o governo' : 'os governos'} ${list(who, 'e')} ${beyond.length === 1 ? 'tinha' : 'tinham'} ${verb} mais`
      : `After ${months} months, only the ${beyond.length === 1 ? 'government' : 'governments'} of ${list(who, 'and')} had ${verb} more`;
  }
  return pt ? `Ao fim de ${months} meses, ${beyond.length} dos ${others.length} governos anteriores tinham ${verb} mais` : `After ${months} months, ${beyond.length} of the ${others.length} governments before it had ${verb} more`;
}

/** How the governments that had lost more by now ended: one sentence, facts only. */
export function whatFollowed(lines: readonly GovernmentLine[], locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const now = lines.find(l => l.now);
  if (!now || now.end > -1) return '';
  const lower = lines.filter(l => !l.now && l.same != null && l.same < now.end && l.next != null).sort((a, b) => a.next!.localeCompare(b.next!));
  const each = lower.map((l, i) => {
    const person = l.label.split(',')[0];
    if (pt) return `${i === 0 ? 'o partido' : 'o'} de ${person} ${l.first ? 'voltou a ficar em primeiro' : 'perdeu'} em ${l.next}`;
    return `${person}’s ${i === 0 ? 'party ' : ''}${l.first ? 'came first again' : 'lost'} in ${l.next}`;
  });
  return each.length ? `${cap(list(each, pt ? 'e' : 'and'))}.` : '';
}

// --- how far the vote is -----------------------------------------------------------------

/** The margin is for a vote today: how much further off the polls were one to two years before. */
export function distanceLine(distance: readonly ContextDistance[], locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const near = distance.find(d => d.days[0] === 0);
  const far = distance.find(d => d.days[0] === 365);
  if (!near || !far || far.error <= near.error) return pt ? 'A margem é para uma eleição hoje.' : 'The margin is for a vote today.';
  const n = (v: number) => v.toFixed(1).replace('.', pt ? ',' : '.');
  return pt
    ? `A margem é para uma eleição hoje. Nas últimas ${near.elections === 6 ? 'seis' : near.elections} legislativas, as sondagens das duas semanas finais falharam cada grande partido por ${n(near.error)} pontos em média, e as de um a dois anos antes por ${n(far.error)}.`
    : `The margin is for a vote today. In the last ${near.elections === 6 ? 'six' : near.elections} elections, polls from the final two weeks missed each large party by ${n(near.error)} points on average, and those from one to two years before by ${n(far.error)}.`;
}

/** Any two of the three largest against 116: who can bring a government down. */
export function blockingLine(share: number, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const often = share >= 0.995 ? (pt ? 'sempre' : 'every time') : pt ? `em ${Math.round(100 * share)}% dos casos` : `in ${Math.round(100 * share)}% of cases`;
  return pt
    ? `Um governo cai com 116 votos contra, e quaisquer dois dos três maiores partidos chegam lá ${often}.`
    : `A government falls with 116 votes against it, and any two of the three largest parties get there ${often}.`;
}
