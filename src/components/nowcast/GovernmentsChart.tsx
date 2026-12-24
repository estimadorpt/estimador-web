import type { CSSProperties } from 'react';
import { partyColors } from '@/lib/config/colors';
import { BRAND } from '@/lib/brand';
import { placeLabels, textWidth, type LabelPlace } from '@/lib/label-places';
import type { GovernmentLine } from '@/lib/nowcast-context';
import { formatSignedNumber } from '@/lib/typography';

/** The plot at its narrowest (a 360px phone), for laying out the names; the height never changes. */
const PLOT = { width: 316, height: 288 };
const HALO = { textShadow: `0 0 3px ${BRAND.paper}, 0 0 3px ${BRAND.paper}, 0 0 3px ${BRAND.paper}` };

function placed(place: LabelPlace, x: number, y: number): CSSProperties {
  if (place === 'right') return { left: `calc(${x}% + 9px)`, top: `${y}%`, transform: 'translateY(-50%)' };
  if (place === 'left') return { right: `calc(${100 - x}% + 9px)`, top: `${y}%`, transform: 'translateY(-50%)' };
  return {
    ...(place.endsWith('end') ? { right: `calc(${100 - x}% - 5px)` } : { left: `calc(${x}% - 5px)` }),
    ...(place.startsWith('above') ? { bottom: `calc(${100 - y}% + 7px)` } : { top: `calc(${y}% + 7px)` }),
  };
}

/**
 * Each government as a line from its election day: how many points its party stood above or
 * below the result that put it there. A black square is what it got at the next vote; the one
 * in office is in its party's colour and ends on today's estimate. Drawn on the server; the
 * page prints the same figures in the table under it.
 */
export function GovernmentsChart({ lines, locale }: { lines: readonly GovernmentLine[]; locale: string }) {
  const pt = locale !== 'en';
  const values = lines.flatMap(l => l.path.map(([, v]) => v));
  const top = Math.max(5, Math.ceil(Math.max(...values)) + 2);
  const bottom = Math.min(-5, Math.floor(Math.min(...values)) - 2);
  const span = Math.max(48, ...lines.map(l => l.months)) + 2;
  const x = (month: number) => (100 * month) / span;
  const y = (gap: number) => (100 * (top - gap)) / (top - bottom);
  const signed = (v: number) => formatSignedNumber(v, locale, 0);
  const grid = [20, 10, 0, -10, -20, -30].filter(v => v < top && v > bottom);
  // The government in office is drawn last, over the others, and its name is placed first.
  const inOrder = [...lines].sort((a, b) => Number(b.now) - Number(a.now));
  const names = inOrder.map(l => (l.now ? `${pt ? 'Hoje' : 'Today'}, ${signed(l.end)}` : `${l.label}: ${signed(l.end)}`));
  const px = (month: number, gap: number) => [(x(month) / 100) * PLOT.width, (y(gap) / 100) * PLOT.height] as const;
  const places = placeLabels(
    inOrder.map((l, i) => { const [left, down] = px(l.months, l.end); return { x: left, y: down, width: textWidth(names[i], l.now ? 14 : 12) }; }),
    PLOT,
    [...inOrder.map(l => l.path.map(([m, v]) => px(m, v))), [px(0, 0), px(span, 0)]],
  );
  return (
    <div aria-hidden="true" className="relative pb-6 pl-9 text-xs tabular-nums text-graphite">
      <div className="relative" style={{ height: PLOT.height }}>
        {grid.map(v => (
          <div key={v} className={`absolute inset-x-0 border-t ${v === 0 ? 'border-ink' : 'border-grid'}`} style={{ top: `${y(v)}%` }}>
            <span className="absolute -left-9 w-7 -translate-y-1/2 text-right">{signed(v)}</span>
          </div>
        ))}
        <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
          {[...inOrder].reverse().map(l => (
            <polyline
              key={l.name}
              points={l.path.map(([m, v]) => `${x(m).toFixed(2)},${y(v).toFixed(2)}`).join(' ')}
              fill="none"
              stroke={l.now ? partyColors[l.party as keyof typeof partyColors] : BRAND.faint}
              strokeWidth={l.now ? 3 : 1.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {[...inOrder].reverse().map(l => (
          <i
            key={l.name}
            className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 outline outline-1 outline-paper ${l.now ? '' : 'bg-ink'}`}
            style={{ left: `${x(l.months)}%`, top: `${y(l.end)}%`, ...(l.now ? { background: partyColors[l.party as keyof typeof partyColors] } : {}) }}
          />
        ))}
        {inOrder.map((l, i) => (
          <span key={l.name} className={`absolute whitespace-nowrap leading-4 text-ink ${l.now ? 'text-sm font-bold' : ''}`} style={{ ...placed(places[i], x(l.months), y(l.end)), ...HALO }}>{names[i]}</span>
        ))}
        {[0, 12, 24, 36, 48].map(m => (
          <span key={m} className={`absolute top-full mt-1.5 whitespace-nowrap ${m === 0 ? '' : '-translate-x-1/2'}`} style={{ left: `${x(m)}%` }}>
            {m === 0 ? (pt ? 'eleição' : 'election') : `${m / 12} ${pt ? (m === 12 ? 'ano' : 'anos') : m === 12 ? 'year' : 'years'}`}
          </span>
        ))}
      </div>
    </div>
  );
}
