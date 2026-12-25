/**
 * "Quem votou em quem": how each kind of voter voted in 2025, read from the simulator's group
 * file (`simulator-groups.json`, estimador-elections `src/voter_groups.py`): the residents of each
 * district by sex, age, education and what they did, which add up to the census and to the
 * official result.
 *
 * The page needs the file's margins (`precision`, version 2). Without them `voterGroups` returns
 * null and the page is empty, unlisted and out of the sitemap.
 */
import { ABSTENTION } from './simulator/engine';
import type { GroupData, GroupPrecision } from './simulator/groups';
import { seatRank } from './simulator/hemicycle';

/** The 20 districts and autonomous regions together, before each of them. */
export const COUNTRY = 'Portugal';
/** Any sex, any age or any education. */
export const ALL = 'all';
/** Small lists, blank and null votes together. */
export const REST = 'OUT';
export type Sex = 'all' | 'women' | 'men';
export type Level = 'all' | 'basic' | 'secondary' | 'tertiary';

export interface Group { sex: Sex; band: string; edu: Level }

export interface VoterGroups {
  sexes: string[];
  bands: string[];
  levels: string[];
  parties: string[];
  options: string[];
  places: string[];
  /** Residents by place, group (sex, band, education) and option. */
  cells: number[][][];
  precision: GroupPrecision;
}

/** A share with its 90% margin, and the official share of the whole place. */
export interface Share { share: number; low: number; high: number; place: number }
export interface PartyShare extends Share { list: string }

export interface GroupReading {
  residents: number;
  voters: number;
  /** Who stayed at home, out of the group's residents. */
  away: Share;
  /** The parties out of the group's votes, largest first; JPP only where it stood. */
  parties: PartyShare[];
  rest: { share: number; place: number };
  /** Whether the first party's lead is clear of the margin. */
  clear: boolean;
}

/** A lead is told as one from the low end of its 90% margin: ahead in at least 95 of 100 possible results. */
export const CLEAR = 0.95;
/** JPP has a line of its own from this share of a place's votes: in Madeira. */
const OWN_LINE = 0.02;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const logit = (p: number) => { const q = Math.min(1 - 1e-6, Math.max(1e-6, p)); return Math.log(q / (1 - q)); };
const unlogit = (z: number) => 1 / (1 + Math.exp(-z));

/** The page's table, with everyone of 65 or more in one band; null for a file without margins. */
export function voterGroups(data: GroupData | null | undefined): VoterGroups | null {
  const p = data?.precision;
  if (!data || !p) return null;
  const bandOf = (age: string) => (p.bands.includes(age) ? p.bands.indexOf(age) : p.bands.length - 1);
  const add = (rows: number[][][]) => rows[0].map((row, g) => row.map((_, o) => sum(rows.map(r => r[g][o]))));
  const districts = data.circles.map(({ cells }) => {
    const out = Array.from({ length: data.sex.length * p.bands.length * data.edu.length }, () => data.options.map(() => 0));
    cells.forEach((row, i) => {
      const edu = i % data.edu.length;
      const age = Math.floor(i / data.edu.length) % data.age.length;
      const sex = Math.floor(i / (data.edu.length * data.age.length));
      const to = out[(sex * p.bands.length + bandOf(data.age[age])) * data.edu.length + edu];
      row.forEach((n, o) => { to[o] += n; });
    });
    return out;
  });
  return {
    sexes: data.sex, bands: p.bands, levels: data.edu, parties: p.parties, options: data.options,
    places: [COUNTRY, ...data.circles.map(c => c.name)],
    cells: [add(districts), ...districts],
    precision: p,
  };
}

/** The 36 smallest groups, in the file's order. */
export function smallestGroups(v: VoterGroups): Group[] {
  return v.sexes.flatMap(sex => v.bands.flatMap(band => v.levels.map(edu => ({ sex, band, edu }) as Group)));
}

