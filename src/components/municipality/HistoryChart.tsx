import { ChartTable } from '@/components/viz/ChartTable';
import { formatElectionNumber } from '@/lib/election-display';
import { spreadLabels } from '@/lib/home-liga';
import { partyName } from '@/lib/nowcast-copy';
import { listColour } from './marks';

export interface HistoryLine {
  party: string;
  /** Percent at each election, null before the party existed. */
  here: ReadonlyArray<number | null>;
  /** The same in the country; null for a list drawn only where it is strong. */
  country: ReadonlyArray<number | null> | null;
}

const PLOT = 210;
const LABEL_GAP = 18;

/** The votes whose year fits under the axis: the first and the last always, the others where they keep `gap` percent of the width from both. */
function namedYears(xs: readonly number[], gap: number): Set<number> {
  const named = new Set([0, xs.length - 1]);
  let next = xs.length - 1;
  for (let i = xs.length - 2; i > 0; i -= 1) {
    if (xs[next] - xs[i] < gap || xs[i] - xs[0] < gap) continue;
    named.add(i);
    next = i;
  }
  return named;
}

/**
 * How a municipality voted at every parliamentary election since 2009: a line a party with a square
 * at each vote, named at its end, and the country's result dashed. Words are the page's own text and
 * the lines stretch with their column, so it needs no script; the table twin holds every figure.
 */
export function HistoryChart({ lines, dates, name, locale }: { lines: readonly HistoryLine[]; dates: ReadonlyArray<[year: string, date: string]>; name: string; locale: string }) {
  const pt = locale !== 'en';
  const at = (date: string) => new Date(`${date}T00:00:00Z`).getTime();
  const [from, to] = [at(dates[0][1]), at(dates.at(-1)![1])];
  const x = (i: number) => ((at(dates[i][1]) - from) / (to - from)) * 100;
  const top = Math.ceil(Math.max(...lines.flatMap(l => [...l.here, ...(l.country ?? [])]).map(v => v ?? 0)) / 10) * 10;
  const y = (v: number) => (1 - v / top) * 100;
  const last = dates.length - 1;
  const ends = lines.map(l => l.here[last] ?? 0);
  const labels = spreadLabels(ends.map(v => (y(v) / 100) * PLOT), LABEL_GAP, PLOT + 2).map(px => (px / PLOT) * 100);
  const steps = top > 50 ? 20 : 10;
  const grid = Array.from({ length: Math.floor(top / steps) + 1 }, (_, i) => i * steps);
  const path = (values: ReadonlyArray<number | null>) => {
    let pen = 'M';
    return values.map((v, i) => {
      if (v == null) { pen = 'M'; return ''; }
      const step = `${pen}${x(i).toFixed(2)} ${y(v).toFixed(2)}`;
      pen = 'L';
      return step;
    }).join('');
  };
  const label = pt
    ? `Percentagem de votos por partido ${name} em cada eleição legislativa desde ${dates[0][0]} e no país.`
    : `Vote share by party ${name} at each parliamentary election since ${dates[0][0]} and nationally.`;
  const percent = (v: number | null) => (v == null ? '—' : `${formatElectionNumber(v, locale, 1)}%`);
  const wide = namedYears(dates.map((_, i) => x(i)), 7);
  const narrow = namedYears(dates.map((_, i) => x(i)), 13);
  return (
    <>
      <div role="img" aria-label={label} className="relative pb-6 pr-[5.6rem] pt-2.5 text-xs leading-none text-graphite">
        <div className="relative ml-9" style={{ height: PLOT }}>
          {grid.map(v => (
            <div key={v} className={`absolute inset-x-0 border-t ${v === 0 ? 'border-ink' : 'border-grid'}`} style={{ top: `${y(v)}%` }}>
              <span className="absolute -left-9 -top-[6px]">{v}{v === grid.at(-1) ? '%' : ''}</span>
            </div>
          ))}
          {dates.map(([year], i) => wide.has(i) && (
            <span key={year} className={`absolute top-full mt-2 ${i === 0 ? '' : '-translate-x-1/2'} ${narrow.has(i) ? '' : 'max-sm:hidden'}`} style={{ left: `${x(i)}%` }}>{year}</span>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            {lines.map(l => l.country && (
              <path key={`${l.party}-country`} d={path(l.country)} fill="none" stroke="var(--color-ink)" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            ))}
            {lines.map(l => (
              <g key={l.party} fill="none" stroke={listColour(l.party)}>
                <path d={path(l.here)} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                {l.here.map((v, i) => v != null && (
                  <path key={i} d={`M${x(i).toFixed(2)} ${y(v).toFixed(2)}h0.001`} strokeWidth={8} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
                ))}
              </g>
            ))}
          </svg>
          {lines.map((l, i) => (
            <span key={l.party} className="absolute left-full ml-[11px] -translate-y-1/2 whitespace-nowrap text-sm font-semibold text-ink" style={{ top: `${labels[i].toFixed(2)}%` }}>
              {partyName(l.party)} {Math.round(ends[i])}%
            </span>
          ))}
        </div>
      </div>
      <ChartTable
        caption={label}
        columns={[pt ? 'Eleição' : 'Election', ...lines.flatMap(l => [partyName(l.party), ...(l.country ? [`${partyName(l.party)}, ${pt ? 'país' : 'country'}`] : [])])]}
        rows={dates.map(([year], i) => [year, ...lines.flatMap(l => [percent(l.here[i]), ...(l.country ? [percent(l.country[i])] : [])])]).reverse()}
      />
    </>
  );
}
