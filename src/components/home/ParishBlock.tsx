'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NoMargin } from '@/components/instrument';
import { ParishLink } from '@/components/population/ParishLink';
import { ParishSearch } from '@/components/population/ParishSearch';
import { shortParishName } from '@/components/population/parish/head-text';
import { municipalityPhrase } from '@/components/population/parish/place-words';
import { PARISH_PREFERENCE_KEY, parishFacts, type ParishFact } from '@/lib/home-parish';
import { fetchParish, fetchPlaces } from '@/lib/population/client';
import { HONESTY, type Locale } from '@/lib/population/labels';
import { indexPlaces, type Parish } from '@/lib/population/places';
import type { ParishRecord } from '@/types/population';
import { ParishMap } from './ParishMap';
import { HOME_BLOCK, HOME_LABEL } from './block';
import { useNear } from './useNear';

export interface ParishStory {
  code: string;
  name: string;
  municipality: string;
  /** The population's name for the district or autonomous region ("Lisboa", "Açores"). */
  region: string;
  /** Null while its file loads; empty when it could not be read. */
  facts: ParishFact[] | null;
}

function storyOf(record: ParishRecord, locale: Locale): ParishStory | null {
  if (!record.place) return null;
  return { code: record.code, name: record.place.name, municipality: record.place.municipality_name, region: record.place.region_name, facts: parishFacts(record, locale) };
}

/**
 * One parish in four published answers: the reader's, found by name or on the map and kept
 * on their device, or the one the page was exported with. Under them, what the election
 * estimate gives in its district, while there is an estimate.
 */
export function ParishBlock({ locale, initial, districts, parishCount }: { locale: Locale; initial: ParishStory; districts: Readonly<Record<string, string>>; parishCount: string }) {
  const pt = locale === 'pt';
  const [story, setStory] = useState(initial);
  const [places, setPlaces] = useState<Parish[] | null>(null);
  const [spoken, setSpoken] = useState('');
  const block = useRef<HTMLElement>(null);
  /** The last parish asked for: a slower, earlier answer must not replace it. */
  const asked = useRef(initial.code);
  const near = useNear(block);

  useEffect(() => {
    if (near) fetchPlaces().then(data => setPlaces(indexPlaces(data).parishes)).catch(() => {});
  }, [near]);

  const load = useCallback((code: string, known?: ParishStory) => {
    asked.current = code;
    if (known) setStory(known);
    fetchParish(code)
      .then(record => {
        const next = storyOf(record, locale);
        if (!next) throw new Error(`no place in the file of ${code}`);
        if (asked.current === code) setStory(next);
      })
      .catch(() => { if (known && asked.current === code) setStory({ ...known, facts: [] }); });
  }, [locale]);

  // The parish a returning reader chose. Its file names it, so nothing waits for the place list.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PARISH_PREFERENCE_KEY);
      if (stored && /^[0-9A-Z]{6}$/.test(stored) && stored !== initial.code) load(stored);
    } catch { /* No storage: the page keeps the parish it was exported with. */ }
  }, [initial.code, load]);

  const choose = useCallback((parish: Parish) => {
    load(parish.code, { code: parish.code, name: parish.name, municipality: parish.municipalityName, region: parish.regionName, facts: null });
    setSpoken(`${parish.name}, ${municipalityPhrase(parish.municipalityName, locale)}`);
    try { window.localStorage.setItem(PARISH_PREFERENCE_KEY, parish.code); } catch { /* It still shows, for this visit. */ }
  }, [load, locale]);

  const name = useMemo(() => shortParishName(story.name), [story.name]);
  const phrase = municipalityPhrase(story.municipality, locale);

  return (
    <section ref={block} aria-labelledby="home-parish" className={HOME_BLOCK}>
      <div>
        <p className={HOME_LABEL}>{pt ? 'População' : 'Population'}</p>
        <h2 id="home-parish" className="text-balance text-[23px] leading-[1.12] min-[900px]:text-[25px]">{name}</h2>
        <p className="mt-1 text-[14px] leading-[18px] text-graphite">{pt ? `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}, Censos 2021` : `${phrase}, 2021 Census`}</p>
      </div>
      <ParishSearch locale={locale} label={pt ? 'Procura a tua freguesia' : 'Find your parish'} onChoose={choose} className="mt-3" inputClassName="!border-ink" />
      <div className="mt-3 grid grid-cols-[132px_minmax(0,1fr)] gap-3.5 min-[1200px]:grid-cols-[150px_minmax(0,1fr)]">
        <div className="relative min-h-[232px]">
          <ParishMap
            parishes={places}
            chosen={story.code}
            onChoose={choose}
            label={pt ? `Mapa das ${parishCount} freguesias dos Censos 2021, com ${name} marcada` : `Map of the ${parishCount} parishes in the 2021 Census, with ${name} marked`}
          />
        </div>
        {story.facts?.length === 0 ? (
          <div>
            <p className="text-[15px] leading-[21px] text-graphite">{pt ? 'Não foi possível carregar esta freguesia.' : 'Could not load this parish.'}</p>
            <button type="button" onClick={() => load(story.code, { ...story, facts: null })} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">
              {pt ? 'Tenta outra vez' : 'Try again'}
            </button>
          </div>
        ) : (
          <dl aria-busy={story.facts === null || undefined} className="grid content-between">
            {(story.facts ?? initial.facts ?? []).map(fact => (
              <div key={fact.text} className="flex items-center gap-2.5 border-b border-grid py-1.5">
                <dt className="order-2 text-[15px] leading-[1.25] text-ink">{fact.text}</dt>
                <dd className="fig min-w-[3.2em] text-[22px] leading-[1.1] text-ink">{story.facts ? fact.value : '…'}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div>
        <p className="mt-2.5 leading-[17px]">
          <NoMargin locale={locale} className="[&>svg]:shrink-0">{pt ? 'Estimativa única, sem margem.' : 'Single estimate, no margin.'} {HONESTY.synthetic[locale]}</NoMargin>
        </p>
        {districts[story.region] && <p className="mt-2.5 text-[15px] leading-[21px] text-ink">{districts[story.region]}</p>}
      </div>
      <p className="mt-1">
        <ParishLink code={story.code} locale={locale} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">
          {pt ? `Tudo sobre ${name}` : `More on ${name}`}
        </ParishLink>
      </p>
      <p role="status" className="sr-only">{spoken}</p>
    </section>
  );
}
