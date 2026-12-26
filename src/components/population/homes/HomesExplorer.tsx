'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Action } from '@/components/brand/Action';
import { InlineSelect } from '@/components/brand/InlineSelect';
import { ShareLink } from '@/components/brand/ShareLink';
import { ChannelHead } from '@/components/instrument';
import { MapGround } from '@/components/municipality/MapGround';
import { ParishSearch } from '@/components/population/ParishSearch';
import { ChartTable } from '@/components/viz/ChartTable';
import { Square } from '@/components/viz/Square';
import { BRAND } from '@/lib/brand';
import {
  FRAME, NO_CONDITION, PAGE, PART_LABELS, READY_WORDS, about, bandLabels, choicesOf, finding, homesCount, percent, quote, wordsOf,
} from '@/lib/homes/copy';
import {
  FEWEST, HOMES_DATA, READY, bandCuts, bandOf, ends, homesProblem, questionHash, readQuestion, readQuestionHash, sameQuestion,
  type Choice, type HomesFile, type Part, type PlaceAnswer, type Question, type Ready, type Reading,
} from '@/lib/homes/question';
import { MUNICIPALITY_AT, MUNICIPALITY_MAP } from '@/lib/municipalities/map';
import type { Locale } from '@/lib/population/labels';

/** The first question's answer as the page carries it: code, name, homes, out of. */
export type PackedPlace = readonly [string, string, number, number];

const OPENING = READY.school;
/** How dark a band is: the first is nearly the paper, the last is ink. */
const shade = (band: number, bands: number) => (bands < 2 ? 0.5 : 0.1 + (0.9 * band) / (bands - 1));

/**
 * A question about the homes of the synthetic population, written as a sentence the reader edits: how
 * many there are, where the share is high or low, and the sentence to quote. The page opens with one
 * question answered; the file that answers the others (268 KB on the wire) is fetched after the first paint.
 */
