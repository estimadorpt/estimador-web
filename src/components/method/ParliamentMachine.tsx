'use client';

import { ParliamentBar } from '@/components/charts/ParliamentBar';
import { partyName } from '@/lib/nowcast-copy';
import { CountingMachine, type CountOutcome } from './CountingMachine';

/** Whole parliaments from the estimate, one at a time, and the count of who has most seats in them. */
export function ParliamentMachine({ parliaments, parties, outcomes, winners, total, majority, locale }: {
  /** Seats per party, in `parties`' order. */
  parliaments: ReadonlyArray<readonly number[]>;
  parties: readonly string[];
  outcomes: readonly CountOutcome[];
  winners: readonly number[];
  /** "4 000": the scenarios behind the published shares. */
  total: string;
  majority: number;
  locale: string;
}) {
  const pt = locale !== 'en';
  return (
    <CountingMachine
      winners={winners}
      outcomes={outcomes}
      locale={locale}
      copy={pt ? {
        one: 'Mais um parlamento', more: n => `Mais ${n}`, all: n => `Todos os ${n}`, again: 'Recomeçar',
        counted: n => (n === 1 ? '1 parlamento possível' : `${n} parlamentos possíveis`),
        publishedHead: `nos ${total}`, squares: 'Um quadrado por parlamento, na cor do partido com mais deputados. As contagens estão na tabela a seguir.',
      } : {
        one: 'Another parliament', more: n => `${n} more`, all: n => `All ${n}`, again: 'Start again',
        counted: n => (n === 1 ? '1 possible parliament' : `${n} possible parliaments`),
        publishedHead: `in all ${total}`, squares: 'One square per parliament, in the colour of the party with most seats. The counts are in the table below.',
      }}
    >
      {index => {
        const seats = parties.map((party, i) => ({ party, seats: parliaments[index][i] }));
        return (
          <div>
            <p className="border-b border-ink pb-1.5 text-[14px] font-semibold leading-5 text-ink tnum">{pt ? `Parlamento ${index + 1}` : `Parliament ${index + 1}`}</p>
            <div className="mt-3">
              <ParliamentBar
                seats={seats}
                majority={majority}
                majorityLabel={pt ? `${majority} para a maioria` : `${majority} for a majority`}
                label={seats.filter(s => s.seats > 0).map(s => `${partyName(s.party)} ${s.seats}`).join(', ')}
                locale={locale}
              />
            </div>
            <ol className="mt-4 border-t border-rule text-[14px]">
              {[...seats].sort((a, b) => b.seats - a.seats).slice(0, 3).map((s, i) => (
                <li key={i} className={`flex min-h-8 items-center justify-between border-b border-grid text-ink ${i === 0 ? 'font-bold' : ''}`}>
                  <span>{partyName(s.party)}</span><span className="tnum">{s.seats}</span>
                </li>
              ))}
            </ol>
          </div>
        );
      }}
    </CountingMachine>
  );
}
