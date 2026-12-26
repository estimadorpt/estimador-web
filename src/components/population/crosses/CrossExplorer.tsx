'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Action } from '@/components/brand/Action';
import { ChoiceGroup } from '@/components/brand/Choice';
import { ShareLink } from '@/components/brand/ShareLink';
import { ChannelHead } from '@/components/instrument';
import { MapGround } from '@/components/municipality/MapGround';
import { Ends } from '@/components/population/homes/Ends';
import { ParishSearch } from '@/components/population/ParishSearch';
import { Square } from '@/components/viz/Square';
import { BRAND } from '@/lib/brand';
import { MEASURE_NAMES, PAGE, READY, finding, inCountry, quote, type Named } from '@/lib/crosses/copy';
import { sumOf, type Counts } from '@/lib/crosses/count';
import { csvOf } from '@/lib/crosses/csv';
import { crossKey, loadTable, type Loaded } from '@/lib/crosses/load';
import { FEWEST, MEASURES, readViewHash, viewHash, type Cell, type Cross, type Measure, type View } from '@/lib/crosses/questions';
import { baseOf, standsOut, tableOf } from '@/lib/crosses/table';
import { bandLabels } from '@/lib/homes/copy';
import { bandCuts, bandOf, type PlaceAnswer } from '@/lib/homes/question';
import { MUNICIPALITY_AT, MUNICIPALITY_MAP } from '@/lib/municipalities/map';
import type { Locale } from '@/lib/population/labels';
import { CrossBuilder } from './CrossBuilder';
import { CrossTable } from './CrossTable';

const OPENING: View = { rows: READY[0].rows, columns: READY[0].columns, only: [], measure: 'rows', cell: READY[0].cell, place: null };
const shade = (band: number, bands: number) => (bands < 2 ? 0.5 : 0.1 + (0.9 * band) / (bands - 1));
const keyOf = (view: View) => `${crossKey(view)}~${view.place ?? ''}`;

/** The table on show: the one the page came with, or one that was fetched. It stays until the next is counted. */
interface Shown { key: string; cross: Cross; place: string | null; here: ArrayLike<number>; named: Named | null; loaded: Loaded | null }

/** The people of a figure and everyone it is a share of, in any place. */
function figureIn(counts: Counts, cross: Cross, measure: Measure, cell: Cell) {
  const none: readonly number[] = [];
  return { homes: sumOf(counts, cross, cell), of: baseOf(measure, sumOf(counts, cross, { row: cell.row, column: none }), sumOf(counts, cross, { row: none, column: cell.column }), sumOf(counts, cross, { row: none, column: none })) };
}

/**
 * The crosstab: the reader puts any questions in the rows, in the columns and as filters, and a figure they
 * tap becomes a sentence and a map. Pairs and the examples are ready tables; anything else is counted here,
 * person by person, from one file for each question.
 */
