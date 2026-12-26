/**
 * "In how many homes…?" (/populacao/casas): a question is a set of homes and what is asked of them,
 * and its answer is a sum over `public/data/homes/homes-v….json` (scripts/build-homes.py), which counts
 * the synthetic population's private households in each municipality by the facts below.
 */
import { POPULATION_RELEASE } from '@/lib/config/population';

export const HOMES_DATA = `/data/homes/homes-v${POPULATION_RELEASE}.json`;

export interface HomesFile {
  schema: 1;
  release: string;
  /** Every private household in the release. */
  homes: number;
  /** The name of each bit of a kind. */
  facts: readonly string[];
  /** Every combination of facts that exists, the commonest first. */
  kinds: readonly number[];
  /** Code, name, the steps from one kind of the list to the next, and the homes of each. */
  places: ReadonlyArray<readonly [string, string, readonly number[], readonly number[]]>;
}

/** The parts of the sentence, in its order. The first two say which homes; the rest is what is asked of them. */
export const CHOICES = {
  who: ['any', 'kid12', 'kid18', 'loneParent', 'young', 'worker', 'old65', 'alone', 'old75alone'],
  tenure: ['any', 'owned', 'rented'],
  work: ['any', 'allAway', 'otherTown', 'hotels', 'jobless', 'nobodyWorks', 'pension'],
  ages: ['any', 'no65', 'some65', 'all65', 'youngWithParent'],
  access: ['any', 'noAccess'],
} as const;

export type Part = keyof typeof CHOICES;
export type Choice<P extends Part> = (typeof CHOICES)[P][number];
export type Question = { [P in Part]: Choice<P> };

export const PARTS = Object.keys(CHOICES) as Part[];
const BASE: readonly Part[] = ['who', 'tenure'];

/** The facts a choice needs; "!" is a fact it must not have. */
const NEEDS: { [P in Part]: Record<Exclude<Choice<P>, 'any'>, readonly string[]> } = {
  who: {
    kid12: ['kid12'], kid18: ['kid18'], loneParent: ['kid18', 'oneAdult'], young: ['young'], worker: ['worker'],
    old65: ['old65'], alone: ['alone'], old75alone: ['alone', 'old75'],
  },
  tenure: { owned: ['owned'], rented: ['rented'] },
  work: {
    allAway: ['allAway'], otherTown: ['otherTown'], hotels: ['hotels'], jobless: ['jobless'], nobodyWorks: ['!worker'], pension: ['pension'],
  },
  ages: { no65: ['!old65'], some65: ['old65'], all65: ['all65'], youngWithParent: ['youngWithParent'] },
  access: { noAccess: ['noAccess'] },
};

export const EVERY_HOME: Question = { who: 'any', tenure: 'any', work: 'any', ages: 'any', access: 'any' };

/** The questions the page offers ready made, the first being the one it opens on. */
export const READY = {
  school: { ...EVERY_HOME, who: 'kid12', work: 'allAway', ages: 'no65' },
  stairs: { ...EVERY_HOME, who: 'old75alone', access: 'noAccess' },
  pension: { ...EVERY_HOME, who: 'kid18', work: 'pension' },
  tenants: { ...EVERY_HOME, tenure: 'rented', ages: 'all65' },
  hotels: { ...EVERY_HOME, who: 'worker', work: 'hotels' },
  parents: { ...EVERY_HOME, who: 'young', ages: 'youngWithParent' },
} as const satisfies Record<string, Question>;
export type Ready = keyof typeof READY;

export const sameQuestion = (a: Question, b: Question) => PARTS.every(p => a[p] === b[p]);
/** Whether anything is asked of the homes; if not, the answer is how many of all homes they are. */
export const asksSomething = (q: Question) => PARTS.some(p => !BASE.includes(p) && q[p] !== 'any');

export interface Answer { homes: number; of: number }
export interface PlaceAnswer extends Answer { code: string; name: string }
export interface Reading extends Answer { places: PlaceAnswer[] }

type Test = (kind: number) => boolean;

function test(file: HomesFile, q: Question, parts: readonly Part[]): Test {
  let must = 0;
  let mustNot = 0;
  for (const part of parts) {
    const choice = q[part];
    if (choice === 'any') continue;
    for (const need of (NEEDS[part] as Record<string, readonly string[]>)[choice]) {
      const bit = file.facts.indexOf(need.replace('!', ''));
      if (bit < 0) throw new Error(`The homes file has no fact "${need}"`);
      if (need.startsWith('!')) mustNot |= 1 << bit;
      else must |= 1 << bit;
    }
  }
  return kind => (kind & must) === must && (kind & mustNot) === 0;
}

