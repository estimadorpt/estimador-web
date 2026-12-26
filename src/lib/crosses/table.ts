/** The crosstab as it is shown: which rows and columns there are, their totals, and the share of any figure. */
import { FEWEST, SIZES, sizeOf, type Cell, type Cross, type Measure, type QuestionId } from './questions';

/** A row of the table. With several questions, one with fewer answers is the subtotal of the rows under it. */
export interface Row { row: readonly number[]; total: number; counts: readonly number[] }
export interface Table {
  /** Rows of 100 people or more, each subtotal before its own rows. */
  rows: readonly Row[];
  /** Groups of the last question that are too small to show. */
  small: number;
  /** The columns with somebody in them, and how many people each has. */
  columns: ReadonlyArray<{ column: readonly number[]; total: number }>;
  total: number;
}

const answersOf = (questions: readonly QuestionId[], at: number): number[] => {
  const answers: number[] = [];
  for (let i = questions.length - 1, rest = at; i >= 0; i -= 1) {
    answers.unshift(rest % SIZES[questions[i]]);
    rest = Math.floor(rest / SIZES[questions[i]]);
  }
  return answers;
};

export function tableOf(counts: ArrayLike<number>, cross: Cross): Table {
  const across = sizeOf(cross.columns), totals = Array<number>(across).fill(0);
  for (let i = 0; i < counts.length; i += 1) totals[i % across] += counts[i];
  const shown = totals.map((_, c) => c).filter(c => totals[c] > 0);
  const rows: Row[] = [];
  let small = 0;
  const add = (row: readonly number[], first: number, height: number) => {
    const all = Array<number>(across).fill(0);
    for (let i = first * across; i < (first + height) * across; i += 1) all[i % across] += counts[i];
    const total = all.reduce((a, b) => a + b, 0);
    if (total === 0) return;
    if (total < FEWEST) { small += 1; return; }
    if (row.length > 0) rows.push({ row, total, counts: shown.map(c => all[c]) });
    if (row.length === cross.rows.length) return;
    const n = SIZES[cross.rows[row.length]];
    for (let a = 0; a < n; a += 1) add([...row, a], first + (a * height) / n, height / n);
  };
  add([], 0, sizeOf(cross.rows));
  return { rows, small, columns: shown.map(c => ({ column: answersOf(cross.columns, c), total: totals[c] })), total: totals.reduce((a, b) => a + b, 0) };
}

/** What a figure is a share of: its row, its column or everyone in the table. */
export const baseOf = (measure: Measure, row: number, column: number, all: number) => (measure === 'rows' ? row : measure === 'columns' ? column : all);
export const sameCell = (a: Cell, b: Cell) => a.row.join() === b.row.join() && a.column.join() === b.column.join();

/** The figure that says the most when the reader has not chosen one: the furthest above everyone's, for the size of its group. */
export function standsOut(table: Table): Cell | null {
  let best = 0, cell: Cell | null = null;
  for (const { row, total, counts } of table.rows) counts.forEach((n, c) => {
    const all = table.columns[c].total / table.total;
    const far = (n / total - all) * Math.sqrt(total);
    if (far > best) { best = far; cell = { row, column: table.columns[c].column }; }
  });
  return cell;
}

