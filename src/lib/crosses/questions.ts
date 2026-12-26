/**
 * The crosstab (/populacao/cruzar): two questions about the people of 15 or more in private homes, and
 * the share of each group that gives each answer, in the country, a municipality or a parish. The counts
 * are `public/data/crosses/v…/` (scripts/build-crosses.py), read here from their packed bytes.
 */
import { POPULATION_RELEASE } from '@/lib/config/population';

export const CROSSES_DATA = `/data/crosses/v${POPULATION_RELEASE}`;

/** The questions and how many answers each has, in the files' order. */
export const SIZES = {
  family: 6, partnerEducation: 4, partnerJob: 4, partnerIndustry: 8, parentsEducation: 4, youngest: 4, sex: 2, age: 7, education: 4, job: 6, occupation: 10,
  industry: 8, contract: 3, place: 5, transport: 5, income: 5, marital: 4, nationality: 2, tenure: 3, rooms: 4, built: 5, access: 2,
} as const;
export type QuestionId = keyof typeof SIZES;
export const QUESTIONS = Object.keys(SIZES) as QuestionId[];

/** Every pair the files hold, in their order: i before j. */
const PAIRS = QUESTIONS.flatMap((a, i) => QUESTIONS.slice(i + 1).map(b => [a, b] as const));
const CELLS = PAIRS.reduce((sum, [a, b]) => sum + SIZES[a] * SIZES[b], 0);
const START = new Map<string, number>();
PAIRS.reduce((at, [a, b]) => { START.set(`${a}.${b}`, at); return at + SIZES[a] * SIZES[b]; }, 0);

/** Pairs INE publishes itself, for every parish: the model was fitted to these tables. */
const PUBLISHED = new Set<string>([
  ...(['age', 'education', 'job', 'occupation', 'industry', 'contract', 'place', 'transport', 'income', 'marital', 'nationality'] as const).map(q => `sex.${q}`),
  ...(['education', 'job', 'contract', 'income', 'marital'] as const).map(q => `age.${q}`),
  'education.job', 'job.income',
]);
export const isPublished = (a: QuestionId, b: QuestionId) => PUBLISHED.has(`${a}.${b}`) || PUBLISHED.has(`${b}.${a}`);

export interface CrossesIndex {
  schema: 1;
  release: string;
  /** People of 15 or more in private homes. */
  people: number;
  questions: ReadonlyArray<readonly [string, number]>;
  /** Municipality code, name and its parishes (code, name), in the files' order. A parish of under 500 people of 15 or more is not there. */
  places: ReadonlyArray<readonly [string, string, ReadonlyArray<readonly [string, string]>]>;
}

/** A group (one answer to the first question) and how many of it give each answer to the second. */
export interface Row { total: number; counts: readonly number[] }
export type Table = readonly Row[];

/** Questions about the people somebody lives with: INE publishes no table of them, so their margin in a place is the one measured on other questions. */
const AT_HOME = new Set<QuestionId>(['family', 'partnerEducation', 'partnerJob', 'partnerIndustry', 'parentsEducation', 'youngest']);
export const isAboutHome = (a: QuestionId, b: QuestionId) => AT_HOME.has(a) || AT_HOME.has(b);

/** Questions asked only of some people, a 'pair' being somebody whose partner works; the rest are in none of their tables. */
export type Asked = 'couple' | 'pair' | 'parent' | 'worker' | 'adult';
export const ASKED: Partial<Record<QuestionId, Asked>> = {
  partnerEducation: 'couple', partnerJob: 'couple', partnerIndustry: 'pair', parentsEducation: 'parent', education: 'adult',
  occupation: 'worker', industry: 'worker', contract: 'worker', place: 'worker', transport: 'worker',
};
/** People living alone drive to work 5 points less often here than in the census sample, 8 in some regions: not offered. */
const isTooFar = (a: QuestionId, b: QuestionId) => (a === 'family' && b === 'transport') || (a === 'transport' && b === 'family');
/** What people do is one answer for everyone asked about their work, and what a partner does for everyone asked about theirs. */
const follows = (a: QuestionId, b: QuestionId) => (a === 'job' && ASKED[b] === 'worker') || (a === 'partnerJob' && ASKED[b] === 'pair');
/** Whether two questions say something together. */
export const goTogether = (a: QuestionId, b: QuestionId) => a !== b && !isTooFar(a, b) && !follows(a, b) && !follows(b, a);

const inOrder = (a: QuestionId, b: QuestionId) => QUESTIONS.indexOf(a) < QUESTIONS.indexOf(b);

