import { Disclosure } from '@/components/viz/Disclosure';
import { ParishLink } from '@/components/population/ParishLink';
import { formatCount } from '@/lib/population/format';
import { cameFirst, shareInParish } from '@/lib/municipalities/lists';
import { partyName } from '@/lib/nowcast-copy';
import type { MunicipalityFile, ParishVote } from '@/lib/municipalities/types';
import { ListSquare } from './marks';

/** Shown before the reader asks for the rest. */
const FIRST = 10;

/**
 * The municipality's parishes in the last election, largest first: votes cast and the share of its
 * three largest lists and of any other that won one, the winner's in bold beside its square (both, in
 * a tie). Each name opens the parish's page.
 */
export function ParishVotes({ file, parties, lists, locale, year }: { file: MunicipalityFile; parties: readonly string[]; lists: readonly string[]; locale: string; year: string }) {
  const { parishes } = file;
  const pt = locale !== 'en';
  const language = pt ? 'pt' : 'en';
  const table = (rows: readonly ParishVote[], head: boolean) => (
    <table className="w-full table-fixed border-collapse text-sm">
      <caption className="sr-only">{pt ? `Votos e percentagens por freguesia em ${year}.` : `Votes and shares by parish in ${year}.`}</caption>
      <colgroup><col /><col className="w-[3.4rem]" />{parties.map(p => <col key={p} className="w-[3.5rem] sm:w-[4.2rem]" />)}</colgroup>
      <thead className={head ? '' : 'sr-only'}>
        <tr className="border-b border-ink align-bottom text-xs text-graphite">
          <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Freguesia' : 'Parish'}</th>
          <th scope="col" className="pb-1 text-right font-normal">{pt ? 'Votos' : 'Votes'}</th>
          {parties.map(p => <th key={p} scope="col" className="pb-1 text-right font-normal">{partyName(p)}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(parish => {
          const [code, name, votes, , first] = parish;
          return (
            <tr key={code} className="border-b border-grid">
              <th scope="row" className="py-0 text-left font-normal">
                <ParishLink code={code} locale={language} className="flex min-h-11 items-center py-1.5 pr-2 leading-[18px] text-ink underline decoration-scale underline-offset-4 hover:decoration-ink">{name}</ParishLink>
              </th>
              <td className="text-right tabular-nums text-graphite">{formatCount(votes, language)}</td>
              {parties.map(p => {
                const won = cameFirst(first).includes(p);
                return (
                  <td key={p} className={`text-right tabular-nums text-ink ${won ? 'font-bold' : ''}`}>
                    <span className="inline-flex items-center gap-1">{won && <ListSquare party={p} />}{Math.round((shareInParish(file, lists, p, parish) ?? 0) / 10)}%</span>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  const rest = parishes.slice(FIRST);
  return (
    <>
      {table(parishes.slice(0, FIRST), true)}
      {rest.length > 0 && (
        <Disclosure summary={pt ? `Ver as outras ${rest.length} freguesias` : `Show the other ${rest.length} parishes`} className="mt-1">
          {table(rest, false)}
        </Disclosure>
      )}
    </>
  );
}
