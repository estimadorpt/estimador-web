import { partyColors } from '@/lib/config/colors';
import { formatElectionNumber } from '@/lib/election-display';
import { withMinus } from '@/lib/typography';
import { ABSTAINED, OTHERS, type Part, type Range3 } from '@/lib/vote-transfers';
import { IntervalBand } from '@/components/instrument';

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
