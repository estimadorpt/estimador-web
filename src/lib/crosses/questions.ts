/**
 * The crosstab (/populacao/cruzar): any questions about the people of 15 or more in private homes, some in
 * the rows, some in the columns and some choosing who is counted, in the country, a municipality or a
 * parish. The people are `public/data/crosses/v…/` (scripts/build-crosses.py); `count.ts` counts them.
 */
import { POPULATION_RELEASE } from '@/lib/config/population';

export const CROSSES_DATA = `/data/crosses/v${POPULATION_RELEASE}`;

/** The questions and how many answers each has, as the files number them. */
export const SIZES = {
  family: 6, partnerEducation: 4, partnerJob: 4, partnerIndustry: 8, parentsEducation: 4, youngest: 4, sex: 2, age: 7, education: 4, job: 6, occupation: 10,
  industry: 8, contract: 3, place: 5, transport: 5, income: 5, marital: 4, nationality: 2, tenure: 3, rooms: 4, built: 5, access: 2,
} as const;
export type QuestionId = keyof typeof SIZES;
export const QUESTIONS = Object.keys(SIZES) as QuestionId[];
export const isQuestion = (q: string): q is QuestionId => Object.hasOwn(SIZES, q);

/** The questions as the page lists them. */
export const TOPICS = [
  { id: 'person', questions: ['sex', 'age', 'education', 'marital', 'nationality', 'income'] },
  { id: 'work', questions: ['job', 'occupation', 'industry', 'contract', 'place', 'transport'] },
  { id: 'family', questions: ['family', 'youngest', 'partnerEducation', 'partnerJob', 'partnerIndustry', 'parentsEducation'] },
  { id: 'home', questions: ['tenure', 'rooms', 'built', 'access'] },
] as const satisfies ReadonlyArray<{ id: string; questions: readonly QuestionId[] }>;
export type TopicId = (typeof TOPICS)[number]['id'];

export interface CrossesIndex {
  schema: 2;
  release: string;
  /** People of 15 or more in private homes. */
  people: number;
  questions: ReadonlyArray<readonly [string, number]>;
  /** Tables of more than two questions that are already counted. */
  ready: readonly string[];
  /** In the files' order: a municipality's code, name and people, and its parishes of 500 people or more, with theirs. */
  places: ReadonlyArray<readonly [string, string, number, ReadonlyArray<readonly [string, string, number]>]>;
}

/** Questions about the people somebody lives with: INE publishes no table of them. */
const AT_HOME = new Set<QuestionId>(['family', 'partnerEducation', 'partnerJob', 'partnerIndustry', 'parentsEducation', 'youngest']);
export const isAboutHome = (questions: readonly QuestionId[]) => questions.some(q => AT_HOME.has(q));

/** Questions asked only of some people, a 'pair' being somebody whose partner works; the rest are in none of their tables. */
export type Asked = 'adult' | 'worker' | 'couple' | 'pair' | 'parent';
export const ASKED: Partial<Record<QuestionId, Asked>> = {
  partnerEducation: 'couple', partnerJob: 'couple', partnerIndustry: 'pair', parentsEducation: 'parent', education: 'adult',
  occupation: 'worker', industry: 'worker', contract: 'worker', place: 'worker', transport: 'worker',
};
/** People living alone drive to work 5 points less often here than in the census sample, 8 in some regions: not offered. */
const isTooFar = (a: QuestionId, b: QuestionId) => a === 'family' && b === 'transport';
/** What people do is one answer for everyone asked about their work, and what a partner does for everyone asked about theirs. */
const follows = (a: QuestionId, b: QuestionId) => (a === 'job' && ASKED[b] === 'worker') || (a === 'partnerJob' && ASKED[b] === 'pair');
/** Whether two questions say something together. */
export const goTogether = (a: QuestionId, b: QuestionId) => a !== b && ![[a, b], [b, a]].some(([x, y]) => isTooFar(x, y) || follows(x, y));

/** Shares of each row's group, of each column's, of everyone in the table, or the people themselves. */
export const MEASURES = ['rows', 'columns', 'all', 'people'] as const;
export type Measure = (typeof MEASURES)[number];
/** Only people who gave one of these answers are counted. With none, the question leaves nobody out. */
export interface Only { question: QuestionId; answers: readonly number[] }
/** What is counted: a table, whatever the place. */
export interface Cross { rows: readonly QuestionId[]; columns: readonly QuestionId[]; only: readonly Only[] }
/** A figure of the table: the answers of its row and of its column. A row with fewer answers than questions is the subtotal of theirs. */
export interface Cell { row: readonly number[]; column: readonly number[] }
export interface View extends Cross { measure: Measure; /** Four digits for a municipality, six characters for a parish. */ place: string | null; cell: Cell | null }