export const within = (small: Group, g: Group) =>
  (g.sex === ALL || g.sex === small.sex) && (g.band === ALL || g.band === small.band) && (g.edu === ALL || g.edu === small.edu);

/** The group's row in the margins, where a total comes before what it adds up. */
function marginRow(v: VoterGroups, g: Group): number {
  const at = (list: string[], x: string) => (x === ALL ? 0 : 1 + list.indexOf(x));
  return (at(v.sexes, g.sex) * (v.bands.length + 1) + at(v.bands, g.band)) * (v.levels.length + 1) + at(v.levels, g.edu);
}

function countsOf(v: VoterGroups, place: number, g: Group): number[] {
  const groups = smallestGroups(v);
  const own = v.cells[place].filter((_, i) => within(groups[i], g));
  return v.options.map((_, o) => sum(own.map(row => row[o])));
}

/** Each option out of the votes, and ABS out of the residents. */
function sharesOf(v: VoterGroups, counts: number[]): number[] {
  const away = v.options.indexOf(ABSTENTION);
  const residents = sum(counts);
  return counts.map((n, o) => n / (o === away ? residents : residents - counts[away]));
}

/**
 * The chance that `a` is really ahead of `b`, from their margins. What one gains the other tends to lose, so
 * their gap is less sure than two margins apart would have it: by the ratio of two shares of one sample. On
 * the country's own groups, where the file has the chance itself, this is half a point off on average.
 */
