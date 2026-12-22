import { FURNITURE } from '@/components/viz/theme';
import { BRAND } from '@/lib/brand';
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

const WIDTH = 340;
const HEIGHT = 184;
const LEFT = 40;
const TOP = 10;
const BOTTOM = 24;
/** The closest two labels at the lines' ends may sit. */
const LABEL_GAP = 18;

/**
 * A chance after every matchday, on a 0–100% scale, each line named at its end with its
 * latest value. Drawn in the page's own HTML, so it needs no script; the table twin after it
 * holds every point.
 */
export function SeasonLines({ lines, matchdays, label, locale, printed }: { lines: readonly SeasonLine[]; matchdays: readonly number[]; label: string; locale: string; printed: (p: number) => string }) {
  const pt = locale !== 'en';
  const names = lines.length > 1;
  const text = (line: SeasonLine) => (names ? `${line.name} ${line.now}` : line.now);
  const right = Math.min(136, Math.max(46, ...lines.map(l => text(l).length * 7.6 + 14)));
  const last = Math.max(1, matchdays.at(-1) ?? 1);
  const x = (matchday: number) => LEFT + (matchday / last) * (WIDTH - LEFT - right);
  const y = (p: number) => TOP + (1 - p) * (HEIGHT - TOP - BOTTOM);
  const labels = spreadLabels(lines.map(l => y(l.series.at(-1) ?? 0)), LABEL_GAP, HEIGHT - BOTTOM + 2);
  // The quiet lines first, so the reader's club is drawn over them.
  const order = lines.map((line, i) => ({ line, i })).sort((a, b) => Number(b.line.quiet ?? false) - Number(a.line.quiet ?? false));

  return (
    <>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label} className="mt-2 block w-full max-w-[480px]" fontFamily={FURNITURE.font}>
        {[0, 0.5, 1].map(v => (
          <g key={v}>
            <line x1={LEFT} x2={WIDTH - right} y1={y(v)} y2={y(v)} stroke={v === 0 ? BRAND.ink : 'var(--color-grid)'} />
            <text x={0} y={y(v) + 4.5} fontSize={13} fill={FURNITURE.axis}>{v * 100}{v === 1 ? '%' : ''}</text>
          </g>
        ))}
        {matchdayTicks(last).map(j => (
          <text key={j} x={x(j)} y={HEIGHT - 5} textAnchor="middle" fontSize={13} fill={FURNITURE.axis}>{j === 1 ? (pt ? 'J1' : 'MD1') : j}</text>
        ))}
        {order.map(({ line, i }) => (
          <g key={i}>
            <path
              d={line.series.map((p, j) => `${j ? 'L' : 'M'}${x(matchdays[j]).toFixed(1)} ${y(p).toFixed(1)}`).join('')}
              fill="none" stroke={line.colour} strokeWidth={line.quiet ? 1.5 : 2.75} strokeLinejoin="round" opacity={line.quiet ? 0.45 : 1}
            />
            <circle cx={x(last)} cy={y(line.series.at(-1) ?? 0)} r={line.quiet ? 2.5 : 4} fill={line.colour} />
            <text x={WIDTH - right + 9} y={labels[i] + 5} fontSize={14.5} fontWeight={line.quiet ? 400 : 700} fill={BRAND.ink}>{text(line)}</text>
          </g>
        ))}
      </svg>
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
    </>
  );
}
