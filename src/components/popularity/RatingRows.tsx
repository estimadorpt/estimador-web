import { IntervalBand, Ruler } from '@/components/instrument';
import { Swatch } from '@/components/nowcast/parts';
import type { Margin } from '@/lib/popularity';
import { whole } from '@/lib/popularity-copy';

export interface RatingRow extends Margin { key: string; party: string; name: string; note: string; last: string; strong?: boolean }

/** A list of ratings with their margins on one ruler, 50 marked, and a figure at the end of each row. */
export function RatingRows({ rows, max, heads, readout }: { rows: readonly RatingRow[]; max: number; heads: readonly [string, string, string]; readout: (r: RatingRow) => string }) {
  const ticks = Array.from({ length: max / 10 + 1 }, (_, i) => 10 * i).filter(v => v % 20 === 0 || v === 50);
  const grid = 'grid grid-cols-[minmax(0,1fr)_4rem_4.5rem] items-center gap-x-3 sm:grid-cols-[13rem_minmax(0,1fr)_4rem_5rem]';
  return (
    <div className="mt-3 text-sm">
      <div aria-hidden="true" className={`${grid} pb-1 text-xs font-semibold text-graphite`}>
        <span>{heads[0]}</span>
        <span className="max-sm:order-last max-sm:col-span-3 max-sm:pt-1"><Ruler min={0} max={max} minor={5} major={10} labels={ticks} /></span>
        <span className="text-right">{heads[1]}</span>
        <span className="text-right">{heads[2]}</span>
      </div>
      <ul className="border-t border-ink">
        {rows.map(r => (
          <li key={r.key} className={`${grid} gap-y-1 border-b border-grid py-2.5 text-ink`}>
            <p className="flex min-w-0 items-baseline gap-2">
              <Swatch party={r.party} />
              <span className="min-w-0">
                <span className={r.strong ? 'font-bold' : 'font-semibold'}>{r.name}</span>{' '}
                <span className="text-xs text-graphite">{r.note}</span>
              </span>
            </p>
            <span aria-hidden="true" className="max-sm:order-last max-sm:col-span-3"><IntervalBand lo={r.lo} md={r.good} hi={r.hi} min={0} max={max} reference={50} /></span>
            <span aria-hidden="true" className={`text-right text-base tabular-nums ${r.strong ? 'font-bold' : ''}`}>{whole(r.good)}</span>
            <span aria-hidden="true" className={`text-right tabular-nums ${r.strong ? 'font-bold' : ''}`}>{r.last}</span>
            <span className="sr-only">{readout(r)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