export function CrossExplorer({ opening, locale }: { opening: readonly number[]; locale: Locale }) {
  const [view, setView] = useState<View>(OPENING);
  const [shown, setShown] = useState<Shown>({ key: keyOf(OPENING), cross: OPENING, place: null, here: opening, named: null, loaded: null });
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const asked = useRef('');

  const fetchView = useCallback((next: View) => {
    const key = keyOf(next);
    asked.current = key;
    setFailed(false);
    // An answer to an earlier choice never replaces a later one.
    loadTable(next, next.place).then(
      loaded => { if (asked.current === key) setShown({ key, cross: next, place: next.place, here: loaded.here, named: loaded.named, loaded }); },
      () => { if (asked.current === key) setFailed(true); },
    );
  }, []);
  const choose = (change: Partial<View>) => {
    const next = { ...view, ...change };
    setView(next);
    window.history.replaceState(null, '', viewHash(next));
    if (keyOf(next) !== asked.current) fetchView(next);
  };
  // A shared address opens on its own table, after the first paint: the export has one page for all.
  useEffect(() => {
    const open = () => {
      const found = readViewHash(window.location.hash) ?? OPENING;
      setView(found);
      fetchView(found);
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [fetchView]);

  const { cross, named, loaded } = shown;
  const busy = shown.key !== keyOf(view);
  const { measure } = view;
  const table = useMemo(() => tableOf(shown.here, shown.cross), [shown]);
  // The reader's figure when the table has it, else the one that says the most.
  const cell = useMemo(() => {
    const asks = busy ? null : view.cell;
    const has = asks && table.rows.some(r => r.row.join() === asks.row.join()) && table.columns.some(c => c.column.join() === asks.column.join());
    return has ? asks : standsOut(table);
  }, [table, view.cell, busy]);
  const here = cell && figureIn(Uint32Array.from(shown.here), cross, measure, cell);
  const says = here && cell && here.of >= FEWEST
    ? finding(cross, measure, cell, here, named, locale) + (named && loaded && measure !== 'people' ? ` ${inCountry(figureIn(loaded.tables[0], cross, measure, cell), locale)}` : '')
    : null;
  const places = useMemo(() => (loaded && cell ? loaded.index.places.map(([code, name], i) => (
    { code, name, ...figureIn(loaded.tables[i + 1], cross, measure, cell) })) : []), [loaded, cell, cross, measure]);

  const change = (next: Cross) => {
    // A figure keeps its place while its questions do: a new question in the rows leaves it as a subtotal.
    const kept = view.cell && next.columns.join() === view.columns.join()
      && view.cell.row.every((_, i) => next.rows[i] === view.rows[i]) ? view.cell : null;
    choose({ ...next, cell: kept });
  };
  const copy = async () => {
    if (!says) return;
    try {
      await navigator.clipboard.writeText(`${quote(says, locale)} ${window.location.href}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch { /* The sentence is on the page to select. */ }
  };
  const save = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csvOf(table, cross, measure, named, locale, window.location.href)], { type: 'text/csv;charset=utf-8' }));
    link.download = `estimador-${[...cross.rows, ...cross.columns].join('-')}${shown.place ? `-${shown.place}` : ''}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <section aria-label={PAGE.title[locale]} className="min-w-0 border-t border-ink lg:col-span-2">
        <CrossBuilder cross={view} onChange={change} locale={locale} />
        <div className="flex flex-wrap items-end gap-3 border-t border-rule pt-3">
          <ParishSearch
            className="w-full sm:w-72"
            locale={locale}
            label={PAGE.search[locale]}
            onChoose={parish => choose({ place: parish.code })}
            onChooseMunicipality={code => choose({ place: code })}
          />
          {view.place && <Action variant="secondary" onClick={() => choose({ place: null })}>{PAGE.back[locale]}</Action>}
          <Action variant="secondary" onClick={() => {
            const whole = view.cell && view.cell.row.length === view.rows.length ? { row: view.cell.column, column: view.cell.row } : null;
            choose({ rows: view.columns, columns: view.rows, cell: whole });
          }} disabled={!canSwap(view)}>{PAGE.swap[locale]}</Action>
          <ChoiceGroup<Measure> label={PAGE.measure[locale]} value={measure} onChange={m => choose({ measure: m })}
            options={MEASURES.map(m => ({ value: m, label: MEASURE_NAMES[m][locale] }))} />
        </div>
        <div aria-busy={busy && !failed} className="mt-6 min-h-[22rem]">
          <h2 className="text-lg font-bold text-ink">{named ? (named.of ? `${named.name}, ${named.of}` : named.name) : PAGE.country[locale]}</h2>
          <p role="status" className={busy && !failed ? 'mt-1 text-sm text-ink' : 'sr-only'}>{busy && !failed ? PAGE.counting[locale] : ''}</p>
          {failed ? (
            <>
              <p className="mt-1 text-base text-ink">{PAGE.failed[locale]}</p>
              <Action variant="secondary" className="mt-2" onClick={() => fetchView(view)}>{PAGE.retry[locale]}</Action>
            </>
          ) : (
            <div className={busy ? 'opacity-40' : ''} inert={busy}>
              {loaded?.tooSmall && <p className="mt-1 text-sm text-ink">{PAGE.tooSmall[locale]}</p>}
              <CrossTable key={shown.key} table={table} cross={cross} measure={measure} cell={cell} country={!named} onChoose={next => choose({ cell: next })} locale={locale} />
              <Action variant="secondary" className="mt-3" onClick={save}>{PAGE.file[locale]}</Action>
            </div>
          )}
        </div>
      </section>

      <div className="min-w-0">
        <p aria-live="polite" className={`min-h-[5rem] text-lg ${says ? 'text-ink' : 'text-graphite'}`}>{says ?? PAGE.pick[locale]}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Action variant="secondary" onClick={() => void copy()} disabled={!says}>{PAGE.copy[locale]}</Action>
          <ShareLink title={PAGE.title[locale]} hash={viewHash(view)} locale={locale} />
          <span role="status" className="text-sm text-graphite">{copied ? PAGE.copied[locale] : ''}</span>
        </div>
        <section aria-labelledby="comecar" className="mt-10">
          <ChannelHead id="comecar" title={PAGE.ready[locale]} />
          <ul className="mt-2">
            {READY.map(r => {
              const next: Partial<View> = { rows: r.rows, columns: r.columns, only: [], cell: r.cell, measure: 'rows' };
              const on = crossKey({ ...view, ...next }) === crossKey(view);
              return (
                <li key={r.words.en} className="border-b border-grid">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => choose(next)}
                    className={`flex min-h-11 w-full cursor-pointer items-center py-2 text-left text-base leading-5 text-ink underline decoration-scale underline-offset-4 hover:decoration-ink ${on ? 'font-semibold' : ''}`}
                  >
                    {r.words[locale]}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <div className="mt-10"><Ends places={places} note={PAGE.listed[locale]} onChoose={code => choose({ place: code })} locale={locale} /></div>
      </div>

      <section aria-labelledby="mapa" className="min-w-0">
        <ChannelHead id="mapa" title={PAGE.map[locale]} />
        <CellMap places={places} place={shown.place} measure={measure} onChoose={code => choose({ place: code })} locale={locale} />
      </section>
    </div>
  );
}

/** Whether the table still fits with its rows as columns. */
const canSwap = (view: View) => readViewHash(viewHash({ ...view, rows: view.columns, columns: view.rows, cell: null })) !== null;

/** The chosen figure in each municipality, as dark as it is high. */
function CellMap({ places, place, measure, onChoose, locale }: { places: readonly PlaceAnswer[]; place: string | null; measure: Measure; onChoose: (code: string) => void; locale: Locale }) {
  const cuts = useMemo(() => bandCuts(places), [places]);
  const labels = bandLabels(cuts, locale);
  return (
    <>
      <p className="mt-2 flex min-h-10 flex-wrap content-start items-center gap-x-4 gap-y-1 text-xs text-graphite">
        {measure === 'people' && <span>{MEASURE_NAMES.all[locale]}</span>}
        {labels.map((label, i) => (
          <span key={label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <svg width="10" height="10" aria-hidden="true"><rect x="0.5" y="0.5" width="9" height="9" fill={BRAND.ink} fillOpacity={shade(i, labels.length)} stroke={BRAND.muted} strokeWidth="1" /></svg>{label}
          </span>
        ))}
        {places.some(p => p.of < FEWEST) && <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><svg width="10" height="10" aria-hidden="true"><rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke={BRAND.line} strokeWidth="1" /></svg>{PAGE.few[locale]}</span>}
      </p>
      <MapGround locale={locale} chosen={place?.slice(0, 4) ?? null} onChoose={onChoose} className="mt-3 max-h-[78vh] max-w-[26rem]">
        {places.map(p => {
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
    </>
  );
}
