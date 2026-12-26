'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Action } from '@/components/brand/Action';
import { InlineSelect } from '@/components/brand/InlineSelect';
import { ShareLink } from '@/components/brand/ShareLink';
import { ChannelHead } from '@/components/instrument';
import { MapGround } from '@/components/municipality/MapGround';
import { Ends } from '@/components/population/homes/Ends';
import { ParishSearch } from '@/components/population/ParishSearch';
import { Square } from '@/components/viz/Square';
import { BRAND } from '@/lib/brand';
import { AT_HOME_NOTE, PAGE, READY, WORDS, finding, inCountry, marginNote, quote, whoIsIn, type Named } from '@/lib/crosses/copy';
import {
  CROSSES_DATA, FEWEST, QUESTIONS, goTogether, indexProblem, isAboutHome, isPublished, margin, pairFile, pairTables, parishTable, readViewHash, share, unpack, viewHash,
  type CrossesIndex, type QuestionId, type Table, type View,
} from '@/lib/crosses/questions';
import { about, bandLabels, percent } from '@/lib/homes/copy';
import { bandCuts, bandOf, type PlaceAnswer } from '@/lib/homes/question';
import { MUNICIPALITY_AT, MUNICIPALITY_MAP } from '@/lib/municipalities/map';
import type { Locale } from '@/lib/population/labels';

const OPENING: View = { rows: READY[0].rows, columns: READY[0].columns, cell: READY[0].cell, place: null };
const shade = (band: number, bands: number) => (bands < 2 ? 0.5 : 0.1 + (0.9 * band) / (bands - 1));

const kept = new Map<string, Promise<unknown>>();
/** Each file once a visit; one that failed is asked for again. */
function once<T>(file: string, read: (response: Response) => Promise<T>): Promise<T> {
  let pending = kept.get(file) as Promise<T> | undefined;
  if (!pending) {
    pending = fetch(`${CROSSES_DATA}/${file}`, { signal: AbortSignal.timeout(20_000) }).then(response => {
      if (!response.ok) throw new Error(`${response.status} ${file}`);
      return read(response);
    });
    pending.catch(() => kept.delete(file));
    kept.set(file, pending);
  }
  return pending;
}
const counts = (file: string) => once(file, async response =>
  unpack(new Uint8Array(await new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())));
const readIndex = () => once('index.json', async response => {
  const index = await response.json() as CrossesIndex;
  const problem = indexProblem(index);
  if (problem) throw new Error(problem);
  return index;
});

interface Loaded { key: string; index: CrossesIndex; tables: Table[]; here: Table; named: Named | null; tooSmall: boolean }

async function load({ rows, columns, place }: View): Promise<Loaded> {
  // An address with a parish of no municipality shows the country, so the index is read before its file is asked for.
  const parishFile = async () => {
    const town = place?.length === 6 && (await readIndex()).places.some(([code]) => code === place.slice(0, 4));
    return town ? counts(`${place.slice(0, 4)}.bin`) : null;
  };
  const [index, packed, parishes] = await Promise.all([readIndex(), counts(pairFile(rows, columns)), parishFile()]);
  const tables = pairTables(packed, rows, columns);
  const at = place ? index.places.findIndex(([code]) => code === place.slice(0, 4)) : -1;
  const result = { key: keyOf({ rows, columns, place }), index, tables, here: tables[at + 1], named: null as Named | null, tooSmall: false };
  if (at < 0) return result;
  const [, town, list] = index.places[at];
  result.named = { name: town };
  if (parishes) {
    const n = list.findIndex(([code]) => code === place);
    if (n < 0) result.tooSmall = true;
    else { result.here = parishTable(parishes, n, rows, columns); result.named = { name: list[n][1], of: town }; }
  }
  return result;
}
const keyOf = ({ rows, columns, place }: Pick<View, 'rows' | 'columns' | 'place'>) => `${rows}.${columns}~${place ?? ''}`;

/**
 * Two questions crossed: the share of each group (a row) that gives each answer (a column), with how
 * far such a share can be from INE's; a figure the reader taps becomes a sentence and a map. The page
 * carries the first table; each other pair is one small file, and a municipality's parishes are another.
 */