export function leadChance(a: Omit<Share, 'place'>, b: Omit<Share, 'place'>): number {
  const gap = a.share - b.share;
  const apart = Math.hypot(a.high - a.low, b.high - b.low) / (2 * HALF);
  const together = Math.sqrt((a.share + b.share - gap ** 2) / (a.share * (1 - a.share) + b.share * (1 - b.share)));
  const z = gap / Math.max(apart * together, 1e-9);
  // The normal tail to within 1e-5 (Abramowitz and Stegun 26.2.16).
  const t = 1 / (1 + 0.33267 * Math.abs(z));
  const tail = (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * (0.4361836 * t - 0.1201676 * t ** 2 + 0.937298 * t ** 3);
  return z >= 0 ? 1 - tail : tail;
}

/** Half of a 90% margin, in standard deviations. */
const HALF = 1.645;

/** What one district adds to a group's margin on the logit scale: nothing for its whole population, which has the official result. */
function districtStray(v: VoterGroups, option: string, g: Group): number {
  const stray = v.precision.district_stray[option === ABSTENTION || option === 'JPP' ? option : 'parties'];
  return Math.hypot(g.sex === ALL ? 0 : stray.sex, g.band === ALL ? 0 : stray.age, g.edu === ALL ? 0 : stray.edu);
}

/**
 * What one group did in one place. The file has margins for the country alone: a district keeps their width
 * on the logit scale, plus what the gaps between groups differ from one district to the next.
 */
export function readGroup(v: VoterGroups, group: Group, place = COUNTRY): GroupReading {
  const at = Math.max(0, v.places.indexOf(place));
  const everyone: Group = { sex: ALL, band: ALL, edu: ALL };
  const counts = countsOf(v, at, group);
  const [here, country, all] = [counts, countsOf(v, 0, group), countsOf(v, at, everyone)].map(c => sharesOf(v, c));
  const row = marginRow(v, group);
  const share = (o: number): Share => {
    const [low, high] = [v.precision.low[row][o] / 100, v.precision.high[row][o] / 100];
    const stray = at === 0 ? 0 : HALF * districtStray(v, v.options[o], group);
    const end = (percent: number, sign: 1 | -1) => (at === 0 ? percent
      : unlogit(logit(here[o]) + sign * Math.hypot(Math.max(0, sign * (logit(percent) - logit(country[o]))), stray)));
    return { share: here[o], place: all[o], low: Math.min(here[o], end(low, -1)), high: Math.max(here[o], end(high, 1)) };
  };
  const named = v.options.map((o, i) => ({ o, i })).filter(({ o, i }) => v.parties.includes(o) || (o === 'JPP' && all[i] >= OWN_LINE));
  const away = v.options.indexOf(ABSTENTION);
  const others = v.options.map((_, i) => i).filter(i => i !== away && !named.some(n => n.i === i));
  const parties = named.map(({ o, i }) => ({ list: o, ...share(i) })).sort((a, b) => b.share - a.share || seatRank(a.list) - seatRank(b.list));
  return {
    residents: sum(counts),
    voters: sum(counts) - counts[away],
    away: share(away),
    parties,
    rest: { share: sum(others.map(i => here[i])), place: sum(others.map(i => all[i])) },
    clear: (at === 0 ? Math.max(...v.precision.first[row]) : leadChance(parties[0], parties[1])) >= CLEAR,
  };
}

/** The group's votes as a hundred whole ones: its parties, largest first, and everything else last. */
export function hundredVotes(r: GroupReading): Array<{ list: string; n: number }> {
  const parts = [...r.parties.map(p => ({ list: p.list, share: p.share })), { list: REST, share: r.rest.share }]
    .map(p => ({ ...p, n: Math.floor(100 * p.share) }));
  const left = 100 - sum(parts.map(p => p.n));
  const next = [...parts].sort((a, b) => (100 * b.share - b.n) - (100 * a.share - a.n));
  next.slice(0, left).forEach(p => { p.n += 1; });
  return parts.map(({ list, n }) => ({ list, n }));
}

/** The largest margin any group reaches anywhere, rounded up to ten points: one scale for every reading. */
export function scaleTop(v: VoterGroups): number {
  const top = Math.max(...v.places.flatMap(place => smallestGroups(v).map(g => Math.max(...readGroup(v, g, place).parties.map(p => p.high)))));
  return Math.ceil(10 * top) / 10;
}

export interface Electorate {
  /** A party, ALL for every voter, or ABS for who stayed at home. */
  list: string;
  /** The part of its votes from each age band, then from women, then from graduates. */
  parts: Array<{ share: number; low: number; high: number }>;
}

/** Where the votes come from: everyone's first, then each party's, and last the people who stayed at home. */
export function electorates(v: VoterGroups): Electorate[] {
  const groups = smallestGroups(v);
  const away = v.options.indexOf(ABSTENTION);
  const tests: Array<(g: Group) => boolean> = [...v.bands.map(b => (g: Group) => g.band === b), g => g.sex === 'women', g => g.edu === 'tertiary'];
  const rows: Array<[string, (counts: number[]) => number]> = [
    [ALL, c => sum(c) - c[away]],
    ...v.parties.map((p): [string, (c: number[]) => number] => [p, c => c[v.options.indexOf(p)]]),
    [ABSTENTION, c => c[away]],
  ];
  return rows.map(([list, of], i) => {
    const values = v.cells[0].map(of);
    return {
      list,
      parts: tests.map((test, k) => ({
        share: sum(values.filter((_, g) => test(groups[g]))) / sum(values),
        low: v.precision.origins.low[i][k] / 100,
        high: v.precision.origins.high[i][k] / 100,
      })),
    };
  });
}

/** The group and place in an address (`#g=women.25-34.tertiary.Setúbal`), and back; anything unknown is null. */
export const groupHash = (g: Group, place: string) => `#g=${[g.sex, g.band, g.edu, place].map(encodeURIComponent).join('.')}`;

export function readGroupHash(hash: string, v: VoterGroups): { group: Group; place: string } | null {
  const found = /^#g=([^.]+)\.([^.]+)\.([^.]+)\.([^.]+)$/.exec(hash);
  if (!found) return null;
  let parts: string[];
  try { parts = found.slice(1).map(decodeURIComponent); } catch { return null; }
  const [sex, band, edu, place] = parts;
  const known = [[v.sexes, sex], [v.bands, band], [v.levels, edu]].every(([list, x]) => x === ALL || list.includes(x as string));
  return known && v.places.includes(place) ? { group: { sex, band, edu } as Group, place } : null;
}
