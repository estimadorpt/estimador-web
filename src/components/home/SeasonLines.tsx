import { matchdayTicks, spreadLabels } from '@/lib/home-liga';

export interface SeasonLine {
  name: string;
  colour: string;
  /** Chances from 0 to 1, one per matchday. */
  series: readonly number[];
  /** The last one as printed. */
  now: string;
  /** Drawn back: the rivals of the club the reader chose. */
  quiet?: boolean;
}

/** The shortest the plot is drawn, in pixels. It grows with its column. */
const PLOT = 150;
/** The closest two labels at the lines' ends may sit, in pixels, on the shortest plot. */
const LABEL_GAP = 18;

/**
 * A chance after every matchday, on a 0–100% scale, each line named at its end with its
 * latest value. The plot takes the height its column has left, so the lines are stretched
 * and every word is the page's own text; it needs no script. The table twin after it holds
 * every point.
 */
export function SeasonLines({ lines, matchdays, label, locale, printed }: { lines: readonly SeasonLine[]; matchdays: readonly number[]; label: string; locale: string; printed: (p: number) => string }) {
  const pt = locale !== 'en';
  const names = lines.length > 1;
  const text = (line: SeasonLine) => (names ? `${line.name} ${line.now}` : line.now);
  const right = Math.min(136, Math.max(46, ...lines.map(l => text(l).length * 7.6 + 14)));
  const last = Math.max(1, matchdays.at(-1) ?? 1);
  /** Percent of the plot's width and height. */
  const x = (matchday: number) => (matchday / last) * 100;
  const y = (p: number) => (1 - p) * 100;
  const labels = spreadLabels(lines.map(l => (y(l.series.at(-1) ?? 0) / 100) * PLOT), LABEL_GAP, PLOT + 2).map(px => (px / PLOT) * 100);
  // The quiet lines first, so the reader's club is drawn over them.
  const order = lines.map((line, i) => ({ line, i })).sort((a, b) => Number(b.line.quiet ?? false) - Number(a.line.quiet ?? false));

  return (
    <div className="mt-3 flex flex-col">
      <div role="img" aria-label={label} className="relative grow pb-6 pt-2.5 text-[13px] leading-none text-graphite" style={{ paddingRight: right }}>
        <div className="relative ml-10 h-full" style={{ minHeight: PLOT }}>
          {[0, 0.5, 1].map(v => (
            <div key={v} className={`absolute inset-x-0 border-t ${v === 0 ? 'border-ink' : 'border-grid'}`} style={{ top: `${y(v)}%` }}>
              <span className="absolute -left-10 -top-[7px]">{v * 100}{v === 1 ? '%' : ''}</span>
            </div>
          ))}
          {matchdayTicks(last).map(j => (
            <span key={j} className="absolute top-full mt-2 -translate-x-1/2" style={{ left: `${x(j)}%` }}>{j === 1 ? (pt ? 'J1' : 'MD1') : j}</span>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            {order.map(({ line, i }) => (
              <g key={i} fill="none" stroke={line.colour} strokeLinejoin="round">
                <path d={line.series.map((p, j) => `${j ? 'L' : 'M'}${x(matchdays[j]).toFixed(2)} ${y(p).toFixed(2)}`).join('')} strokeWidth={line.quiet ? 1.5 : 2.75} opacity={line.quiet ? 0.45 : 1} vectorEffect="non-scaling-stroke" />
                {/* A square that stays square however the plot is stretched: a line of no length with square ends. */}
                <path d={`M100 ${y(line.series.at(-1) ?? 0).toFixed(2)}h0.001`} strokeWidth={line.quiet ? 5 : 7} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
          {lines.map((line, i) => (
            <span key={line.name} className={`absolute left-full ml-[9px] -translate-y-1/2 whitespace-nowrap text-[14.5px] text-ink ${line.quiet ? '' : 'font-bold'}`} style={{ top: `${labels[i].toFixed(2)}%` }}>{text(line)}</span>
          ))}
        </div>
      </div>
      {/* The box is what is hidden: a table ignores the 1px width and would widen the page. */}
      <div className="sr-only"><table>
        <caption>{label}</caption>
        <thead><tr><th scope="col">{pt ? 'Jornada' : 'Matchday'}</th>{lines.map(l => <th key={l.name} scope="col">{l.name}</th>)}</tr></thead>
        <tbody>
          {matchdays.map((j, k) => ({ j, k })).reverse().map(({ j, k }) => (
            <tr key={j}>
              <th scope="row">{j === 0 ? (pt ? 'Antes da época' : 'Before the season') : j}</th>
              {lines.map(l => <td key={l.name}>{printed(l.series[k])}</td>)}
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}
