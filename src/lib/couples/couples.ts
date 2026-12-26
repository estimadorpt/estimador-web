/**
 * The couples page (/populacao/casais): who lives with whom, and who would if every couple in Portugal were
 * paired again at random. The counts are `data/build-only/couples/`
 * (scripts/build-couples.py): small enough for the page to carry them all.
 */
import { POPULATION_RELEASE } from '@/lib/config/population';

export const COUPLES_DATA = `data/build-only/couples/couples-v${POPULATION_RELEASE}.json`;

/** What the page compares, and how many answers each has. */
export const SIZES = { edu: 4, field: 14 } as const;
export type Trait = keyof typeof SIZES;
export const TRAITS = Object.keys(SIZES) as Trait[];
export const WHO = ['woman', 'man'] as const;
export type Who = (typeof WHO)[number];
/** The reader's age: everybody, then from 15, 35, 50 and 65. */
export const AGES = ['all', '15', '35', '50', '65'] as const;
export type Age = (typeof AGES)[number];

type Pair = readonly [readonly number[], readonly number[]];
export type Tables = Record<Trait, Record<Who, readonly Pair[]>>;
/** Code, name, couples, same education, the same at random, she has more, both work, same field, the same at random. */
export type PackedPlace = readonly [string, string, number, number, number, number, number, number, number];
export interface CouplesFile { schema: 1; release: string; couples: number; tables: Tables; places: readonly PackedPlace[] }

/** What the reader says about themselves. */
export interface Me { trait: Trait; who: Who; age: Age; answer: number }

/** Of the partners of people like the reader: how many give each answer, as they are and at random. */
export interface Partners { total: number; real: readonly number[]; chance: readonly number[] }

/** A group of fewer couples has no shares. */
export const FEWEST = 100;
/** Fields of work are for all ages: who is with whom comes from INE's sample, too small to split. */
export const agesFor = (trait: Trait): readonly Age[] => (trait === 'field' ? AGES.slice(0, 1) : AGES);

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

export function partnersOf(tables: Tables, { trait, who, age, answer }: Me): Partners {
  const n = SIZES[trait];
  const [real, chance] = tables[trait][who][AGES.indexOf(age)].map(t => t.slice(answer * n, (answer + 1) * n));
  return { total: sum(real), real: real.map(x => x / sum(real)), chance: chance.map(x => x / sum(chance)) };
}

/** Each field of work: how many of its people have a partner in it, most times above chance first. `of100` has the same two figures as the hundred squares count them, so the list and the sentence never differ. */
export function fields(tables: Tables, who: Who): Array<{ field: number; real: number; chance: number; of100: readonly [number, number] }> {
  return Array.from({ length: SIZES.field }, (_, field) => {
    const p = partnersOf(tables, { trait: 'field', who, age: 'all', answer: field });
    return { field, real: p.real[field], chance: p.chance[field], of100: [hundred(p.real)[field], hundred(p.chance)[field]] as const };
  }).sort((a, b) => b.real / b.chance - a.real / a.chance);
}

/** Shares as whole squares that add up to a hundred, by largest remainder. */
export function hundred(shares: readonly number[]): number[] {
  const out = shares.map(s => Math.floor(s * 100 + 1e-9));
  const order = shares.map((s, i) => [s * 100 - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; sum(out) < 100; k++) out[order[k % order.length][1]]++;
  return out;
}

/**
 * Where each of the hundred squares stands, as [row, place in the row], before and after the couples are
 * shuffled. A square keeps its row when it can, so what moves is the difference.
 */
export function squares(real: readonly number[], chance: readonly number[]): Array<{ from: [number, number]; to: [number, number] }> {
  const [a, b] = [hundred(real), hundred(chance)];
  const spare: Array<[number, number]> = [];
  b.forEach((n, row) => { for (let i = a[row]; i < n; i++) spare.push([row, i]); });
  return a.flatMap((n, row) => Array.from({ length: n }, (_, i) => ({ from: [row, i] as [number, number], to: i < b[row] ? [row, i] as [number, number] : spare.shift()! })));
}

export interface Place { code: string; name: string; couples: number; sameEdu: number; sameEduChance: number; sheMore: number; working: number; sameField: number; sameFieldChance: number }
export function readPlace([code, name, couples, sameEdu, sameEduChance, sheMore, working, sameField, sameFieldChance]: PackedPlace): Place {
  return { code, name, couples, sameEdu: sameEdu / couples, sameEduChance: sameEduChance / couples, sheMore: sheMore / couples, working, sameField: sameField / working, sameFieldChance: sameFieldChance / working };
}
/** The whole country, from its municipalities. */
export function country(places: readonly PackedPlace[]): Place {
  const t = places.reduce((all, p) => all.map((x, i) => x + (p[i + 2] as number)), Array(7).fill(0) as number[]);
  return readPlace(['', '', ...t] as unknown as PackedPlace);
}

/** The reader's choices in the address: "#field.woman.35.0", then the municipality. */
export const meHash = (me: Me, place: string | null) => `#${me.trait}.${me.who}.${me.age}.${me.answer}${place ? `~${place}` : ''}`;
export function readMeHash(hash: string): { me: Me; place: string | null } | null {
  const [choices, place = null] = hash.replace(/^#/, '').split('~');
  const [trait, who, age, answer] = choices.split('.') as [Trait, Who, Age, string];
  if (!TRAITS.includes(trait) || !WHO.includes(who) || !agesFor(trait).includes(age) || !/^\d{1,2}$/.test(answer ?? '') || Number(answer) >= SIZES[trait]) return null;
  return { me: { trait, who, age, answer: Number(answer) }, place: place && /^\d{4}$/.test(place) ? place : null };
}

/** What is wrong with a couples file, or null. */
export function couplesProblem(value: unknown): string | null {
  const f = value as CouplesFile;
  if (f?.schema !== 1 || f.release !== POPULATION_RELEASE) return `couples: not release ${POPULATION_RELEASE}`;
  for (const trait of TRAITS) for (const who of WHO) {
    const ages = f.tables?.[trait]?.[who];
    if (ages?.length !== agesFor(trait).length || ages.some(pair => pair.length !== 2 || pair.some(t => t.length !== SIZES[trait] ** 2))) return `couples: ${trait} by ${who} is incomplete`;
    // Every group the reader can choose has enough couples to be shown.
    for (const age of agesFor(trait)) for (let answer = 0; answer < SIZES[trait]; answer++) {
      if (partnersOf(f.tables, { trait, who, age, answer }).total < FEWEST) return `couples: too few for ${trait}.${who}.${age}.${answer}`;
    }
  }
  return f.places?.length === 308 && f.places.every(p => p.length === 9) ? null : 'couples: not 308 municipalities';
}

/** What the page opens on: women of 35 to 49 with a degree. */
export const OPENING: Me = { trait: 'edu', who: 'woman', age: '35', answer: 3 };