/** The answer to a question in the country and in each municipality. */
export function readQuestion(file: HomesFile, q: Question): Reading {
  const inBase = asksSomething(q) ? test(file, q, BASE) : () => true;
  const asked = test(file, q, PARTS);
  // 0: not among the homes in question; 1: among them; 2: and what is asked is true of it.
  const says = file.kinds.map(kind => (asked(kind) ? 2 : inBase(kind) ? 1 : 0));
  const total = { homes: 0, of: 0 };
  const places = file.places.map(([code, name, steps, counts]) => {
    let at = -1;
    let homes = 0;
    let of = 0;
    steps.forEach((step, i) => {
      at += step;
      if (says[at] > 0) of += counts[i];
      if (says[at] === 2) homes += counts[i];
    });
    total.homes += homes;
    total.of += of;
    return { code, name, homes, of };
  });
  return { ...total, places };
}

export const share = (a: Answer) => (a.of > 0 ? (100 * a.homes) / a.of : 0);

/** A municipality with fewer homes than this in the question has no share of its own. */
export const FEWEST = 100;
/** And with fewer than this it is not listed among the highest and the lowest. */
export const FEWEST_LISTED = 1000;

/** The municipalities where the share is highest and lowest, `n` of each. */
export function ends(places: readonly PlaceAnswer[], n = 5): { most: PlaceAnswer[]; least: PlaceAnswer[] } {
  const sorted = places.filter(p => p.of >= FEWEST_LISTED).sort((a, b) => share(b) - share(a) || a.code.localeCompare(b.code));
  return sorted.length < 2 * n ? { most: [], least: [] } : { most: sorted.slice(0, n), least: sorted.slice(-n).reverse() };
}

/** The most bands the map draws. */
export const BANDS = 5;
const WIDTHS = [1, 2, 5, 10, 20];

/**
 * The map's bands, as the shares where one ends and the next begins: whole numbers, evenly apart, over the
 * range that nine in ten municipalities are in. The first and last bands are open.
 */
export function bandCuts(places: readonly PlaceAnswer[]): number[] {
  const shares = places.filter(p => p.of >= FEWEST).map(share).sort((a, b) => a - b);
  if (shares.length === 0) return [];
  const at = (q: number) => shares[Math.round(q * (shares.length - 1))];
  const low = at(0.05);
  const high = at(0.95);
  for (const width of WIDTHS) {
    const first = (Math.floor(low / width) + 1) * width;
    const cuts = Array.from({ length: BANDS - 1 }, (_, i) => first + i * width);
    if (cuts[BANDS - 2] + width >= high || width === WIDTHS[WIDTHS.length - 1]) return cuts.filter(c => c < 100 && c <= high);
  }
  return [];
}

export const bandOf = (a: Answer, cuts: readonly number[]) => cuts.filter(c => share(a) >= c).length;

/** The question and the municipality in the address: `#kid12.any.allAway.no65.any~1009`. */
export function questionHash(q: Question, place: string | null): string {
  return `#${PARTS.map(p => q[p]).join('.')}${place ? `~${place}` : ''}`;
}

export function readQuestionHash(hash: string): { question: Question; place: string | null } | null {
  // Some apps escape the "~" of a shared link; nothing else in it can be escaped, so a broken escape never throws.
  const [choices, place] = hash.replace(/^#/, '').replace(/%7e/i, '~').split('~');
  const words = choices.split('.');
  if (words.length !== PARTS.length || !PARTS.every((p, i) => (CHOICES[p] as readonly string[]).includes(words[i]))) return null;
  return {
    question: Object.fromEntries(PARTS.map((p, i) => [p, words[i]])) as Question,
    place: place && /^\d{4}$/.test(place) ? place : null,
  };
}

/** What is wrong with a file, or null: the build and the browser refuse one they cannot read. */
export function homesProblem(value: unknown): string | null {
  const file = value as HomesFile;
  if (file?.schema !== 1 || !Array.isArray(file.kinds) || !Array.isArray(file.places)) return 'not a homes file';
  if (file.places.length !== 308) return `${file.places.length} municipalities, expected 308`;
  const counted = file.places.reduce((sum, p) => sum + p[3].reduce((a, b) => a + b, 0), 0);
  return counted === file.homes ? null : `${counted} homes counted, the file says ${file.homes}`;
}
