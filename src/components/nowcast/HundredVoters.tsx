'use client';

import { IntervalBand, Ruler } from '@/components/instrument';
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { hundred, mainParts, type TransferRow } from '@/lib/vote-transfers';
import { groupName } from '@/lib/vote-transfers-copy';
import { groupColour, GroupSwatch, rangeText } from './transfer-parts';

/** From how many people a part's margin is drawn. */
const BAND_FROM = 10;

/**
 * One hundred voters as squares, coloured by the other vote, with the counts beside them: the
 * parts of three people or more with their 90% range, and the rest in one line. The band is drawn
 * from ten people up: on a 0–100 ruler a smaller one collapses into the no-margin glyph.
 *
 * A client component with no state, so that the page's payload holds each table and not its squares.
 */
export function HundredVoters({ id, title, row, own, columnHead, locale }: { id: string; title: string; row: TransferRow; own?: string; columnHead: string; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const parts = hundred(row, own);
  const { main, rest } = mainParts(parts);
  return (
    <section aria-labelledby={id} className="border-t border-ink pt-3">
      <h3 id={id} className="text-lg text-ink">{title}</h3>
      <div className="mt-3 grid grid-cols-[6.25rem_minmax(0,1fr)] items-start gap-x-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-6">
        <div className="grid grid-cols-10 gap-0.5 pt-1 sm:gap-[3px]" role="img" aria-label={parts.filter(p => p.n > 0).map(p => `${groupName(p.party, locale)} ${p.n}`).join(', ')}>
          {parts.flatMap(p => Array.from({ length: p.n }, (_, i) => <i key={`${p.party}${i}`} className="block aspect-square" style={{ background: groupColour(p.party) }} />))}
        </div>
        <table className="w-full table-fixed border-collapse text-sm">
          <caption className="sr-only">{title}</caption>
          <colgroup><col className="w-[6.4rem]" /><col className="w-[1.8rem]" /><col /></colgroup>
          <thead>
            <tr className="border-b border-ink align-bottom text-xs text-graphite">
              <th scope="col" className="pb-1 text-left font-normal">{columnHead}</th>
              <th scope="col" className="relative pb-1 font-normal"><span className="absolute bottom-1 right-0 whitespace-nowrap">{pt ? 'Em 100' : 'In 100'}</span></th>
              <th scope="col" className="pb-1 pl-2.5 font-normal"><span className="sr-only">{pt ? '9 em 10 vezes' : '9 in 10 times'}</span><span aria-hidden="true"><Ruler min={0} max={100} minor={10} major={50} labels={[0, 50, 100]} className="!min-w-0" /></span></th>
            </tr>
          </thead>
          <tbody>
            {main.map(p => (
              <tr key={p.party} className="border-b border-grid">
                <th scope="row" className="py-1.5 text-left font-semibold text-ink"><span className="inline-flex items-center gap-1.5 leading-4"><GroupSwatch group={p.party} />{groupName(p.party, locale)}</span></th>
                <td className="text-right font-display text-lg font-bold leading-none tabular-nums text-ink">{p.n}</td>
                <td className="pl-2.5">
                  {p.n >= BAND_FROM && <IntervalBand lo={p.range[1]} md={p.range[0]} hi={p.range[2]} min={0} max={100} className="!min-w-0" />}
                  <span className="block whitespace-nowrap text-xs leading-4 tabular-nums text-graphite">{rangeText(p.range, locale)}</span>
                </td>
              </tr>
            ))}
            {rest > 0 && (
              <tr className="border-b border-grid">
                <th scope="row" className="py-1.5 text-left font-normal text-graphite">{pt ? 'Restantes' : 'The rest'}</th>
                <td className="text-right tabular-nums text-graphite">{rest}</td>
                <td />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
