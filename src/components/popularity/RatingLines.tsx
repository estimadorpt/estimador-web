import type { CSSProperties } from 'react';
import { BRAND } from '@/lib/brand';
import { placeLabels, textWidth, type LabelPlace } from '@/lib/label-places';
import { lastLevel, type Holder, type Office } from '@/lib/popularity';
import { shortName, whole } from '@/lib/popularity-copy';

const HEIGHT = 300;
/** The plot at its narrowest on a phone and from 640px, for laying out the names: wider, they only move apart. */
const PLOTS = [{ width: 316, show: 'sm:hidden' }, { width: 560, show: 'max-sm:hidden' }];
const HALO = { textShadow: `0 0 3px ${BRAND.paper}, 0 0 3px ${BRAND.paper}, 0 0 3px ${BRAND.paper}` };

/** A day, or the middle of a month, as a year with decimals. */
function year(date: string): number {
  const [y, m, d = '15'] = date.split('-');
  return Number(y) + (Number(m) - 1 + (Number(d) - 0.5) / 31) / 12;
}

function placed(place: LabelPlace, x: number, y: number): CSSProperties {
  if (place === 'right') return { left: `calc(${x}% + 9px)`, top: `${y}%`, transform: 'translateY(-50%)' };
  if (place === 'left') return { right: `calc(${100 - x}% + 9px)`, top: `${y}%`, transform: 'translateY(-50%)' };
  return {
    ...(place.endsWith('end') ? { right: `calc(${100 - x}% - 5px)` } : { left: `calc(${x}% - 5px)` }),
    ...(place.startsWith('above') ? { bottom: `calc(${100 - y}% + 7px)` } : { top: `calc(${y}% + 7px)` }),
  };
}

/**
 * One office since 2009: a line a month for each holder in its colour, its 90% margin in a pale
 * tint of it, every poll as a light square, and an upright line on each election day. Drawn on the
 * server; the page prints every point in the table under it.
 */
export function RatingLines({ office, elections = [], colour }: { office: Office; elections?: readonly string[]; colour: (h: Holder) => string }) {
  const { holders, ratings } = office;
  const values = [...holders.flatMap(h => h.line.flatMap(l => [l.lo, l.hi])), ...ratings.map(r => r.good)];
  const bottom = Math.max(0, 10 * Math.floor(Math.min(...values) / 10));
  const top = Math.min(100, 10 * Math.ceil(Math.max(...values) / 10));
  const from = Math.floor(Math.min(...holders.map(h => year(h.line[0].month))));
  const to = Math.max(...holders.map(h => year(lastLevel(h).month))) + 0.1;
  const x = (t: number) => (100 * (t - from)) / (to - from);
  const y = (v: number) => (100 * (top - v)) / (top - bottom);
  const at = (t: number, v: number) => `${x(t).toFixed(2)},${y(v).toFixed(2)}`;
  const mine = (h: Holder) => ratings.filter(r => r.date >= h.start && (h.end === null || r.date < h.end));
  // Whoever is in office is drawn last, over the others, and its name is placed first.
  const order = [...holders].reverse();
  const names = order.map(h => `${shortName(h.person)} ${whole(lastLevel(h).good)}`);
  const placedFor = (width: number) => {
    const px = (t: number, v: number) => [(x(t) / 100) * width, (y(v) / 100) * HEIGHT] as const;
    const edge = (h: Holder, key: 'good' | 'lo' | 'hi') => h.line.map(l => px(year(l.month), l[key]));
    return placeLabels(
      order.map((h, i) => { const [left, down] = px(year(lastLevel(h).month), lastLevel(h).good); return { x: left, y: down, width: textWidth(names[i], i === 0 ? 14 : 12) }; }),
      { width, height: HEIGHT },
      [...order.flatMap(h => [edge(h, 'good'), edge(h, 'lo'), edge(h, 'hi')]), [px(from, 50), px(to, 50)]],
    );
  };
  const grid = Array.from({ length: (top - bottom) / 10 + 1 }, (_, i) => bottom + 10 * i).filter(v => v % 20 === 0 || v === 50);
  const years = Array.from({ length: Math.floor(to) - from + 1 }, (_, i) => from + i).filter(v => v % 5 === 0 && v > from);
  return (
    <div aria-hidden="true" className="relative pb-6 pl-8 text-xs tabular-nums text-graphite">
      <div className="relative" style={{ height: HEIGHT }}>
        {grid.map(v => (
          <div key={v} className={`absolute inset-x-0 border-t ${v === 50 ? 'border-ink' : 'border-grid'}`} style={{ top: `${y(v)}%` }}>
            <span className="absolute -left-8 w-6 -translate-y-1/2 text-right">{v}</span>
          </div>
        ))}
        {elections.map(day => <div key={day} className="absolute inset-y-0 border-l border-rule" style={{ left: `${x(year(day))}%` }} />)}
        <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
          {holders.map(h => (
            <g key={h.person} stroke={colour(h)} fill="none">
              <path d={mine(h).map(r => `M${at(year(r.date), r.good)}h.01`).join('')} strokeWidth={4} strokeLinecap="square" strokeOpacity={0.35} vectorEffect="non-scaling-stroke" />
              <polygon
                points={[...h.line.map(l => at(year(l.month), l.hi)), ...[...h.line].reverse().map(l => at(year(l.month), l.lo))].join(' ')}
                fill={colour(h)}
                fillOpacity={0.2}
                stroke="none"
              />
              <polyline points={h.line.map(l => at(year(l.month), l.good)).join(' ')} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </svg>
        {holders.map(h => (
          <i
            key={h.person}
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 outline outline-1 outline-paper"
            style={{ left: `${x(year(lastLevel(h).month))}%`, top: `${y(lastLevel(h).good)}%`, background: colour(h) }}
          />
        ))}
        {PLOTS.map(({ width, show }) => placedFor(width).map((place, i) => (
          <span
            key={`${width}-${names[i]}`}
            className={`absolute whitespace-nowrap leading-4 text-ink ${show} ${i === 0 ? 'text-sm font-bold' : ''}`}
            style={{ ...placed(place, x(year(lastLevel(order[i]).month)), y(lastLevel(order[i]).good)), ...HALO }}
          >{names[i]}</span>
        )))}
        {years.map(v => <span key={v} className="absolute top-full mt-1.5 -translate-x-1/2" style={{ left: `${x(v)}%` }}>{v}</span>)}
      </div>
    </div>
  );
}
