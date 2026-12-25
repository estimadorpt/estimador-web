'use client';

import { useEffect, useRef, useState } from 'react';
import { TextLink } from '@/components/brand/TextLink';
import { useNear } from '@/components/home/useNear';
import { formatElectionNumber } from '@/lib/election-display';
import { fetchMunicipality, fetchMunicipalityIndex } from '@/lib/municipalities/client';
import { wonWords } from '@/lib/municipalities/copy';
import { cameFirst, shareIn, shareInParish } from '@/lib/municipalities/lists';
import { municipalityHref } from '@/lib/municipalities/routes';
import type { MunicipalityFile, MunicipalityIndex } from '@/lib/municipalities/types';
import { partyName } from '@/lib/nowcast-copy';
import { formatCount } from '@/lib/population/format';
import { listColour, ListSquare } from './marks';

/** A party is named from this share of the parish's votes up, in tenths of a point. */
const SHOWN_FROM = 20;

type State = { kind: 'waiting' } | { kind: 'none' } | { kind: 'ready'; index: MunicipalityIndex; file: MunicipalityFile; slug: string };

/**
 * How a parish voted at the last parliamentary election, beside its municipality and the country: the
 * official count, on a page whose other figures are the synthetic population's, so it says so. Its two
 * small files are fetched only when the reader comes near.
 */
export function ParishVote({ code, id, locale }: { code: string; id: string; locale: string }) {
  const pt = locale !== 'en';
  const language = pt ? 'pt' : 'en';
  const block = useRef<HTMLElement>(null);
  const near = useNear(block, '600px');
  const [state, setState] = useState<State>({ kind: 'waiting' });

  useEffect(() => {
    if (!near) return;
    let live = true;
    void (async () => {
      try {
        const index = await fetchMunicipalityIndex();
        const place = index.places.find(p => p[0] === code.slice(0, 4));
        if (!place) throw new Error(`no municipality for ${code}`);
        const file = await fetchMunicipality(place[2]);
        if (live) setState(file.parishes.some(p => p[0] === code) ? { kind: 'ready', index, file, slug: place[2] } : { kind: 'none' });
      } catch {
        if (live) setState({ kind: 'none' });
      }
    })();
    return () => { live = false; };
  }, [near, code]);

  const heading = 'section-head text-xl text-ink';
  if (state.kind !== 'ready') {
    return (
      <section ref={block} id={id} data-rail aria-labelledby={`${id}-title`} className={state.kind === 'waiting' ? 'min-h-[26rem]' : ''}>
        <h2 id={`${id}-title`} className={heading}>{pt ? 'Voto nas últimas legislativas' : 'Vote at the last parliamentary election'}</h2>
        {state.kind === 'none' && <p className="mt-3 text-graphite">{pt ? 'Não foi possível carregar o resultado desta freguesia.' : 'Could not load the result for this parish.'}</p>}
      </section>
    );
  }
  const { index, file, slug } = state;
  const year = Object.keys(index.elections).sort().at(-1)!;
  const parish = file.parishes.find(p => p[0] === code)!;
  const [, , votes, share, first] = parish;
  const { lists } = index;
  const alone = file.parishes.length === 1;
  const rows = [...lists.slice(0, 8), ...(file.other ? [file.other.name] : [])]
    .map(party => ({
      party,
      here: shareInParish(file, lists, party, parish) ?? 0,
      place: shareIn(file, lists, party, year) ?? 0,
      country: party === file.other?.name ? file.other.country : index.country[year][lists.indexOf(party)],
    }))
    .filter(r => r.here >= SHOWN_FROM || cameFirst(first).includes(r.party))
    .sort((a, b) => b.here - a.here);
  // The count's "others" less the list that has a row of its own (JPP in Madeira).
  const others = share[lists.indexOf('OTH')] - (file.other?.parishes[code] ?? 0);
  const top = Math.max(50, ...rows.map(r => r.here / 10));
  const percent = (tenths: number) => `${formatElectionNumber(tenths / 10, locale, 1)}%`;
  const none = share[lists.indexOf('BN')];
  return (
    <section ref={block} id={id} data-rail aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={heading}>
        {wonWords({ year, first, share: rows[0].here }, language, pt ? ' dos votos' : ' of the vote')}
      </h2>
      <p className="mt-2 max-w-3xl text-base leading-6 text-graphite">
        {pt
          ? `Nas legislativas de ${year} votaram ${formatCount(votes, 'pt')} pessoas. São resultados oficiais, independentes da população sintética.`
          : `In the ${year} parliamentary election, ${formatCount(votes, 'en')} people voted. These are official results, separate from the synthetic population.`}
      </p>
      <table className="mt-4 w-full max-w-3xl table-fixed border-collapse text-sm">
        <caption className="sr-only">{pt ? `Percentagem de votos em ${year} na freguesia, no concelho e no país.` : `Vote share in ${year} in the parish, municipality and country.`}</caption>
        <colgroup><col className="w-[5rem]" /><col /><col className="w-[4.2rem]" />{!alone && <col className="w-[4.8rem]" />}<col className="w-[3.8rem]" /></colgroup>
        <thead>
          <tr className="border-b border-ink align-bottom text-xs text-graphite">
            <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Partido' : 'Party'}</th>
            <td aria-hidden="true" />
            <th scope="col" className="pb-1 text-right font-normal">{pt ? 'Freguesia' : 'Parish'}</th>
            {!alone && <th scope="col" className="pb-1 text-right font-normal">{pt ? 'Concelho' : 'Municipality'}</th>}
            <th scope="col" className="pb-1 text-right font-normal">{pt ? 'País' : 'Country'}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.party} className="border-b border-grid">
              <th scope="row" className="py-2 text-left font-semibold text-ink"><span className="inline-flex items-center gap-1.5"><ListSquare party={r.party} />{partyName(r.party)}</span></th>
              <td aria-hidden="true" className="pl-2"><span className="block h-2.5" style={{ width: `${(r.here / 10 / top) * 100}%`, background: listColour(r.party) }} /></td>
              <td className="text-right font-bold tabular-nums text-ink">{percent(r.here)}</td>
              {!alone && <td className="text-right tabular-nums text-graphite">{percent(r.place)}</td>}
              <td className="text-right tabular-nums text-graphite">{percent(r.country)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs leading-[19px] text-graphite">
        {pt
          ? `SGMAI, legislativas de ${year}. As percentagens incluem todos os votos, com ${percent(others)} para outros partidos e ${percent(none)} em branco e nulos.`
          : `SGMAI, ${year} parliamentary election. Vote shares include every vote cast, with ${percent(others)} for other parties and ${percent(none)} blank and spoilt.`}
      </p>
      <TextLink external href={municipalityHref(slug, language)}>
        {pt ? `Ver a estimativa de hoje para o concelho (${file.name})` : `See today’s estimate for the municipality of ${file.name}`}
      </TextLink>
    </section>
  );
}
