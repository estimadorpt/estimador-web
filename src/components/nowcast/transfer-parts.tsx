import { partyColors } from '@/lib/config/colors';
import { formatElectionNumber } from '@/lib/election-display';
import { withMinus } from '@/lib/typography';
import { groupName } from '@/lib/vote-transfers-copy';
import { ABSTAINED, hundred, mainParts, OTHERS, type Part, type Range3, type TransferRow } from '@/lib/vote-transfers';
import { IntervalBand, Ruler } from '@/components/instrument';
import type { NowcastLocale } from '@/lib/nowcast-copy';

/** Two greys that are no party's: other lists with blank and null votes, and not voting. */
const GREY: Record<string, string> = { [OTHERS]: '#c4c4c4', [ABSTAINED]: '#8a8a8a' };
export const groupColour = (group: string) => GREY[group] ?? partyColors[group as keyof typeof partyColors] ?? '#5e5e5e';

export function GroupSwatch({ group }: { group: string }) {
  return <i aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0" style={{ background: groupColour(group) }} />;
}

/** A share of a hundred in whole people; what rounds to nothing is "<1". */
export const people = (v: number) => (v > 0 && v < 0.5 ? '<1' : String(Math.round(v)));
/** A part's count; one too small to be a whole person is "<1". */
export const countText = (p: Part) => (p.n === 0 ? people(Math.min(p.range[0], 0.49)) : String(p.n));
export const rangeText = ([, lo, hi]: Range3, locale: string, write: (v: number) => string = people) =>
  `${write(lo)} ${locale === 'en' ? 'to' : 'a'} ${write(hi)}`;

/**
 * One hundred voters as squares, coloured by the other vote, with the counts beside them: the
 * parts of three people or more with their 90% range, and the rest in one line. The band is drawn
 * from ten people up: on a 0–100 ruler a smaller one collapses into the no-margin glyph.
 */
const BAND_FROM = 10;
export function HundredVoters({ id, title, row, own, columnHead, locale }: { id: string; title: string; row: TransferRow; own?: string; columnHead: string; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const parts = hundred(row, own);
  const { main, rest } = mainParts(parts);
  return (
    <section aria-labelledby={id} className="border-t border-ink pt-3">
      <h2 id={id} className="text-lg text-ink">{title}</h2>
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

/** One balance from the party that loses to the one that gains, with its band on a shared scale. */
export function BalanceRow({ from, to, label, value, scale, write, locale }: { from: string; to: string; label: string; value: Range3; scale: { min: number; max: number }; write: (v: number) => string; locale: string }) {
  return (
    <tr className="border-b border-grid">
      <th scope="row" className="py-2 text-left font-normal text-ink">
        <span className="flex items-center gap-1.5 text-base leading-5"><GroupSwatch group={from} /><GroupSwatch group={to} /><span>{label}</span></span>
      </th>
      <td className="text-right font-display text-base font-bold tabular-nums text-ink">{write(value[0])}</td>
      <td className="pl-3">
        <IntervalBand lo={value[1]} md={value[0]} hi={value[2]} {...scale} reference={0} />
        <span className="block whitespace-nowrap text-xs leading-4 tabular-nums text-graphite">{rangeText(value, locale, write)}</span>
      </td>
    </tr>
  );
}

/** Votes to a precision the margin deserves: two significant figures, at least to the ten. */
export function roundVotes(v: number): number {
  const a = Math.abs(v);
  const step = a >= 10000 ? 1000 : a >= 1000 ? 100 : 10;
  return Math.round(v / step) * step || 0;
}
export const votesText = (v: number, locale: string) => withMinus(formatElectionNumber(roundVotes(v), locale));