export function HomesExplorer({ opening, locale }: { opening: readonly PackedPlace[]; locale: Locale }) {
  const [question, setQuestion] = useState<Question>(OPENING);
  const [place, setPlace] = useState<string | null>(null);
  const [file, setFile] = useState<HomesFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    fetch(HOMES_DATA)
      .then(response => { if (!response.ok) throw new Error(`${response.status} ${HOMES_DATA}`); return response.json(); })
      .then((value: HomesFile) => { const problem = homesProblem(value); if (problem) throw new Error(problem); setFile(value); })
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);
  // A shared address opens on its own question, after the first paint: the export has one page for all.
  useEffect(() => {
    const open = () => {
      const found = readQuestionHash(window.location.hash);
      if (found) { setQuestion(found.question); setPlace(found.place); }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  const choose = (next: Question, where = place) => {
    setQuestion(next);
    setPlace(where);
    window.history.replaceState(null, '', questionHash(next, where));
  };
  const reading = useMemo<Reading | null>(() => {
    if (file) return readQuestion(file, question);
    if (!sameQuestion(question, OPENING)) return null;
    const places = opening.map(([code, name, homes, of]) => ({ code, name, homes, of }));
    const sum = (key: 'homes' | 'of') => places.reduce((total, p) => total + p[key], 0);
    return { homes: sum('homes'), of: sum('of'), places };
  }, [file, question, opening]);
  const chosen = reading?.places.find(p => p.code === place) ?? null;

  const select = <P extends Part>(part: P) => (
    <InlineSelect<Choice<P>>
      label={PART_LABELS[part][locale]}
      value={question[part] as Choice<P>}
      options={choicesOf(part)}
      words={c => wordsOf(part, c, locale)}
      listed={part === 'who' || part === 'tenure' ? undefined : c => (c === 'any' ? NO_CONDITION[locale] : wordsOf(part, c, locale))}
      onChange={c => choose({ ...question, [part]: c })}
      className={question[part] === 'any' && part !== 'who' && part !== 'tenure' ? 'font-normal! text-graphite' : ''}
    />
  );
  const copy = async () => {
    if (!reading) return;
    try {
      await navigator.clipboard.writeText(`${quote(question, chosen ?? reading, chosen?.name ?? null, locale)} ${window.location.href}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch { /* The sentence is on the page to select. */ }
  };

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0">
        <section aria-label={PAGE.title[locale]} className="border-t border-ink pt-2">
          <div className="flex flex-wrap items-center gap-x-2 text-lg text-ink sm:text-xl">
            <span>{FRAME.start[locale]}</span>{select('who')}{select('tenure')}
            <span>{FRAME.ask[locale]}</span>{select('work')}{select('ages')}{select('access')}
          </div>
          <div aria-live="polite" aria-busy={!reading && !failed} className="mt-5 min-h-[8.5rem] sm:min-h-[6.5rem]">
            {reading ? (
              <>
                <p className="fig text-2xl text-ink">{homesCount(reading.homes, locale)}</p>
                <p className="mt-1 max-w-2xl text-base text-ink">{finding(question, reading, null, locale)}</p>
              </>
            ) : failed ? (
              <>
                <p className="text-base text-ink">{PAGE.failed[locale]}</p>
                <Action variant="secondary" className="mt-2" onClick={load}>{PAGE.retry[locale]}</Action>
              </>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Action variant="secondary" onClick={() => void copy()} disabled={!reading}>{PAGE.copy[locale]}</Action>
            <ShareLink title={PAGE.title[locale]} hash={questionHash(question, place)} locale={locale} />
            <span role="status" className="text-sm text-graphite">{copied ? PAGE.copied[locale] : ''}</span>
          </div>
        </section>

        <section aria-labelledby="prontas" className="mt-10">
          <ChannelHead id="prontas" title={PAGE.ready[locale]} />
          <ul className="mt-2 sm:grid sm:grid-cols-2 sm:gap-x-8">
            {(Object.keys(READY) as Ready[]).map(key => {
              const on = sameQuestion(question, READY[key]);
              return (
                <li key={key} className="border-b border-grid">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => choose(READY[key])}
                    className={`flex min-h-11 w-full cursor-pointer items-center py-2 text-left text-base leading-5 text-ink underline decoration-scale underline-offset-4 hover:decoration-ink ${on ? 'font-semibold' : ''}`}
                  >
                    {READY_WORDS[key][locale]}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

      </div>

      <section aria-labelledby="mapa" className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <ChannelHead id="mapa" title={PAGE.map[locale]} />
        <Places reading={reading} says={chosen && finding(question, chosen, chosen.name, locale)} chosen={place} onChoose={code => choose(question, code)} locale={locale} />
      </section>

      {reading && <Ends places={reading.places} locale={locale} onChoose={code => choose(question, code)} />}
      {reading && (
        <ChartTable
          className="min-w-0 max-w-3xl lg:col-span-2"
          caption={finding(question, reading, null, locale)}
          summaryLabel={PAGE.table[locale]}
          columns={[...PAGE.columns[locale]]}
          align={['left', 'right', 'right', 'right']}
          rows={[...reading.places].sort((a, b) => a.name.localeCompare(b.name, 'pt')).map(p => [p.name, about(p.homes, locale), about(p.of, locale), p.of < FEWEST ? '' : percent(p, locale)])}
        />
      )}
    </div>
  );
}

/** The map: each municipality as dark as its share, with the search that does the same as a tap. */
function Places({ reading, says, chosen, onChoose, locale }: { reading: Reading | null; /** The finding in the chosen place. */ says: string | null; chosen: string | null; onChoose: (code: string) => void; locale: Locale }) {
  const cuts = useMemo(() => (reading ? bandCuts(reading.places) : []), [reading]);
  const labels = bandLabels(cuts, locale);
  const few = reading?.places.some(p => p.of < FEWEST);
  return (
    <>
      <p className="mt-2 flex min-h-10 flex-wrap content-start items-center gap-x-4 gap-y-1 text-xs text-graphite">
        {labels.map((label, i) => (
          <span key={label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <svg width="10" height="10" aria-hidden="true"><rect x="0.5" y="0.5" width="9" height="9" fill={BRAND.ink} fillOpacity={shade(i, labels.length)} stroke={BRAND.muted} strokeWidth="1" /></svg>{label}
          </span>
        ))}
        {few && <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><svg width="10" height="10" aria-hidden="true"><rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke={BRAND.line} strokeWidth="1" /></svg>{PAGE.few[locale]}</span>}
      </p>
      <MapGround locale={locale} chosen={chosen} onChoose={onChoose} className="mt-3 max-h-[78vh] max-w-[26rem]">
        {(reading?.places ?? []).map(p => {
          const at = MUNICIPALITY_AT[p.code];
          if (!at) return null;
          const known = p.of >= FEWEST;
          return (
            <Square
              key={p.code} cx={at[0]} cy={at[1]} side={MUNICIPALITY_MAP.size - 0.6} strokeWidth={0.6}
              fill={known ? BRAND.ink : BRAND.paper} fillOpacity={known ? shade(bandOf(p, cuts), labels.length) : 1} stroke={known ? BRAND.muted : BRAND.line}
            />
          );
        })}
      </MapGround>
      <p aria-live="polite" className={`mt-3 min-h-[4.5rem] text-base ${says ? 'text-ink' : 'text-graphite'}`}>{says ?? PAGE.pick[locale]}</p>
      <ParishSearch
        className="mt-1"
        locale={locale}
        label={PAGE.search[locale]}
        placeholder={locale === 'pt' ? 'Concelho ou freguesia' : 'Municipality or parish'}
        onChoose={parish => onChoose(parish.code.slice(0, 4))}
        onChooseMunicipality={onChoose}
      />
    </>
  );
}

/** Where the share is highest and lowest, five municipalities of each, without numbering them. */
function Ends({ places, onChoose, locale }: { places: readonly PlaceAnswer[]; onChoose: (code: string) => void; locale: Locale }) {
  const { most, least } = useMemo(() => ends(places), [places]);
  if (most.length === 0) return null;
  const list = (id: string, title: string, rows: readonly PlaceAnswer[]) => (
    <div className="min-w-0">
      <h3 id={id} className="border-b border-ink pb-1 text-base font-semibold text-ink">{title}</h3>
      <ul aria-labelledby={id}>
        {rows.map(p => (
          <li key={p.code} className="border-b border-grid">
            <button type="button" onClick={() => onChoose(p.code)} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left text-sm text-ink hover:bg-field">
              <span className="underline decoration-scale underline-offset-4">{p.name}</span><span className="tnum">{percent(p, locale)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className="min-w-0 lg:col-start-1">
      <div className="grid grid-cols-2 gap-x-8">
        {list('mais', PAGE.most[locale], most)}
        {list('menos', PAGE.least[locale], least)}
      </div>
      <p className="mt-2 text-xs text-graphite">{PAGE.listed[locale]}</p>
    </div>
  );
}
