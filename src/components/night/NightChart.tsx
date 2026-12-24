import { ChartTable } from '@/components/viz/ChartTable';
import { partyColors } from '@/lib/config/colors';
import { countedText, NIGHT_LEADERS, nightClock, nightName, onNight, type NightReplay, type NightView } from '@/lib/election-night';
import { formatElectionNumber } from '@/lib/election-display';
import { spreadLabels } from '@/lib/home-liga';
import type { NowcastLocale } from '@/lib/nowcast-copy';

/** The plot's height in pixels, and the closest two names at the lines' ends may sit. */
const PLOT = 330;
const LABEL_GAP = 20;
const colour = (party: string) => partyColors[party as keyof typeof partyColors];

/**
 * The three leading parties through the night: the plain count as squares, the projection as a line with
 * its 90% margin as a tint of the same colour, and the final result, where there is one, as a dash. The axis
 * is the share of the votes counted, and the ink line is the moment the slider is on.
 */
export function NightChart({ replay, now, view, ticks, locale }: { replay: NightReplay; now: number; view: NightView; ticks: readonly number[]; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const votes = view === 'votes';
  const { moments, result } = replay;
  const f = (v: number) => formatElectionNumber(v, locale, votes ? 1 : 0);
  const name = (party: string) => nightName(replay, party);
  const read = (k: number, party: string) => {
    const r = moments[k].parties[party];
    return votes ? { mid: r.share * 100, low: r.low * 100, high: r.high * 100, count: r.count == null ? null : r.count * 100 } : { mid: r.seats, low: r.seatsLow, high: r.seatsHigh, count: null };
  };
  /** Where a party's line ends: at the result or, on a live night, at the projection as it now stands. */
  const end = (party: string) => (!result ? read(moments.length - 1, party).mid : votes ? result[party].share * 100 : result[party].seats);
  const every = moments.flatMap((_, k) => NIGHT_LEADERS.flatMap(p => { const r = read(k, p); return [r.low, r.high, r.count ?? r.mid]; }));
  const step = votes ? 5 : 20;
  const [bottom, top] = [Math.floor(Math.min(...every) / step) * step, Math.ceil(Math.max(...every) / step) * step];
  const x = (at: number) => onNight(at) * 100;
  const y = (v: number) => ((top - v) / (top - bottom)) * 100;
  const grid = Array.from({ length: (top - bottom) / step + 1 }, (_, k) => bottom + k * step).filter(v => (v / step) % (votes ? 2 : 1) === 0);
  const path = (points: Array<[number, number]>) => points.map(([a, b], k) => `${k ? 'L' : 'M'}${a.toFixed(2)} ${b.toFixed(2)}`).join('');
  const labels = spreadLabels(NIGHT_LEADERS.map(p => (y(end(p)) / 100) * PLOT), LABEL_GAP, PLOT).map(px => (px / PLOT) * 100);
  const summary = !result
    ? pt ? `Projeção ${votes ? 'da percentagem dos votos' : 'dos deputados'} de AD, PS e Chega desde o início da noite, com a margem de 90%.` : `Projected AD, PS and Chega ${votes ? 'vote shares' : 'seats'} since the start of the night, with the 90% margin.`
    : votes
    ? pt ? 'Percentagem de votos de AD, PS e Chega ao longo da noite. A contagem começa longe do resultado final e aproxima-se devagar, enquanto a projeção fica perto desde o início.' : 'AD, PS and Chega vote shares through the night. The count starts far from the final result and closes in slowly, while the projection stays close from the start.'
    : pt ? 'Deputados projetados de AD, PS e Chega ao longo da noite, com a margem de 90% e o resultado final.' : 'Projected AD, PS and Chega seats through the night, with the 90% margin and the final result.';

  return (
    <figure className="m-0 mt-3">
      <div role="img" aria-label={summary} className="relative pb-7 pr-[88px] pt-2 text-xs leading-none text-graphite">
        <div className="relative ml-7" style={{ height: PLOT }}>
          {grid.map(v => (
            <div key={v} className={`absolute inset-x-0 border-t ${v === bottom ? 'border-ink' : 'border-grid'}`} style={{ top: `${y(v)}%` }}>
              <span className="absolute -left-7 -top-[6px] tabular-nums">{v}{votes && v === grid.at(-1) ? '%' : ''}</span>
            </div>
          ))}
          {ticks.map(t => <span key={t} className="absolute top-full mt-2 -translate-x-1/2 tabular-nums" style={{ left: `${x(t)}%` }}>{formatElectionNumber(t * 100, locale)}{t === 1 ? '%' : ''}</span>)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            {NIGHT_LEADERS.map(party => {
              const rows = moments.map((m, k) => ({ x: x(m.at), ...read(k, party) }));
              return (
                <g key={party}>
                  <path d={`${path(rows.map(r => [r.x, y(r.high)]))}${path([...rows].reverse().map(r => [r.x, y(r.low)] as [number, number])).replace('M', 'L')}Z`} fill={colour(party)} opacity={0.2} />
                  {result && <path d={`M0 ${y(end(party)).toFixed(2)}H100`} stroke="var(--color-ink)" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
                  <path d={path(rows.map(r => [r.x, y(r.mid)]))} fill="none" stroke={colour(party)} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  {/* Squares that stay square however the plot is stretched: lines of no length with square ends. */}
                  {rows.map(r => r.count != null && <path key={r.x} d={`M${r.x.toFixed(2)} ${y(r.count).toFixed(2)}h0.001`} stroke={colour(party)} strokeWidth={6} strokeLinecap="square" vectorEffect="non-scaling-stroke" />)}
                </g>
              );
            })}
            <path d={`M${x(moments[now].at).toFixed(2)} 0V100`} stroke="var(--color-ink)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          </svg>
          {NIGHT_LEADERS.map((party, k) => (
            <span key={party} className="absolute ml-2 -translate-y-1/2 whitespace-nowrap text-sm font-bold text-ink" style={{ top: `${labels[k].toFixed(2)}%`, left: `${result ? 100 : x(moments.at(-1).at)}%` }}>{name(party)} {f(end(party))}</span>
          ))}
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-graphite">
        {votes && <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-graphite" />{pt ? 'contagem' : 'count'}</span>}
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-3 w-6 border-y-[5px] border-y-rule bg-graphite" />{pt ? 'projeção e margem de 90%' : 'projection and 90% margin'}</span>
        {result && <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block w-5 border-t border-dashed border-ink" />{pt ? 'resultado' : 'result'}</span>}
        <span>{pt ? 'Em baixo, a percentagem de votos já apurada.' : 'Along the bottom, the share of votes counted.'}</span>
      </figcaption>
      <ChartTable
        caption={votes ? (pt ? 'Contagem e projeção ao longo da noite, em % dos votos' : 'Count and projection through the night, % of votes') : pt ? 'Deputados projetados ao longo da noite' : 'Projected seats through the night'}
        columns={[pt ? 'Votos contados' : 'Votes counted', ...NIGHT_LEADERS.flatMap(p => [...(votes ? [pt ? `${name(p)}, contagem` : `${name(p)}, count`] : []), pt ? `${name(p)}, projeção` : `${name(p)}, projection`, pt ? `${name(p)}, margem` : `${name(p)}, margin`])]}
        rows={moments.map((m, k) => [[nightClock(m, locale), countedText(m.at, locale)].filter(Boolean).join(', '), ...NIGHT_LEADERS.flatMap(p => { const r = read(k, p); return [...(votes ? [r.count == null ? '—' : f(r.count)] : []), f(r.mid), `${f(r.low)}–${f(r.high)}`]; })])}
      />
    </figure>
  );
}
