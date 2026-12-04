import { formatElectionPercent } from '@/lib/election-display';
import { partyName } from '@/lib/nowcast-copy';
import type { DistrictRow } from '@/lib/nowcast-districts';
import { formatSignedNumber } from '@/lib/typography';
import { Swatch } from '@/components/nowcast/parts';

/**
 * The 20 districts in one table, the least settled first: who is ahead in votes, how the most
 * likely result differs from the last election, and which parties could still end a seat above or
 * below their own most likely number. On a
 * phone each district is a block and every figure carries its column's name.
 */
export function DistrictTable({ rows, locale, sinceYear }: { rows: readonly DistrictRow[]; locale: string; sinceYear: string }) {
  const pt = locale !== 'en';
  const share = (v: number) => formatElectionPercent(v, locale, 1);
  const whole = (v: number) => `${Math.round(v * 100)}%`;
  const heads = {
    lead: pt ? 'À frente nos votos' : 'Ahead in votes',
    change: pt ? `Desde ${sinceYear}, o mais provável` : `Since ${sinceYear}, most likely`,
    open: pt ? 'Em aberto' : 'Open',
  };
  const Label = ({ children }: { children: string }) => <span className="block text-[12px] leading-4 text-graphite md:hidden">{children}</span>;
  const cell = 'block py-0.5 align-top md:table-cell md:py-2 md:pl-4';
  return (
    <table className="block w-full border-collapse text-[14.5px] md:table">
      <caption className="sr-only">
        {pt
          ? `Os ${rows.length} círculos: os dois partidos à frente nos votos, a diferença entre o resultado mais provável e ${sinceYear}, e os partidos que podem eleger mais um deputado, ou menos um, do que o seu número mais provável.`
          : `The ${rows.length} districts: the two parties ahead in votes, how the most likely result differs from ${sinceYear}, and the parties that could win one seat more, or one fewer, than their own most likely number.`}
      </caption>
      <thead className="sr-only md:not-sr-only md:table-header-group">
        <tr className="border-b border-ink text-[12.5px] text-graphite">
          <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Círculo' : 'District'}</th>
          <th scope="col" className="pb-1 pl-4 text-left font-normal">{heads.lead}</th>
          <th scope="col" className="pb-1 pl-4 text-left font-normal">{heads.change}</th>
          <th scope="col" className="pb-1 pl-4 text-left font-normal">{heads.open}</th>
        </tr>
      </thead>
      <tbody className="block md:table-row-group">
        {rows.map(r => (
          <tr key={r.district} className="block border-b border-grid py-2.5 md:table-row md:py-0">
            <th scope="row" className="block pb-1 text-left align-top text-[15.5px] font-semibold text-ink md:table-cell md:w-[11rem] md:py-2">{r.district}</th>
            <td className={`${cell} md:w-[16rem] md:whitespace-nowrap`}>
              <Label>{heads.lead}</Label>
              <span className="flex flex-wrap gap-x-3 tabular-nums">
                {r.lead.map((l, i) => (
                  <span key={l.party} className={`inline-flex items-center gap-1.5 ${i === 0 ? 'font-semibold text-ink' : 'text-graphite'}`}><Swatch party={l.party} />{partyName(l.party)} {share(l.share)}</span>
                ))}
              </span>
            </td>
            <td className={cell}>
              <Label>{heads.change}</Label>
              {r.change.length > 0 ? (
                <span className="flex flex-wrap gap-x-3 tabular-nums text-ink">
                  {r.change.map(c => (
                    <span key={c.party} className="inline-flex items-center gap-1.5"><Swatch party={c.party} />{partyName(c.party)} {formatSignedNumber(c.delta, locale, 0)}</span>
                  ))}
                </span>
              ) : <span className="text-graphite">{pt ? 'sem mudanças' : 'no change'}</span>}
            </td>
            <td className={`${cell} md:w-[17rem]`}>
              <Label>{heads.open}</Label>
              {r.oneMore.length + r.oneFewer.length > 0 ? (
                <>
                  {([[pt ? 'mais um' : 'one more', r.oneMore], [pt ? 'menos um' : 'one fewer', r.oneFewer]] as const).map(([word, parties]) => parties.length > 0 && (
                    <span key={word} className="flex flex-wrap gap-x-3 tabular-nums text-ink">
                      <span className="text-graphite">{word}</span>
                      {parties.map(o => (
                        <span key={o.party} className="inline-flex items-center gap-1.5"><Swatch party={o.party} />{partyName(o.party)} {whole(o.p)}</span>
                      ))}
                    </span>
                  ))}
                </>
              ) : <span className="text-graphite">{pt ? 'nenhum deputado' : 'no seat'}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
