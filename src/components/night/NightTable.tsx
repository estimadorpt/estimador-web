import { Fragment } from 'react';
import { IntervalBand, Ruler } from '@/components/instrument';
import { Swatch } from '@/components/nowcast/parts';
import { nightName, nightReference, nightRows, type NightMoment, type NightReplay, type NightView } from '@/lib/election-night';
import { formatElectionNumber } from '@/lib/election-display';
import type { NowcastLocale } from '@/lib/nowcast-copy';

const SCALE = {
  votes: { min: 0, max: 46, minor: 2, major: 10, labels: [0, 10, 20, 30, 40] },
  seats: { min: 0, max: 120, minor: 10, major: 20, labels: [0, 40, 80, 120] },
} as const;
/** Below this a band collapses into a tick on the ruler, so only its range is printed. */
const DRAWN = { votes: 5, seats: 9 } as const;

/**
 * Every party at one moment: the count so far, the projection with its margin, and what it is read against,
 * the final result of a past night or, on a live one, the election before.
 */
export function NightTable({ moment, replay, view, locale }: { moment: NightMoment; replay: NightReplay; view: NightView; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const { by, outcome } = nightReference(replay);
  const before = replay.previous.slice(0, 4);
  const against = by === 'result' ? (pt ? 'resultado final' : 'final result') : pt ? `resultado de ${before}` : `${before} result`;
  const { minor, major, labels, ...scale } = SCALE[view];
  const votes = view === 'votes';
  const f = (v: number) => formatElectionNumber(v, locale, votes ? 1 : 0);
  const name = (party: string) => (party === 'OTH' ? (pt ? 'Outros' : 'Others') : nightName(replay, party));
  const head = 'pb-1 text-right font-normal';
  const ruler = <Ruler {...scale} minor={minor} major={major} labels={[...labels]} unit={votes ? '%' : ''} />;
  return (
    <>
      <table className="mt-3 w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">
          {votes
            ? pt ? `Percentagem de votos por partido, com a contagem atual, a projeção com margem de 90% e o ${against}.` : `Vote share by party, showing the count so far, the projection with its 90% margin and the ${against}.`
            : pt ? `Deputados por partido, com a projeção, a margem de 90% e o ${against}.` : `Seats by party, showing the projection with its 90% margin and the ${against}.`}
        </caption>
        <colgroup>
          <col className="w-[4.8rem]" />{votes && <col className="w-[3.7rem]" />}<col className="w-[3.8rem]" /><col /><col className="w-[3.9rem]" />
        </colgroup>
        <thead>
          <tr className="border-b border-ink align-bottom text-xs leading-[14px] text-graphite">
            <th scope="col" className="pb-1 text-left font-normal"><span className="sr-only">{pt ? 'Partido' : 'Party'}</span></th>
            {votes && <th scope="col" className={head}>{pt ? 'Contagem' : 'Count'}</th>}
            <th scope="col" className={head}>{pt ? 'Projeção' : 'Projection'}</th>
            <th scope="col" className="pb-1 pl-3 text-left font-normal"><span className="sm:sr-only">{pt ? 'Margem' : 'Margin'}<span className="sr-only">{pt ? ' de 90%' : ', 90%'}</span></span><span aria-hidden="true" className="max-sm:hidden">{ruler}</span></th>
            <th scope="col" className={head}>{by === 'previous' ? before : pt ? 'Resultado' : 'Result'}</th>
          </tr>
        </thead>
        <tbody>
          {/* On a phone the bands take the table's whole width, a line under each party, on this ruler. */}
          <tr aria-hidden="true" className="sm:hidden"><td colSpan={votes ? 5 : 4}>{ruler}</td></tr>
          {nightRows(replay).map(party => {
            const row = moment.parties[party];
            const [mid, low, high] = votes ? [row.share * 100, row.low * 100, row.high * 100] : [row.seats, row.seatsLow, row.seatsHigh];
            const final = votes ? outcome[party].share * 100 : outcome[party].seats;
            const drawn = Math.max(final, mid) >= DRAWN[view];
            const band = drawn && <IntervalBand lo={low} md={mid} hi={high} now={votes && row.count != null ? row.count * 100 : null} reference={final} {...scale} />;
            return (
              <Fragment key={party}>
              <tr className={drawn ? 'sm:border-b sm:border-grid' : 'border-b border-grid'}>
                <th scope="row" className={`text-left font-semibold text-ink ${drawn ? 'pt-1.5 sm:pb-1.5' : 'py-1'}`}>
                  <span className={`inline-flex items-center gap-1.5 ${drawn ? 'text-base' : 'text-sm'}`}><Swatch party={party} />{name(party)}</span>
                </th>
                {votes && <td className="text-right tabular-nums text-graphite">{row.count == null ? '—' : f(row.count * 100)}</td>}
                <td className={`text-right font-display font-bold leading-none tabular-nums text-ink ${drawn ? 'text-lg' : 'text-base'}`}>{f(mid)}</td>
                <td className="pl-3">
                  <span className="max-sm:hidden">{band}</span>
                  <span className="block text-xs leading-4 tabular-nums text-graphite">{moment.at === 1 ? (pt ? 'contado' : 'counted') : pt ? `${f(low)} a ${f(high)}` : `${f(low)} to ${f(high)}`}</span>
                </td>
                <td className="text-right tabular-nums text-ink">{f(final)}</td>
              </tr>
              {drawn && <tr aria-hidden="true" className="border-b border-grid sm:hidden"><td colSpan={votes ? 5 : 4} className="pb-1.5">{band}</td></tr>}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-graphite">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-7"><IntervalBand lo={2} md={5} hi={8} min={0} max={10} className="!min-w-0" /></span>{pt ? 'projeção e margem (9 em cada 10 vezes)' : 'projection and margin (9 times out of 10)'}</span>
        {votes && <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-2 w-2 bg-ink" />{pt ? 'contagem até agora' : 'count so far'}</span>}
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-3 border-l border-dashed border-ink" />{against}</span>
      </p>
    </>
  );
}
