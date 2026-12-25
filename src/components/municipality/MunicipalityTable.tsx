'use client';

import { Disclosure } from '@/components/viz/Disclosure';
import { formatElectionProbability } from '@/lib/election-display';
import type { HubRow } from '@/lib/municipalities/hub';
import { cameFirst } from '@/lib/municipalities/lists';
import { municipalityHref } from '@/lib/municipalities/routes';
import { partyName } from '@/lib/nowcast-copy';
import { formatCount } from '@/lib/population/format';
import { ListSquare } from './marks';

/** Shown before the reader asks for the rest. */
const FIRST = 20;

/**
 * Every municipality, the most votes first: who won last time, and who is ahead now. The map's table
 * twin; each name opens its page. A client component with no state, so that the page's payload holds
 * the rows once, shared with the map, and not the markup of 308 lines.
 */
export function MunicipalityTable({ rows, year, locale }: { rows: readonly HubRow[]; year: string; locale: string }) {
  const pt = locale !== 'en';
  const language = pt ? 'pt' : 'en';
  const live = rows.some(r => r.now);
  const table = (part: readonly HubRow[]) => (
    <table className="w-full table-fixed border-collapse text-sm">
      <caption className="sr-only">
        {pt ? `Quem ganhou em cada concelho em ${year} e quem está à frente hoje, com as hipóteses de ficar em primeiro.` : `Who won each municipality in ${year} and which party leads today, with its chance of coming first.`}
      </caption>
      <colgroup><col /><col className="hidden w-[7rem] sm:table-column" /><col className="w-[7rem] sm:w-[9rem]" />{live && <col className="w-[7.2rem] sm:w-[13rem]" />}</colgroup>
      <thead>
        <tr className="border-b border-ink align-bottom text-xs text-graphite">
          <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Concelho' : 'Municipality'}</th>
          <th scope="col" className="hidden pb-1 text-right font-normal sm:table-cell">{pt ? `Votos em ${year}` : `Votes in ${year}`}</th>
          <th scope="col" className="pb-1 pl-2 text-left font-normal sm:pl-10">{pt ? `Ganhou em ${year}` : `Won in ${year}`}</th>
          {live && <th scope="col" className="pb-1 text-left font-normal sm:pl-10">{pt ? 'À frente hoje e hipóteses' : 'Ahead today and chance'}</th>}
        </tr>
      </thead>
      <tbody>
        {part.map(r => (
          <tr key={r.code} className="border-b border-grid">
            <th scope="row" className="text-left font-normal">
              <a href={municipalityHref(r.slug, language)} className="flex min-h-11 items-center py-1.5 leading-[18px] text-ink underline decoration-scale underline-offset-4 hover:decoration-ink">{r.name}</a>
            </th>
            <td className="hidden text-right tabular-nums text-graphite sm:table-cell">{formatCount(r.votes, language)}</td>
            <td className="pl-2 text-ink sm:pl-10">
              {cameFirst(r.before.party).map(p => (
                <span key={p} className="flex items-center gap-1.5"><ListSquare party={p} />{partyName(p)} {Math.round(r.before.share)}%</span>
              ))}
            </td>
            {live && (
              <td className="text-ink sm:pl-10">
                {r.now && <span className="inline-flex flex-wrap items-center gap-x-1.5"><ListSquare party={r.now.party} />{partyName(r.now.party)}<span className="tabular-nums text-graphite">{formatElectionProbability(r.now.p, locale)}</span></span>}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
  const rest = rows.slice(FIRST);
  return (
    <>
      {table(rows.slice(0, FIRST))}
      {rest.length > 0 && (
        <Disclosure summary={pt ? `Ver os outros ${rest.length} concelhos` : `Show the other ${rest.length} municipalities`} className="mt-1">
          {table(rest)}
        </Disclosure>
      )}
    </>
  );
}
