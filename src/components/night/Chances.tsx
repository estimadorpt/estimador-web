import { ProbBar } from '@/components/instrument';
import { Swatch } from '@/components/nowcast/parts';
import { NIGHT_LEADERS, nightName, type NightMoment, type NightReplay } from '@/lib/election-night';
import { formatElectionProbability } from '@/lib/election-display';
import type { NowcastLocale } from '@/lib/nowcast-copy';

/** The three parties that can win the night: the chance of electing most seats, second most, and a majority. */
export function Chances({ moment, replay, locale }: { moment: NightMoment; replay: Pick<NightReplay, 'names'>; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const columns = [
    { key: 'first', label: pt ? 'Ficar em 1.º' : 'Coming first' },
    { key: 'second', label: pt ? 'Ficar em 2.º' : 'Coming second' },
    { key: 'majority', label: pt ? 'Eleger 116' : 'Winning 116' },
  ] as const;
  return (
    <>
    <table className="mt-3 w-full table-fixed border-collapse text-sm">
      <caption className="sr-only">{pt ? 'Hipóteses de cada partido, em número de deputados.' : 'Each party’s chances, based on seats.'}</caption>
      <colgroup><col className="w-[23%]" /><col /><col /><col /></colgroup>
      <thead>
        <tr className="border-b border-ink text-xs text-graphite">
          <th scope="col" className="pb-1 text-left font-normal"><span className="sr-only">{pt ? 'Partido' : 'Party'}</span></th>
          {columns.map(c => <th key={c.key} scope="col" className="pb-1 text-left font-normal">{c.label}</th>)}
        </tr>
      </thead>
      <tbody>
        {NIGHT_LEADERS.map(party => (
          <tr key={party} className="border-b border-grid">
            <th scope="row" className="py-2 text-left font-semibold text-ink"><span className="inline-flex items-center gap-1.5"><Swatch party={party} />{nightName(replay, party)}</span></th>
            {columns.map(c => (
              <td key={c.key} className="py-2 align-top tabular-nums text-ink">
                <span className="block leading-5">{formatElectionProbability(moment.parties[party][c.key], locale)}</span>
                <ProbBar p={moment.parties[party][c.key]} width={72} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    <p className="mt-2 text-xs text-graphite">{pt ? 'Em número de deputados, excluindo os 4 da emigração, que são apurados dias depois.' : 'Based on seats, excluding the 4 emigrant seats counted days later.'}</p>
    </>
  );
}
