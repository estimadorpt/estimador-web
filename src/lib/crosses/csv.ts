/** The table on show as a file for a spreadsheet: a semicolon and a decimal comma in Portuguese, a comma and a point in English. */
import { toThreeFigures } from '@/lib/homes/copy';
import type { Locale } from '@/lib/population/labels';
import { MEASURE_NAMES, PAGE, WORDS, whoIsIn, type Named } from './copy';
import { FEWEST, type Cross, type Measure } from './questions';
import { baseOf, type Table } from './table';

export function csvOf(table: Table, cross: Cross, measure: Measure, place: Named | null, locale: Locale, address: string): string {
  const [between, point] = locale === 'pt' ? [';', ','] : [',', '.'];
  const text = (s: string) => (s.includes(between) || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s);
  const share = (n: number, of: number) => (measure === 'people' ? String(toThreeFigures(n)) : of < FEWEST ? '' : ((100 * n) / of).toFixed(1).replace('.', point));
  const answer = (questions: Cross['rows'], answers: readonly number[], i: number) => (i < answers.length ? WORDS[questions[i]].answers[answers[i]][locale][0] : PAGE.all[locale]);
  const lines = [
    [...cross.rows.map(q => WORDS[q].label[locale]), ...table.columns.map(({ column }) => column.map((_, i) => answer(cross.columns, column, i)).join(', ')), PAGE.people[locale]],
    ...[...table.rows, { row: [], total: table.total, counts: table.columns.map(c => c.total) }].map(({ row, total, counts }) => [
      ...cross.rows.map((_, i) => answer(cross.rows, row, i)),
      ...counts.map((n, c) => share(n, baseOf(measure, total, table.columns[c].total, table.total))), String(toThreeFigures(total)),
    ]),
    [],
    [`${place ? (place.of ? `${place.name}, ${place.of}` : place.name) : PAGE.country[locale]}. ${whoIsIn(cross, locale)}. ${MEASURE_NAMES[measure][locale]}. ${PAGE.rounded[locale]}`],
    [`${PAGE.source[locale]} CC BY-NC 4.0. ${address}`],
  ];
  // The mark at the start tells a spreadsheet that the accents are UTF-8.
  return `\ufeff${lines.map(line => line.map(text).join(between)).join('\r\n')}\r\n`;
}
