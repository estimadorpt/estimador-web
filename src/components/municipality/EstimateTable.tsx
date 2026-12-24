import { IntervalBand, Ruler } from '@/components/instrument';
import { formatElectionProbability } from '@/lib/election-display';
import { partyName } from '@/lib/nowcast-copy';
import { ListSquare } from './marks';

export interface EstimateRow {
  party: string;
  /** Shares in percent. */
  share: number;
  low: number;
  high: number;
  /** The last election's share. */
  before: number | null;
  /** The chance of coming first, 0 to 1. */
  first: number;
}

/** A row's figures are set large from this chance of coming first up. */
const IN_THE_RACE = 0.05;

/**
 * Today's estimate in one municipality: each party's share, its 90% margin with the last result as a
 * black square, and its chance of coming first. All bands share one scale, printed in the head.
 */
export function EstimateTable({ rows, year, locale }: { rows: readonly EstimateRow[]; year: string; locale: string }) {
  const pt = locale !== 'en';
  const max = Math.max(50, Math.ceil(Math.max(...rows.map(r => Math.max(r.high, r.before ?? 0))) / 10) * 10);
  const scale = { min: 0, max };
  const step = max > 60 ? 20 : 10;
  const labels = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  if (labels.at(-1) !== max) labels.push(max);
  // On a phone the scale is a hundred pixels long: every 20, and the end only where it is not on top of the last.
  const phone = labels.filter(v => v % 20 === 0);
  const whole = (v: number) => (v > 0 && v < 1 ? (pt ? 'menos de 1%' : 'under 1%') : `${Math.round(v)}%`);
  return (
    <>
      <table className="w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">
          {pt
            ? `Percentagem estimada de cada partido, a margem que cobre 9 em cada 10 resultados possíveis, o resultado de ${year} e as hipóteses de ficar em primeiro.`
            : `Estimated vote share for each party, the range covering 9 out of 10 possible results, the ${year} result and the chance of coming first.`}
        </caption>
        <colgroup><col className="w-[4.9rem] sm:w-[6rem]" /><col className="w-[2.9rem] sm:w-[4rem]" /><col /><col className="w-[4.6rem] sm:w-[7rem]" /></colgroup>
        <thead>
          <tr className="border-b border-ink align-bottom text-xs leading-[14px] text-graphite">
            <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Partido' : 'Party'}</th>
            <th scope="col" className="pb-1 text-right font-normal">{pt ? 'Votos' : 'Votes'}</th>
            <th scope="col" className="pb-1 pl-3 font-normal sm:pl-5">
              <span className="sr-only">{pt ? '9 em 10 vezes' : '9 in 10 times'}</span>
              <span aria-hidden="true" className="sm:hidden"><Ruler {...scale} minor={step / 2} major={step} labels={phone} unit="%" /></span>
              <span aria-hidden="true" className="max-sm:hidden"><Ruler {...scale} minor={step / 2} major={step} labels={labels} unit="%" /></span>
            </th>
            <th scope="col" className="pb-1 text-right font-normal">{pt ? 'Ficar em primeiro' : 'Coming first'}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const big = r.first >= IN_THE_RACE;
            const range = pt ? `entre ${Math.round(r.low)}% e ${Math.round(r.high)}%` : `${Math.round(r.low)}% to ${Math.round(r.high)}%`;
            const text = formatElectionProbability(r.first, locale);
            return (
              <tr key={r.party} className="border-b border-grid">
                <th scope="row" className="py-2 text-left font-semibold text-ink">
                  <span className="inline-flex items-center gap-1.5 text-base"><ListSquare party={r.party} />{partyName(r.party)}</span>
                </th>
                <td className={`text-right font-bold leading-none tabular-nums text-ink ${big ? 'text-xl' : 'text-base'}`}>{whole(r.share)}</td>
                <td className="pl-3 sm:pl-5">
                  <IntervalBand lo={r.low} md={r.share} hi={r.high} now={r.before} {...scale}
                    label={`${partyName(r.party)}, ${whole(r.share)}, ${range}${r.before == null ? '' : pt ? `; ${Math.round(r.before)}% em ${year}` : `; ${Math.round(r.before)}% in ${year}`}`} />
                  <span className="block text-xs leading-4 tabular-nums text-graphite">{range}</span>
                </td>
                <td className={`text-right tabular-nums ${big ? 'text-xl font-bold leading-none text-ink' : 'text-xs leading-4 text-graphite sm:text-sm'}`}>{text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-graphite">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-7"><IntervalBand lo={2} md={5} hi={8} min={0} max={10} className="!min-w-0" /></span>{pt ? '9 em 10 vezes' : '9 in 10 times'}</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-2 w-2 bg-ink" />{year}</span>
      </p>
    </>
  );
}