export const usedBy = ({ rows, columns, only }: Cross): QuestionId[] => [...rows, ...columns, ...only.map(o => o.question)];
/** The filters that leave somebody out. */
export const filtersOf = (cross: Cross) => cross.only.filter(o => o.answers.length > 0 && o.answers.length < SIZES[o.question]);
export const sizeOf = (questions: readonly QuestionId[]) => questions.reduce((n, q) => n * SIZES[q], 1);
/** The most groups and columns a table can have. */
export const MOST = { rows: 2400, columns: 60, cells: 24000 } as const;
const fits = (rows: readonly QuestionId[], columns: readonly QuestionId[]) =>
  sizeOf(rows) <= MOST.rows && sizeOf(columns) <= MOST.columns && sizeOf(rows) * sizeOf(columns) <= MOST.cells;
export const PARTS = ['rows', 'columns', 'only'] as const;
export type Part = (typeof PARTS)[number];

/** The questions that can go in a part of the table, in the place of `instead` when it is given. */
export function choices(cross: Cross, part: Part, instead?: QuestionId): QuestionId[] {
  const others = usedBy(cross).filter(q => q !== instead);
  const put = (list: readonly QuestionId[], q: QuestionId) => (instead ? list.map(x => (x === instead ? q : x)) : [...list, q]);
  return QUESTIONS.filter(q => others.every(o => goTogether(q, o))
    && (part === 'only' || fits(part === 'rows' ? put(cross.rows, q) : cross.rows, part === 'columns' ? put(cross.columns, q) : cross.columns)));
}

/** A group with fewer people than this has no shares. */
export const FEWEST = 100;

/**
 * How far nine in ten shares are from the Census's, in points, by the size of the group and not by how many
 * questions make it. Measured on 26 December 2026 against the census sample, its own noise taken out, on 900
 * random tables of two, three and four questions in the country and the seven regions; and, in places, on INE
 * tables the model was never fitted to, which allow no less than 3.
 */
export function margin(people: number, country: boolean): number {
  if (people >= 10000 && country) return 2;
  return people >= 2000 ? 3 : people >= 500 ? 5 : 8;
}

/** The view in the address: `#sex-education.partnerEducation~1009~03.3~age_12~columns`. */
export function viewHash({ rows, columns, only, place, cell, measure }: View): string {
  const parts = [
    `${rows.join('-')}.${columns.join('-')}`, place ?? '', cell ? `${cell.row.join('')}.${cell.column.join('')}` : '',
    only.map(o => `${o.question}_${o.answers.join('')}`).join('-'), measure === 'rows' ? '' : measure,
  ];
  while (parts.at(-1) === '') parts.pop();
  return `#${parts.join('~')}`;
}

const digits = (text: string, questions: readonly QuestionId[], whole: boolean): number[] | null => {
  const answers = [...text].map(Number);
  const right = (whole ? answers.length === questions.length : answers.length > 0 && answers.length <= questions.length)
    && answers.every((n, i) => Number.isInteger(n) && n < SIZES[questions[i]]);
  return right ? answers : null;
};

export function readViewHash(hash: string): View | null {
  // Some apps escape the "~" of a shared link.
  const [table, place = '', cell = '', filters = '', measure = ''] = hash.replace(/^#/, '').replace(/%7e/gi, '~').split('~');
  const sides = table.split('.').map(side => side.split('-'));
  if (sides.length !== 2 || !sides.flat().every(isQuestion)) return null;
  const [rows, columns] = sides as QuestionId[][];
  const only = filters.split('-').flatMap((filter): Only[] => {
    const [question, answers = ''] = filter.split('_');
    return isQuestion(question) && /^\d*$/.test(answers)
      ? [{ question, answers: [...new Set([...answers].map(Number))].filter(n => n < SIZES[question]).sort() }] : [];
  });
  const used = usedBy({ rows, columns, only });
  if (!used.every((q, i) => used.slice(i + 1).every(o => goTogether(q, o))) || !fits(rows, columns)) return null;
  const [row, column] = cell.split('.').map((text, i) => digits(text, i ? columns : rows, i === 1));
  return {
    rows, columns, only, place: /^\d{4}([0-9A-Z]{2})?$/.test(place) ? place : null, cell: row && column ? { row, column } : null,
    measure: MEASURES.find(m => m === measure) ?? 'rows',
  };
}

/** What is wrong with an index, or null: the build and the browser refuse one they cannot read. */
export function indexProblem(value: unknown): string | null {
  const index = value as CrossesIndex;
  if (index?.schema !== 2 || !Array.isArray(index.questions) || !Array.isArray(index.ready) || !Array.isArray(index.places)) return 'not a crosses index';
  if (JSON.stringify(index.questions) !== JSON.stringify(Object.entries(SIZES))) return 'its questions are not the page’s';
  if (index.places.reduce((sum, place) => sum + place[2], 0) !== index.people) return 'its places do not add up to its people';
  return index.places.length === 308 ? null : `${index.places.length} municipalities, expected 308`;
}
