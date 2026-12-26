'use client';

import { useState } from 'react';
import { Action } from '@/components/brand/Action';
import { MARGIN_NOTE, PAGE, WORDS, hiddenNote, moreRows, whoIsIn } from '@/lib/crosses/copy';
import { FEWEST, margin, type Cell, type Cross, type Measure } from '@/lib/crosses/questions';
import { baseOf, sameCell, type Row, type Table } from '@/lib/crosses/table';
import { about, percent } from '@/lib/homes/copy';
import type { Locale } from '@/lib/population/labels';

const AT_ONCE = 120;
const HEAD = 'px-1.5 py-2 align-bottom text-xs font-semibold leading-4 text-graphite sm:px-2';
const FIGURE = 'tnum whitespace-nowrap border-b border-grid px-1.5 py-1.5 text-right sm:px-2';
const INDENT = ['', 'pl-3 sm:pl-4', 'pl-6 sm:pl-8', 'pl-9 sm:pl-12'];

export const peopleOnly = (n: number, locale: Locale) => (n === 0 ? '0' : about(n, locale));

/** The table: a group to a row, each figure a button. With several questions in the rows, each answer to the first is a subtotal over its own. */
export function CrossTable({ table, cross, measure, cell, country, onChoose, locale }: {
  table: Table; cross: Cross; measure: Measure; cell: Cell | null; country: boolean; onChoose: (cell: Cell) => void; locale: Locale;
}) {
  const [all, setAll] = useState(false);
  const names = (questions: Cross['rows']) => questions.map(q => WORDS[q].label[locale]).join(', ');
  const who = whoIsIn(cross, locale);
  const caption = `${names(cross.rows)}, ${names(cross.columns)}: ${who}`;
  if (table.rows.length === 0) return <p className="mt-2 text-base text-ink">{PAGE.nobody[locale]}</p>;
  const rows = all ? table.rows : table.rows.slice(0, AT_ONCE);
  const shares = measure === 'rows';
  const figure = (n: number, of: number, on: boolean) => {
    if (measure !== 'people' && of < FEWEST) return <span className="text-graphite">–</span>;
    return (
      <>
        <span className={`tnum whitespace-nowrap ${on ? 'font-bold' : ''}`}>{measure === 'people' ? peopleOnly(n, locale) : percent({ homes: n, of }, locale)}</span>
        {measure !== 'people' && <span aria-hidden="true" className="mt-1 block h-1.5 w-full border-b border-scale"><span className="block h-full bg-ink" style={{ width: `${(100 * n) / of}%` }} /></span>}
      </>
    );
  };
  const line = (row: Row | null) => {
    const depth = row ? row.row.length - 1 : 0;
    const total = row?.total ?? table.total;
    const name = row ? WORDS[cross.rows[depth]].answers[row.row[depth]][locale][0] : PAGE.all[locale];
    const sub = row !== null && row.row.length < cross.rows.length;
    return (
      <tr key={row ? row.row.join('') : 'all'}>
        <th scope="row" className={`sticky left-0 z-10 w-32 min-w-28 border-b border-r border-r-rule bg-paper py-1.5 pr-2 text-left leading-5 text-ink sm:w-60 ${INDENT[depth] ?? INDENT[3]} ${row ? 'border-b-grid' : 'border-b-ink'} ${sub || !row || cross.rows.length === 1 ? 'font-semibold' : 'font-normal'}`}>
          {row && depth > 0 && <span className="sr-only">{row.row.slice(0, -1).map((a, i) => WORDS[cross.rows[i]].answers[a][locale][0]).join(', ')}, </span>}{name}
        </th>
        {table.columns.map(({ column, total: ofColumn }, c) => {
          const n = row ? row.counts[c] : ofColumn, of = baseOf(measure, total, ofColumn, table.total);
          const at = row && { row: row.row, column };
          const on = at !== null && cell !== null && sameCell(at, cell);
          return (
            <td key={column.join('')} className={`border-b p-0 align-middle ${row ? 'border-b-grid' : 'border-b-ink'}`}>
              {at && of >= FEWEST ? (
                <button type="button" aria-pressed={on} onClick={() => onChoose(at)}
                  className={`block min-h-11 w-full cursor-pointer px-1.5 py-1.5 text-left hover:bg-field sm:px-2 ${on ? 'outline-2 -outline-offset-2 outline-solid outline-ink' : ''}`}>{figure(n, of, on)}</button>
              ) : <span className="block px-1.5 py-1.5 sm:px-2">{figure(n, of, false)}</span>}
            </td>
          );
        })}
        {shares && <td className={`${FIGURE} text-graphite ${row ? '' : 'border-b-ink'}`}>±{margin(total, country)}</td>}
        <td className={`${FIGURE} ${row ? '' : 'border-b-ink'}`}>{peopleOnly(total, locale)}</td>
      </tr>
    );
  };
  return (
    <>
      <p className="mt-1 text-sm text-graphite">{who}</p>
      <div className="scroll-cue mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
        <table className="w-full border-separate border-spacing-0 text-sm text-ink">
          <caption className="sr-only">{caption}</caption>
          <thead>
            {cross.columns.map((question, level) => {
              // An answer to an earlier question stands over all the columns that share it.
              const heads: Array<{ key: string; answer: number; span: number }> = [];
              for (const { column } of table.columns) {
                const key = column.slice(0, level + 1).join('');
                if (heads.at(-1)?.key === key) heads.at(-1)!.span += 1;
                else heads.push({ key, answer: column[level], span: 1 });
              }
              const bottom = level === cross.columns.length - 1, line = bottom ? 'border-b border-ink' : 'border-b border-grid';
              return (
                <tr key={question}>
                  {level === 0 && <th scope="col" rowSpan={cross.columns.length} className={`${HEAD} sticky left-0 z-20 border-b border-r border-b-ink border-r-rule bg-paper pl-0 text-left sm:pl-0`}>{names(cross.rows)}</th>}
                  {heads.map(h => <th key={h.key} scope={bottom ? 'col' : 'colgroup'} colSpan={h.span} className={`${HEAD} ${line} min-w-[4.25rem] text-left sm:min-w-[5.5rem]`}>{WORDS[question].answers[h.answer][locale][0]}</th>)}
                  {level === 0 && shares && <th scope="col" rowSpan={cross.columns.length} className={`${HEAD} whitespace-nowrap border-b border-ink text-right`}>{PAGE.margin[locale]}</th>}
                  {level === 0 && <th scope="col" rowSpan={cross.columns.length} className={`${HEAD} whitespace-nowrap border-b border-ink text-right`}>{PAGE.people[locale]}</th>}
                </tr>
              );
            })}
          </thead>
          <tbody>{rows.map(line)}{line(null)}</tbody>
        </table>
      </div>
      {rows.length < table.rows.length && <Action variant="secondary" className="mt-3" onClick={() => setAll(true)}>{moreRows(table.rows.length - rows.length, locale)}</Action>}
      <p className="mt-2 max-w-3xl text-xs text-graphite">
        {[table.small > 0 && hiddenNote(table.small, locale), shares && MARGIN_NOTE[locale]].filter(Boolean).join(' ')}
      </p>
    </>
  );
}