export function CrossExplorer({ opening, locale }: { opening: Table; locale: Locale }) {
  const [view, setView] = useState<View>(OPENING);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const asked = useRef('');

  const fetchView = useCallback((next: View) => {
    const key = keyOf(next);
    asked.current = key;
    setFailed(false);
    // An answer to an earlier choice never replaces a later one.
    load(next).then(result => { if (asked.current === key) setLoaded(result); }, () => { if (asked.current === key) setFailed(true); });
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

  const now = loaded?.key === keyOf(view) ? loaded : null;
  const table = now?.here ?? (keyOf(view) === keyOf(OPENING) ? opening : null);
  const place = now?.named ?? null;
  const cell = view.cell;
  const says = table && cell && table[cell[0]].total >= FEWEST ? finding(view.rows, view.columns, cell, table[cell[0]], place, locale)
    + (place && now ? ` ${inCountry(cell[1], now.tables[0][cell[0]], locale)}` : '') : null;

  const places = useMemo(() => (now && cell ? now.index.places.map(([code, name], i) => {
    const row = now.tables[i + 1][cell[0]];
    return { code, name, homes: row.counts[cell[1]], of: row.total };
  }) : []), [now, cell]);

  const setQuestion = (part: 'rows' | 'columns', q: QuestionId) => {
    const other = part === 'rows' ? 'columns' : 'rows';
    // The same question twice, or two that say nothing together: the other one gives way.
    const rest = goTogether(q, view[other]) ? view[other] : view[part] !== q && goTogether(q, view[part]) ? view[part] : QUESTIONS.find(o => goTogether(q, o))!;
    choose({ [part]: q, [other]: rest, cell: null });
  };
  const select = (part: 'rows' | 'columns') => (
    <InlineSelect<QuestionId> label={PAGE[part][locale]} value={view[part]} options={QUESTIONS} words={q => WORDS[q].label[locale]} onChange={q => setQuestion(part, q)} />
  );
  const copy = async () => {
    if (!says) return;
    try {
      await navigator.clipboard.writeText(`${quote(says, locale)} ${window.location.href}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch { /* The sentence is on the page to select. */ }
  };

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <section aria-label={PAGE.title[locale]} className="min-w-0 border-t border-ink pt-2 lg:col-span-2">
        <div className="flex flex-wrap items-center gap-x-2 text-lg text-ink sm:text-xl">
          <span>{PAGE.of[locale]}</span>{select('rows')}<span>{PAGE.ask[locale]}</span>{select('columns')}
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <ParishSearch
            className="w-full sm:w-80"
            locale={locale}
            label={PAGE.search[locale]}
            placeholder={locale === 'pt' ? 'Concelho ou freguesia' : 'Municipality or parish'}
            onChoose={parish => choose({ place: parish.code })}
            onChooseMunicipality={code => choose({ place: code })}
          />
          <Action variant="secondary" onClick={() => choose({ rows: view.columns, columns: view.rows, cell: cell && [cell[1], cell[0]] })}>{PAGE.swap[locale]}</Action>
          {view.place && <Action variant="secondary" onClick={() => choose({ place: null })}>{PAGE.back[locale]}</Action>}
        </div>
        <div aria-busy={!table && !failed} className="mt-6 min-h-[22rem]">
          {table ? (
            <>
              <h2 className="text-lg font-bold text-ink">{place ? (place.of ? `${place.name}, ${place.of}` : place.name) : PAGE.country[locale]}</h2>
              {now?.tooSmall && <p className="mt-1 text-sm text-ink">{PAGE.tooSmall[locale]}</p>}
              <CrossTable table={table} view={view} country={!place} onChoose={next => choose({ cell: next })} locale={locale} />
              <p className="mt-2 max-w-3xl text-xs text-graphite">
                {marginNote(place !== null, locale)}{place && isAboutHome(view.rows, view.columns) ? ` ${AT_HOME_NOTE[locale]}` : ''}{isPublished(view.rows, view.columns) ? ` ${PAGE.published[locale]}` : ''}
              </p>
            </>
          ) : failed ? (
            <>
              <p className="text-base text-ink">{PAGE.failed[locale]}</p>
              <Action variant="secondary" className="mt-2" onClick={() => fetchView(view)}>{PAGE.retry[locale]}</Action>
            </>
          ) : null}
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
              const on = view.rows === r.rows && view.columns === r.columns;
              return (
                <li key={r.words.en} className="border-b border-grid">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => choose({ rows: r.rows, columns: r.columns, cell: r.cell })}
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
        <CellMap places={places} view={view} onChoose={code => choose({ place: code })} locale={locale} />
      </section>
    </div>
  );
}

/** The shares, a group to a row, each figure a button over a bar on the same 0 to 100 scale. */
function CrossTable({ table, view, country, onChoose, locale }: { table: Table; view: View; country: boolean; onChoose: (cell: readonly [number, number]) => void; locale: Locale }) {
  const { rows, columns, cell } = view;
  const who = whoIsIn(rows, columns, locale);
  // An answer nobody asked could give (a retired person's sector) is not a group.
  const shown = table.map((_, r) => r).filter(r => table[r].total > 0);
  const heads = WORDS[columns].answers.map((_, c) => c).filter(c => table.some(row => row.counts[c] > 0));
  const caption = `${WORDS[rows].label[locale]}, ${WORDS[columns].label[locale]}: ${who}`;
  const all = { total: table.reduce((sum, row) => sum + row.total, 0), counts: WORDS[columns].answers.map((_, c) => table.reduce((sum, row) => sum + row.counts[c], 0)) };
  const cells = (row: Table[number], r: number | null) => heads.map(c => {
    if (row.total < FEWEST) return null;
    const on = r !== null && cell?.[0] === r && cell[1] === c;
    const text = percent({ homes: row.counts[c], of: row.total }, locale);
    const figure = (
      <>
        <span className={`tnum ${on ? 'font-bold' : ''}`}>{text}</span>
        <span aria-hidden="true" className="mt-1 block h-1.5 w-full border-b border-scale"><span className="block h-full bg-ink" style={{ width: `${share(row, c)}%` }} /></span>
      </>
    );
    return (
      <td key={c} className="border-b border-grid p-0 align-middle">
        {r === null ? <span className="block px-1.5 py-1.5 sm:px-2">{figure}</span> : (
          <button type="button" aria-pressed={on} aria-label={`${WORDS[rows].answers[r][locale][0]}, ${WORDS[columns].answers[c][locale][0]}: ${text}`} onClick={() => onChoose([r, c])}
            className={`block min-h-11 w-full cursor-pointer px-1.5 py-1.5 sm:px-2 text-left hover:bg-field ${on ? 'outline-2 -outline-offset-2 outline-ink outline-solid' : ''}`}>{figure}</button>
        )}
      </td>
    );
  });
  const few = <td colSpan={heads.length + 1} className="border-b border-grid px-1.5 py-1.5 sm:px-2 text-graphite">{PAGE.few[locale]}</td>;
  const head = 'border-b border-ink px-1.5 py-2 align-bottom sm:px-2 text-xs font-semibold leading-4 text-graphite';
  const name = 'sticky left-0 z-10 w-28 min-w-24 border-b border-r border-r-rule bg-paper py-1.5 pr-2 text-left font-semibold leading-5 text-ink sm:w-52';
  return (
    <>
      <p className="mt-1 text-sm text-graphite">{who.charAt(0).toUpperCase() + who.slice(1)}</p>
      <div className="scroll-cue mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
        <table className="w-full border-separate border-spacing-0 text-sm text-ink">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className={`${head} sticky left-0 z-20 border-r border-r-rule bg-paper pl-0 text-left`}><span className="sr-only">{PAGE.rows[locale]}</span></th>
              {heads.map(c => <th key={c} scope="col" className={`${head} min-w-[4.25rem] text-left sm:min-w-[5.5rem]`}>{WORDS[columns].answers[c][locale][0]}</th>)}
              <th scope="col" className={`${head} whitespace-nowrap text-right`}>{PAGE.margin[locale]}</th>
              <th scope="col" className={`${head} whitespace-nowrap text-right`}>{PAGE.people[locale]}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(r => (
              <tr key={r}>
                <th scope="row" className={`${name} border-b-grid`}>{WORDS[rows].answers[r][locale][0]}</th>
                {table[r].total < FEWEST ? few : <>{cells(table[r], r)}<Margin total={table[r].total} country={country} /></>}
                <td className="tnum whitespace-nowrap border-b border-grid px-1.5 py-1.5 sm:px-2 text-right">{peopleOnly(table[r].total, locale)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className={`${name} border-b-ink`}>{PAGE.all[locale]}</th>
              {all.total < FEWEST ? few : <>{cells(all, null)}<Margin total={all.total} country={country} /></>}
              <td className="tnum whitespace-nowrap border-b border-grid px-1.5 py-1.5 sm:px-2 text-right">{peopleOnly(all.total, locale)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

const peopleOnly = (n: number, locale: Locale) => (n < 10 ? (locale === 'pt' ? 'menos de 10' : 'under 10') : about(n, locale));

function Margin({ total, country }: { total: number; country: boolean }) {
  return <td className="tnum whitespace-nowrap border-b border-grid px-1.5 py-1.5 sm:px-2 text-right text-graphite">±{margin(total, country)}</td>;
}

/** The chosen figure in each municipality, as dark as it is high. */
function CellMap({ places, view, onChoose, locale }: { places: readonly PlaceAnswer[]; view: View; onChoose: (code: string) => void; locale: Locale }) {
  const { cell, place } = view;
  const cuts = useMemo(() => bandCuts(places), [places]);
  const labels = bandLabels(cuts, locale);
  return (
    <>
      <p className="mt-2 flex min-h-10 flex-wrap content-start items-center gap-x-4 gap-y-1 text-xs text-graphite">
        {labels.map((label, i) => (
          <span key={label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <svg width="10" height="10" aria-hidden="true"><rect x="0.5" y="0.5" width="9" height="9" fill={BRAND.ink} fillOpacity={shade(i, labels.length)} stroke={BRAND.muted} strokeWidth="1" /></svg>{label}
          </span>
        ))}
        {places.some(p => p.of < FEWEST) && <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><svg width="10" height="10" aria-hidden="true"><rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke={BRAND.line} strokeWidth="1" /></svg>{PAGE.few[locale]}</span>}
        {!cell && PAGE.pick[locale]}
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