/** The file with a pair's table for the country and every municipality. */
export const pairFile = (a: QuestionId, b: QuestionId) => {
  const [i, j] = [QUESTIONS.indexOf(a), QUESTIONS.indexOf(b)].sort((x, y) => x - y);
  return `${i}-${j}.bin`;
};

/** Counts from an unzipped file: all the low bytes, then the next ones. */
export function unpack(bytes: Uint8Array): Uint32Array {
  const n = bytes.length / 4;
  if (!Number.isInteger(n)) throw new Error('not a crosses file');
  return Uint32Array.from({ length: n }, (_, i) => bytes[i] + bytes[n + i] * 256 + bytes[2 * n + i] * 65536 + bytes[3 * n + i] * 16777216);
}

function tableAt(counts: Uint32Array, start: number, rows: QuestionId, columns: QuestionId): Table {
  const flip = !inOrder(rows, columns);
  const [m, n] = [SIZES[rows], SIZES[columns]];
  return Array.from({ length: m }, (_, r) => {
    const row = Array.from({ length: n }, (_, c) => counts[start + (flip ? c * m + r : r * n + c)]);
    return { total: row.reduce((a, b) => a + b, 0), counts: row };
  });
}

/** A pair's tables from its own file: the country, then each municipality. */
export function pairTables(counts: Uint32Array, rows: QuestionId, columns: QuestionId, places = 309): Table[] {
  const cells = SIZES[rows] * SIZES[columns];
  if (counts.length !== places * cells) throw new Error('not the file of this pair');
  return Array.from({ length: places }, (_, p) => tableAt(counts, p * cells, rows, columns));
}

/** A pair's table in one parish, from its municipality's file; `at` is the parish's place in the index. */
export function parishTable(counts: Uint32Array, at: number, rows: QuestionId, columns: QuestionId): Table {
  if (counts.length % CELLS !== 0 || (at + 1) * CELLS > counts.length) throw new Error('not the file of this municipality');
  const key = inOrder(rows, columns) ? `${rows}.${columns}` : `${columns}.${rows}`;
  return tableAt(counts, at * CELLS + START.get(key)!, rows, columns);
}

export const share = (row: Row, column: number) => (row.total > 0 ? (100 * row.counts[column]) / row.total : 0);

/** A group with fewer people than this has no shares. */
export const FEWEST = 100;

/**
 * How far nine in ten shares are from INE's, in points, by the size of the group: measured on INE tables
 * the model was never fitted to (tenure by household, occupation by industry and age, nationality by age)
 * in the 308 municipalities and, for tenure, in the parishes. The country is against the census sample,
 * pair by pair, the questions about the people one lives with included.
 */
export function margin(total: number, country: boolean): number {
  if (country) return 2;
  return total >= 2000 ? 3 : total >= 500 ? 4 : 5;
}

export interface View { rows: QuestionId; columns: QuestionId; /** Four digits for a municipality, six characters for a parish. */ place: string | null; cell: readonly [number, number] | null }

/** The view in the address: `#education.partnerEducation~1009~3.3`. */
export const viewHash = ({ rows, columns, place, cell }: View) =>
  `#${rows}.${columns}${place || cell ? `~${place ?? ''}` : ''}${cell ? `~${cell.join('.')}` : ''}`;

export function readViewHash(hash: string): View | null {
  // Some apps escape the "~" of a shared link.
  const [pair, place = '', cell = ''] = hash.replace(/^#/, '').replace(/%7e/gi, '~').split('~');
  const [rows, columns, more] = pair.split('.') as QuestionId[];
  if (more !== undefined || !Object.hasOwn(SIZES, rows) || !columns || !Object.hasOwn(SIZES, columns) || !goTogether(rows, columns)) return null;
  const at = /^(\d)\.(\d)$/.exec(cell);
  const found = at && Number(at[1]) < SIZES[rows] && Number(at[2]) < SIZES[columns] ? [Number(at[1]), Number(at[2])] as const : null;
  return { rows, columns, place: /^\d{4}([0-9A-Z]{2})?$/.test(place) ? place : null, cell: found };
}

/** What is wrong with an index, or null: the build and the browser refuse one they cannot read. */
export function indexProblem(value: unknown): string | null {
  const index = value as CrossesIndex;
  if (index?.schema !== 1 || !Array.isArray(index.questions) || !Array.isArray(index.places)) return 'not a crosses index';
  if (JSON.stringify(index.questions) !== JSON.stringify(Object.entries(SIZES))) return 'its questions are not the page’s';
  return index.places.length === 308 ? null : `${index.places.length} municipalities, expected 308`;
}
