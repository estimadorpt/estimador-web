import { spreadLabels } from '@/lib/home-liga';
import { partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import type { MonthSeries } from '@/lib/vote-transfers';
import { monthText } from '@/lib/vote-transfers-copy';
import { groupColour } from './transfer-parts';

const HEIGHT = 320;
/** The closest two names at the lines' ends may sit, in pixels. */
const LABEL_GAP = 18;
const day = (date: string) => Date.parse(date) / 864e5;

/**
 * One party's voters of the last election on each date since: a line for those who stay and one for
 * each of the other large parties, in the party's colour with its 90% margin in a pale tint, ending on
 * today's figure. Drawn on the server; the page prints every point in the table under it.
 */
export function MonthLines({ series, locale }: { series: MonthSeries; locale: NowcastLocale }) {
  const { dates, lines } = series;
  const [from, to] = [day(dates[0]), day(dates.at(-1)!)];
  const top = Math.min(100, 10 * Math.ceil(Math.max(...lines.flatMap(l => l.values.map(v => v.range[2]))) / 10));
  const x = (date: string) => (100 * (day(date) - from)) / (to - from);
  const y = (v: number) => (100 * (top - v)) / top;
  const path = (values: number[]) => values.map((v, i) => `${x(dates[i]).toFixed(2)},${y(v).toFixed(2)}`);
  const ends = lines.map(l => l.values.at(-1)!);
  const names = lines.map((l, i) => `${partyName(l.to)} ${ends[i].n}`);
  const labels = spreadLabels(ends.map(e => (y(e.range[0]) / 100) * HEIGHT), LABEL_GAP, HEIGHT);
  const grid = Array.from({ length: Math.floor(top / 20) + 1 }, (_, i) => 20 * i);
  // January and every third month from it, clear of the plot's two ends, which carry the first date and today.
  const ticks = dates.slice(1, -1).filter(d => Number(d.slice(5, 7)) % 3 === 1 && x(d) > 15 && x(d) < 88);
  return (
    <div aria-hidden="true" className="pb-6 pl-8 text-xs tabular-nums text-graphite" style={{ paddingRight: Math.max(...names.map(n => n.length * 7.6 + 14)) }}>
      <div className="relative" style={{ height: HEIGHT }}>
        {grid.map(v => (
          <div key={v} className={`absolute inset-x-0 border-t ${v === 0 ? 'border-ink' : 'border-grid'}`} style={{ top: `${y(v)}%` }}>
            <span className="absolute -left-8 w-6 -translate-y-1/2 text-right">{v}</span>
          </div>
        ))}
        <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
          {lines.map(l => (
            <polygon key={l.to} points={[...path(l.values.map(v => v.range[2])), ...path(l.values.map(v => v.range[1])).reverse()].join(' ')} fill={groupColour(l.to)} fillOpacity={0.2} />
          ))}
          {lines.map(l => (
            <polyline key={l.to} points={path(l.values.map(v => v.range[0])).join(' ')} fill="none" stroke={groupColour(l.to)} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {lines.map((l, i) => (
          <span key={l.to}>
            <i className="absolute left-full h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 outline outline-1 outline-paper" style={{ top: `${y(ends[i].range[0])}%`, background: groupColour(l.to) }} />
            <span className="absolute left-full ml-[9px] -translate-y-1/2 whitespace-nowrap text-sm font-bold leading-none text-ink" style={{ top: labels[i] }}>{names[i]}</span>
          </span>
        ))}
        <span className="absolute left-0 top-full mt-1.5 whitespace-nowrap">{monthText(dates[0], locale, 'short')}</span>
        {ticks.map(d => <span key={d} className={`absolute top-full mt-1.5 -translate-x-1/2 whitespace-nowrap ${x(d) < 34 ? 'max-sm:hidden' : ''}`} style={{ left: `${x(d)}%` }}>{monthText(d, locale, 'short').slice(0, d.slice(5, 7) === '01' ? undefined : -5)}</span>)}
        <span className="absolute left-full top-full mt-1.5 -translate-x-1/2 whitespace-nowrap">{locale === 'pt' ? 'hoje' : 'today'}</span>
      </div>
    </div>
  );
}
