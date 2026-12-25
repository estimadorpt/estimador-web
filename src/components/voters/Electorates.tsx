import { ABSTENTION } from '@/lib/simulator/engine';
import { BRAND } from '@/lib/brand';
import { ChartTable } from '@/components/viz/ChartTable';
import { ALL, electorates, type VoterGroups } from '@/lib/voter-groups';
import { bandHead, optionName, whole, type Locale } from '@/lib/voter-groups-copy';
import { Swatch } from './parts';

/** Black text keeps 4.5:1 down to this grey (election-heatmap.test.ts holds the same ramp). */
const LIGHT = 236;
const DARK = 172;

/** Darker the further a part is above everyone's; blank where the margin reaches the average. */
function shade(share: number, low: number, everyone: number): string {
  if (low <= everyone) return BRAND.paper;
  const grey = Math.round(LIGHT + (DARK - LIGHT) * Math.min(1, share / everyone - 1));
  return `rgb(${grey}, ${grey}, ${grey})`;
}

/** Where each party's votes come from: of every hundred, how many from each age, from women and from graduates. */
export function Electorates({ v, title, locale }: { v: VoterGroups; title: string; locale: Locale }) {
  const pt = locale === 'pt';
  const [everyone, ...rows] = electorates(v);
  const heads = [...v.bands.map(b => bandHead(b, locale)), pt ? 'Mulheres' : 'Women', pt ? 'Curso superior' : 'Degree'];
  const edge = (i: number) => (i >= v.bands.length ? 'border-l border-rule' : '');
  const line = (row: typeof everyone, plain = false) => (
    <tr key={row.list} className={plain ? 'border-b border-ink' : row.list === ABSTENTION ? 'border-t border-ink' : 'border-b border-grid'}>
      <th scope="row" className="py-2 pr-1 text-left font-semibold leading-4 text-ink">
        <span className="inline-flex items-center gap-1.5">{row.list !== ALL && <Swatch list={row.list} />}{optionName(row.list, locale)}</span>
      </th>
      {row.parts.map((p, i) => (
        <td key={i} className={`text-center tabular-nums text-ink ${edge(i)}`} style={plain ? undefined : { background: shade(p.share, p.low, everyone.parts[i].share) }}>{whole(p.share, locale)}</td>
      ))}
    </tr>
  );
  return (
    <>
      <table className="w-full max-w-4xl table-fixed border-collapse text-sm">
        <caption className="sr-only">{title}</caption>
        <colgroup><col className="w-[5.25rem] sm:w-36" />{heads.map((h, i) => <col key={h} className={i >= v.bands.length ? 'w-[3.4rem] sm:w-24' : ''} />)}</colgroup>
        <thead>
          <tr className="border-b border-ink align-bottom text-xs text-graphite">
            <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Em 100 votos' : 'Per 100 votes'}</th>
            {heads.map((h, i) => <th key={h} scope="col" className={`px-0.5 pb-1 text-center font-normal leading-4 ${edge(i)}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>{line(everyone, true)}{rows.map(r => line(r))}</tbody>
      </table>
      <p className="mt-2 max-w-3xl text-sm text-graphite">
        {pt
          ? 'Os valores a cinzento são mais altos do que no conjunto de todos os votos, mesmo contando com a margem. Na última linha, os números são por cada 100 pessoas que não votaram.'
          : 'Shaded figures are higher than across all votes, even allowing for the margin. In the last row, the figures are out of every 100 people who did not vote.'}
      </p>
      <ChartTable
        caption={pt ? `${title}, com a margem de 90%` : `${title}, with the 90% margin`}
        summaryLabel={pt ? 'Ver com margens' : 'View with margins'}
        columns={[pt ? 'Em 100 votos' : 'Per 100 votes', ...heads]}
        rows={[everyone, ...rows].map(r => [optionName(r.list, locale), ...r.parts.map(p => `${whole(p.share, locale)} (${whole(p.low, locale)}–${whole(p.high, locale)})`)])}
        align={['left', ...heads.map(() => 'right' as const)]}
      />
    </>
  );
}
