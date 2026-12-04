import type { ReactNode } from 'react';
import { ParliamentBar } from '@/components/charts/ParliamentBar';
import { majorityThreshold } from '@/lib/config/blocs';
import { partyName } from '@/lib/nowcast-copy';
import { governSums, groupLabel, type AvailableNowcast } from '@/lib/nowcast-overview';
import { NOWCAST_HOUSE_ORDER } from '@/lib/utils/data-loader';
import { SumRow } from './parts';

/**
 * Who could govern without Chega: the heading, the 230 seats as one bar and the sums against
 * 116 (`governSums`, which decides the heading and the rows from the same seats). One block
 * for the Resumo page and the homepage hero, so the two cannot drift.
 */
export function GovernBlock({ nowcast, locale, heading: Heading, headingId, headingClassName, children }: {
  nowcast: AvailableNowcast;
  locale: string;
  heading: 'h2' | 'h3';
  headingId?: string;
  headingClassName: string;
  /** What follows the sums (the Resumo page folds the sums with Chega here). */
  children?: ReactNode;
}) {
  const pt = locale !== 'en';
  const { seats, majorities } = nowcast;
  const house = NOWCAST_HOUSE_ORDER.map(p => seats.seats.find(s => s.party === p)).filter((s): s is { party: string; seats: number } => s != null);
  const { sums, title } = governSums(seats.seats, majorities, locale);
  return (
    <>
      <Heading id={headingId} className={headingClassName}>{title}</Heading>
      <p className="mb-2 mt-3 text-[12.5px] text-graphite">{pt ? 'Os 230 deputados, da esquerda para a direita' : 'The 230 seats, left to right'}</p>
      <ParliamentBar
        seats={house}
        majority={majorityThreshold}
        label={house.map(s => `${partyName(s.party)} ${s.seats}`).join(', ')}
        majorityLabel={pt ? `${majorityThreshold} para a maioria` : `${majorityThreshold} for a majority`}
        locale={locale}
      />
      <table className="mt-4 w-full border-collapse border-t border-ink">
        <caption className="sr-only">{pt ? 'Deputados de cada soma de partidos sem o Chega, face aos 116 da maioria.' : 'Seats for each group of parties without Chega, against the 116 of a majority.'}</caption>
        <tbody>
          {[...sums].reverse().map(s => <SumRow key={s.parties.join('+')} parties={s.parties} label={groupLabel(s.parties, locale)} total={s.total} locale={locale} />)}
        </tbody>
      </table>
      {children}
    </>
  );
}
