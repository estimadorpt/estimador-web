'use client';

import { useState, type MouseEvent } from 'react';
import { ChoiceGroup } from '@/components/brand/Choice';
import { TextLink } from '@/components/brand/TextLink';
import { Square } from '@/components/viz/Square';
import { BRAND, FONT_STACK } from '@/lib/brand';
import { formatElectionProbability } from '@/lib/election-display';
import { wonWords } from '@/lib/municipalities/copy';
import type { HubRow } from '@/lib/municipalities/hub';
import { cameFirst } from '@/lib/municipalities/lists';
import { ISLAND_LABELS, MUNICIPALITY_AT, MUNICIPALITY_BORDERS, MUNICIPALITY_COAST, MUNICIPALITY_MAP, nearestMunicipality } from '@/lib/municipalities/map';
import { municipalityHref } from '@/lib/municipalities/routes';
import { art, partyName } from '@/lib/nowcast-copy';
import { listColour, ListSquare } from './marks';

/** How far (in the drawing's units) a tap may land from a square and still choose it. */
const REACH = 14;
/** A place with a leader but no clear favourite: the party's colour, pale. */
const PALE = 0.38;

type When = 'before' | 'now';

/**
 * Every municipality as a square in the colour of who won it last time, and of who is ahead in it now:
 * side by side, and one at a time on a phone. A tap takes the nearest square and says who it is; the
 * search and the table on the page do the same for a keyboard and a screen reader.
 */
export function MunicipalityMap({ rows, year, locale }: { rows: readonly HubRow[]; year: string; locale: string }) {
  const pt = locale !== 'en';
  const [when, setWhen] = useState<When>('now');
  const [chosen, setChosen] = useState<string | null>(null);
  const place = rows.find(r => r.code === chosen);
  const title: Record<When, string> = { before: year, now: pt ? 'Se fosse hoje' : 'If held today' };

  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const ctm = e.currentTarget.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const code = nearestMunicipality(p.x, p.y, REACH);
    if (code) setChosen(code);
  };
  const map = (view: When) => (
    <figure key={view} className={`min-w-0 ${view === when ? '' : 'max-sm:hidden'}`}>
      <figcaption className="mb-2 text-sm font-semibold text-ink max-sm:sr-only">{title[view]}</figcaption>
      <svg
        viewBox={`0 0 ${MUNICIPALITY_MAP.width} ${MUNICIPALITY_MAP.height}`}
        className="mx-auto block h-auto max-h-[78vh] w-full max-w-[26rem] cursor-pointer sm:max-h-none"
        aria-hidden="true"
        focusable="false"
        onClick={pick}
      >
        <path d={MUNICIPALITY_BORDERS} fill="none" stroke={BRAND.line} strokeWidth={0.6} strokeLinejoin="round" />
        <path d={MUNICIPALITY_COAST} fill="none" stroke={BRAND.muted} strokeWidth={0.8} strokeLinejoin="round" strokeLinecap="round" />
        {(['azores', 'madeira'] as const).map(island => (
          <text key={island} x={ISLAND_LABELS[island][0]} y={ISLAND_LABELS[island][1]} fontFamily={FONT_STACK} fontSize={12} fill={BRAND.muted}>
            {island === 'azores' ? (pt ? 'Açores' : 'Azores') : 'Madeira'}
          </text>
        ))}
        {rows.map(r => {
          const at = MUNICIPALITY_AT[r.code];
          const lead = view === 'before' ? cameFirst(r.before.party)[0] : r.now?.party;
          if (!at || !lead) return null;
          const pale = view === 'now' && !r.now?.favourite;
          return <Square key={r.code} cx={at[0]} cy={at[1]} side={MUNICIPALITY_MAP.size} fill={listColour(lead)} fillOpacity={pale ? PALE : undefined} />;
        })}
        {place && MUNICIPALITY_AT[place.code] && (
          <Square cx={MUNICIPALITY_AT[place.code][0]} cy={MUNICIPALITY_AT[place.code][1]} side={MUNICIPALITY_MAP.size + 3} fill="none" stroke={BRAND.ink} strokeWidth={2} />
        )}
      </svg>
    </figure>
  );
  const parties = [...new Set(rows.flatMap(r => [...cameFirst(r.before.party), ...(r.now ? [r.now.party] : [])]))];
  const likely = place?.now ? formatElectionProbability(place.now.p, locale) : '';
  return (
    <div>
      <ChoiceGroup<When>
        className="mb-3 sm:hidden"
        label={pt ? 'Mapa' : 'Map'}
        value={when}
        onChange={setWhen}
        options={[{ value: 'before', label: title.before }, { value: 'now', label: title.now }]}
      />
      <div className="grid gap-x-6 sm:grid-cols-2">{(['before', 'now'] as const).map(map)}</div>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-graphite">
        {parties.map(p => <span key={p} className="inline-flex items-center gap-1.5"><ListSquare party={p} />{partyName(p)}</span>)}
        <span>{pt ? 'Mais claro indica disputa em aberto' : 'Paler means an open race'}</span>
      </p>
      <div aria-live="polite" className="mt-3 min-h-[4.5rem] border-t border-rule pt-2 text-sm leading-5 text-ink">
        {place ? (
          <>
            <p>
              <span className="font-semibold">{place.name}.</span>{' '}
              {`${wonWords({ year, first: place.before.party, share: place.before.share * 10 }, pt ? 'pt' : 'en')}.`}
              {place.now && (pt
                ? ` Hoje ${art(place.now.party)} está à frente e tem ${likely} de hipóteses de ficar em primeiro.`
                : ` Today ${partyName(place.now.party)} leads. Its chance of coming first is ${likely}.`)}
            </p>
            <TextLink external href={municipalityHref(place.slug, pt ? 'pt' : 'en')}>{pt ? `Ver ${place.name}` : `See ${place.name}`}</TextLink>
          </>
        ) : (
          <p className="text-graphite">{pt ? 'Escolhe um concelho no mapa.' : 'Select a municipality on the map.'}</p>
        )}
      </div>
    </div>
  );
}
