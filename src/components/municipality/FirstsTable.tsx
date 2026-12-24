import { IntervalBand, Ruler } from '@/components/instrument';
import type { MunicipalitiesEstimate } from '@/lib/municipalities/types';
import { partyName } from '@/lib/nowcast-copy';
import { ListSquare } from './marks';

/** In how many municipalities each party is ahead now, the margin of that count and how many it won last time (black square). */
export function FirstsTable({ firsts, before, places, year, locale }: { firsts: MunicipalitiesEstimate['firsts']; before: ReadonlyMap<string, number>; places: number; year: string; locale: string }) {
  const pt = locale !== 'en';
  const rows = Object.entries(firsts).map(([party, v]) => ({ party, ...v })).sort((a, b) => b.likeliest - a.likeliest);
  const scale = { min: 0, max: places };
  return (
    <>
      <table className="w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">
          {pt
            ? `Em quantos concelhos cada partido está à frente, a margem que cobre 9 em cada 10 resultados possíveis e quantos ganhou em ${year}.`
            : `How many municipalities each party leads in, the range covering 9 out of 10 possible results and how many it won in ${year}.`}
        </caption>
        <colgroup><col className="w-[5rem]" /><col className="w-[4rem]" /><col /><col className="w-[3.2rem]" /></colgroup>
        <thead>
          <tr className="border-b border-ink align-bottom text-xs leading-[14px] text-graphite">
            <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Partido' : 'Party'}</th>
            <th scope="col" className="pb-1 text-right font-normal">{pt ? 'À frente' : 'Ahead'}</th>
            <th scope="col" className="pb-1 pl-4 font-normal">
              <span className="sr-only">{pt ? '9 em 10 vezes' : '9 in 10 times'}</span>
              <span aria-hidden="true"><Ruler {...scale} minor={50} major={100} labels={[0, 100, 200, places]} /></span>
            </th>
            <th scope="col" className="pb-1 text-right font-normal">{pt ? `Em ${year}` : `In ${year}`}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.party} className="border-b border-grid">
              <th scope="row" className="py-2 text-left font-semibold text-ink"><span className="inline-flex items-center gap-1.5 text-base"><ListSquare party={r.party} />{partyName(r.party)}</span></th>
              <td className="text-right text-xl font-bold leading-none tabular-nums text-ink">{r.likeliest}</td>
              <td className="pl-4">
                <IntervalBand lo={r.low} md={r.likeliest} hi={r.high} now={before.get(r.party) ?? 0} {...scale} label={pt ? `${partyName(r.party)}, entre ${r.low} e ${r.high} concelhos` : `${partyName(r.party)}, ${r.low} to ${r.high} municipalities`} />
                <span className="block text-xs leading-4 tabular-nums text-graphite">{pt ? `entre ${r.low} e ${r.high}` : `${r.low} to ${r.high}`}</span>
              </td>
              <td className="text-right tabular-nums text-ink">{before.get(r.party) ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-graphite">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-7"><IntervalBand lo={2} md={5} hi={8} min={0} max={10} className="!min-w-0" /></span>{pt ? '9 em 10 vezes' : '9 in 10 times'}</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-2 w-2 bg-ink" />{year}</span>
      </p>
    </>
  );
}
