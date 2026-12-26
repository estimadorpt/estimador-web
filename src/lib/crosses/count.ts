/** Counting the people of the crosstab, in the browser and at build time. */
import { QUESTIONS, SIZES, filtersOf, sizeOf, type Cell, type Cross, type CrossesIndex, type QuestionId } from './questions';

/** Every count of a table, its rows' answers by its columns', the last question changing fastest. */
export type Counts = Uint32Array;
/** A table in the country, in each municipality and in the place on show. */
export interface Counted { country: Counts; towns: readonly Counts[]; here: Counts }
/** One question's file, unzipped: an answer for each person, of 1, 2 or 4 bits. */
export type Column = Uint8Array;

const inOrder = (questions: readonly QuestionId[]) => [...questions].sort((a, b) => QUESTIONS.indexOf(a) - QUESTIONS.indexOf(b));

/** The file of a table that is already counted, and its questions in the file's order; null when it has to be counted. */
export function readyFile(cross: Cross, ready: readonly string[]): { file: string; order: QuestionId[] } | null {
  if (filtersOf(cross).length > 0) return null;
  const order = inOrder([...cross.rows, ...cross.columns]);
  if (order.length === 2) return { file: `${order.join('-')}.bin`, order };
  const found = ready.find(name => inOrder(name.split('-') as QuestionId[]).join() === order.join());
  return found ? { file: `${found}.bin`, order: found.split('-') as QuestionId[] } : null;
}

/** Counts from an unzipped file of ready tables: all the low bytes, then the next ones. */
export function unpack(bytes: Uint8Array): Uint32Array {
  const n = bytes.length / 4;
  if (!Number.isInteger(n)) throw new Error('not a table of counts');
  return Uint32Array.from({ length: n }, (_, i) => bytes[i] + bytes[n + i] * 256 + bytes[2 * n + i] * 65536 + bytes[3 * n + i] * 16777216);
}

/** Where each cell of a table is when its questions are in another order. */
function reordered(from: readonly QuestionId[], to: readonly QuestionId[]): Uint32Array {
  const step = (questions: readonly QuestionId[], q: QuestionId) => sizeOf(questions.slice(questions.indexOf(q) + 1));
  return Uint32Array.from({ length: sizeOf(to) }, (_, cell) =>
    to.reduce((at, q) => at + (Math.floor(cell / step(to, q)) % SIZES[q]) * step(from, q), 0));
}

/** The tables of a ready file, the country's first, with the page's rows and columns. */
export function readyTables(counts: Uint32Array, order: readonly QuestionId[], cross: Cross, towns = 308): Counts[] {
  const to = [...cross.rows, ...cross.columns], cells = sizeOf(to);
  if (counts.length !== (towns + 1) * cells) throw new Error('not the file of this table');
  const at = reordered(order, to);
  return Array.from({ length: towns + 1 }, (_, t) => at.map(i => counts[t * cells + i]));
}

const PEOPLE_AT_ONCE = 1 << 16;
/** Added for an answer that keeps somebody out, so that one sum says where a person goes and whether they do. */
const OUT = 1 << 24;

/**
 * Counts the people from `first` to `last` who answer every question and pass every filter, `each` being the
 * people of each table, one after another. `pause` lets the page breathe between the steps of a long count.
 */
export async function count(columns: ReadonlyMap<QuestionId, Column>, cross: Cross, first: number, each: readonly number[], pause?: () => Promise<void>): Promise<Counts[]> {
  const cells = sizeOf([...cross.rows, ...cross.columns]);
  const tables = each.map(() => new Uint32Array(cells));
  const steps = new Map<QuestionId, Int32Array>();
  let step = cells;
  for (const q of [...cross.rows, ...cross.columns]) {
    step /= SIZES[q];
    // Sixteen, since a file can hold any number of 4 bits: whoever was not asked is out.
    steps.set(q, Int32Array.from({ length: 16 }, (_, a) => (a < SIZES[q] ? a * step : OUT)));
  }
  for (const { question, answers } of filtersOf(cross)) {
    const mine = steps.get(question) ?? new Int32Array(16);
    steps.set(question, mine.map((n, a) => (answers.includes(a) ? n : OUT)));
  }
  const people = each.reduce((sum, n) => sum + n, 0);
  const readers = [...steps].map(([q, table]) => {
    const column = columns.get(q);
    if (!column) throw new Error(`no answers to ${q}`);
    const bits = bitsOf(q);
    if (column.length * (8 / bits) < first + people) throw new Error(`too few answers to ${q}`);
    return { column, table, bits, shift: bits === 4 ? 1 : bits === 2 ? 2 : 3, mask: (1 << bits) - 1, inByte: 8 / bits - 1 };
  });
  const sums = new Int32Array(PEOPLE_AT_ONCE);
  let place = 0, left = each[0] ?? 0;
  for (let from = first; from < first + people; from += PEOPLE_AT_ONCE) {
    const n = Math.min(PEOPLE_AT_ONCE, first + people - from);
    sums.fill(0);
    for (const { column, table, bits, shift, mask, inByte } of readers)
      for (let i = 0, person = from; i < n; i += 1, person += 1) sums[i] += table[(column[person >> shift] >> ((person & inByte) * bits)) & mask];
    for (let i = 0; i < n;) {
      while (left === 0) { place += 1; left = each[place]; }
      const until = Math.min(n, i + left), into = tables[place];
      left -= until - i;
      for (; i < until; i += 1) if (sums[i] < OUT) into[sums[i]] += 1;
    }
    if (pause && ((from - first) / PEOPLE_AT_ONCE) % 16 === 15) await pause();
  }
  return tables;
}

/** Questions with an answer for everyone in the release, which need no number for who has none; a test holds the files to it. */
const EVERYONE = new Set<QuestionId>(['family', 'youngest', 'sex', 'age', 'job', 'income', 'marital', 'nationality', 'tenure', 'built']);
export const bitsOf = (q: QuestionId): 1 | 2 | 4 => {
  const most = SIZES[q] - (EVERYONE.has(q) ? 1 : 0);
  return most < 2 ? 1 : most < 4 ? 2 : 4;
};

/** The people of a place in the files: a municipality, or one of its parishes. */
export function whereIs(index: CrossesIndex, code: string | null): { town: number; first: number; people: number; name: string; of?: string; parish: boolean } | null {
  const town = code ? index.places.findIndex(([c]) => c === code.slice(0, 4)) : -1;
  if (town < 0) return null;
  let first = index.places.slice(0, town).reduce((sum, p) => sum + p[2], 0);
  const [, name, people, parishes] = index.places[town];
  if (code!.length === 6) for (const [parish, own, n] of parishes) {
    if (parish === code) return { town, first, people: n, name: own, of: name, parish: true };
    first += n;
  }
  return { town, first: index.places.slice(0, town).reduce((sum, p) => sum + p[2], 0), people, name, parish: false };
}

/** The people in the rows and the columns that a figure stands for: `row` and `column` can be the first answers of several. */
export function sumOf(counts: Counts, cross: Cross, { row, column }: Cell): number {
  const span = (questions: readonly QuestionId[], answers: readonly number[]) => {
    const width = sizeOf(questions.slice(answers.length));
    return [answers.reduce((at, a, i) => at * SIZES[questions[i]] + a, 0) * width, width] as const;
  };
  const [r, height] = span(cross.rows, row), [c, width] = span(cross.columns, column), across = sizeOf(cross.columns);
  let sum = 0;
  for (let i = r; i < r + height; i += 1) for (let j = c; j < c + width; j += 1) sum += counts[i * across + j];
  return sum;
}
