import { IntervalBand, Ruler } from '@/components/instrument';
import { partyName } from '@/lib/nowcast-copy';
import { spread } from '@/lib/nowcast-context';
import { Swatch } from './parts';

export interface MissBandRow { party: string; seats: number; lo: number; hi: number; misses: ReadonlyArray<{ year: number; seats: number }> }

/** Room for "2022" on the narrowest phone, as a share of the band's width. */
const LABEL_ROOM = 10;

/**
 * Today's seats with their margin, and hollow squares where each party would land if the polls
 * missed by as much as in a past election: the year over the square, the seats under it.
 */
export function MissBands({ rows, locale }: { rows: readonly MissBandRow[]; locale: string }) {
  const pt = locale !== 'en';
  const values = rows.flatMap(r => [r.lo, r.hi, ...r.misses.map(m => m.seats)]);
  const min = Math.max(0, Math.floor((Math.min(...values) - 3) / 10) * 10);
  const max = Math.ceil((Math.max(...values) + 3) / 10) * 10;
  const ticks = Array.from({ length: (max - min) / 10 + 1 }, (_, i) => min + 10 * i);
  const place = (v: number) => (100 * (v - min)) / (max - min);
  return (
    <div className="mt-3">
      <div className="sm:pl-28"><Ruler min={min} max={max} minor={5} major={10} labels={ticks} /></div>
      <ul className="border-t border-ink sm:border-t-0">
        {rows.map(r => {
          const at = spread(r.misses.map(m => place(m.seats)), LABEL_ROOM);
          return (
            <li key={r.party} className="border-b border-grid py-3 sm:grid sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-center">
              <p className="flex items-baseline gap-2 text-ink">
                <Swatch party={r.party} />
                <span className="text-base font-semibold">{partyName(r.party)}</span>
                <span className="text-sm tabular-nums text-graphite">{r.seats}</span>
              </p>
              <div className="relative mt-2 py-[18px] text-xs tabular-nums sm:mt-0" aria-hidden="true">
                <IntervalBand lo={r.lo} md={r.seats} hi={r.hi} picks={r.misses.map(m => m.seats)} min={min} max={max} />
                {r.misses.map((m, i) => (
                  <span key={m.year}>
                    <span className="absolute top-0 -translate-x-1/2 leading-4 text-ink" style={{ left: `${at[i].toFixed(2)}%` }}>{m.year}</span>
                    <span className="absolute bottom-0 -translate-x-1/2 leading-4 text-graphite" style={{ left: `${at[i].toFixed(2)}%` }}>{m.seats}</span>
                  </span>
                ))}
              </div>
              <p className="sr-only">
                {pt
                  ? `${r.seats} deputados hoje, entre ${r.lo} e ${r.hi}. ${r.misses.map(m => `Com o erro de ${m.year}, ${m.seats}`).join('. ')}.`
                  : `${r.seats} seats today, ${r.lo} to ${r.hi}. ${r.misses.map(m => `With the ${m.year} miss, ${m.seats}`).join('. ')}.`}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-graphite">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-7"><IntervalBand lo={2} md={5} hi={8} min={0} max={10} className="!min-w-0" /></span>{pt ? 'hoje, 9 em 10 vezes' : 'today, 9 in 10 times'}</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-3 w-3 border-2 border-ink bg-paper" />{pt ? 'com o erro das sondagens nesse ano' : 'with that year’s polling error'}</span>
      </p>
    </div>
  );
}
