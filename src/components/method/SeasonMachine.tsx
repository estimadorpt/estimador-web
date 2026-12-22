'use client';

import { unpackSeason } from '@/lib/method-liga';
import { CountingMachine, type CountOutcome } from './CountingMachine';

/** Whole simulated seasons, one table at a time, and the count of who wins them. */
export function SeasonMachine({ seasons, teams, outcomes, winners, sims, locale }: {
  /** Each season packed by `packSeason`. */
  seasons: readonly string[];
  /** Phone-width names, in the packed index's order. */
  teams: readonly string[];
  outcomes: readonly CountOutcome[];
  winners: readonly number[];
  /** "50 000": the simulations behind the published shares. */
  sims: string;
  locale: string;
}) {
  const pt = locale !== 'en';
  return (
    <CountingMachine
      winners={winners}
      outcomes={outcomes}
      locale={locale}
      copy={pt ? {
        one: 'Mais uma época', more: n => `Mais ${n}`, all: n => `Todas as ${n}`, again: 'Recomeçar',
        counted: n => (n === 1 ? '1 época jogada até ao fim' : `${n} épocas jogadas até ao fim`),
        publishedHead: `nas ${sims}`, squares: 'Um quadrado por época, na cor do campeão. As contagens estão na tabela a seguir.',
      } : {
        one: 'Another season', more: n => `${n} more`, all: n => `All ${n}`, again: 'Start again',
        counted: n => (n === 1 ? '1 season played to the end' : `${n} seasons played to the end`),
        publishedHead: `in all ${sims}`, squares: 'One square per season, in the champion’s colour. The counts are in the table below.',
      }}
    >
      {index => {
        const table = unpackSeason(seasons[index]);
        const half = Math.ceil(table.length / 2);
        return (
          <div>
            <p className="border-b border-ink pb-1.5 text-[14px] font-semibold leading-5 text-ink tnum">
              {pt ? `Classificação final da época simulada ${index + 1}` : `Final table of simulated season ${index + 1}`}
            </p>
            <div className="grid grid-cols-2 gap-x-6">
              {[table.slice(0, half), table.slice(half)].map((rows, column) => (
                <ol key={column} start={column * half + 1} className="text-[14px]">
                  {rows.map((row, i) => {
                    const place = column * half + i + 1;
                    const down = place > table.length - 2;
                    return (
                      <li key={place} className={`flex min-h-8 items-center gap-2 border-b border-grid ${place === 1 ? 'font-bold' : ''} ${down ? 'text-graphite' : 'text-ink'}`}>
                        <span className="w-5 shrink-0 text-right tnum text-graphite">{place}</span>
                        <span className="min-w-0 flex-1 truncate">{teams[row.team]}</span>
                        <span className="tnum">{row.points}</span>
                      </li>
                    );
                  })}
                </ol>
              ))}
            </div>
            <p className="mt-2 text-[12.5px] leading-[18px] text-graphite">
              {pt ? 'Pontos no fim da época. Os dois últimos descem.' : 'Points at the end of the season. The bottom two go down.'}
            </p>
          </div>
        );
      }}
    </CountingMachine>
  );
}
