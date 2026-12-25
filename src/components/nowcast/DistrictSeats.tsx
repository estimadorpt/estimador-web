'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Action } from '@/components/brand/Action';
import { InlineSelect } from '@/components/brand/InlineSelect';
import { OpenKey, SeatMapDrawing } from '@/components/simulator/SeatMapDrawing';
import mapStyles from '@/components/simulator/Simulator.module.css';
import { Disclosure } from '@/components/viz/Disclosure';
import { circleName } from '@/lib/simulator/circle-names';
import { LABEL_SIZE, SEAT_MAP } from '@/lib/simulator/seat-map';
import { abroadLine, circleLines, seatName } from '@/lib/nowcast-districts';
import { ABROAD_CIRCLES, openSeats, type CircleDetails, type PlacedSeat } from '@/lib/nowcast-seats';
import { art, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import { formatSignedNumber } from '@/lib/typography';
import { chanceText, ProbRow, SeatKey, SeatTable, Swatch } from './parts';

/** The address keeps the circle ("#Viseu"), so a link opens on it. */
const fromHash = (circles: readonly CircleDetails[]) => {
  let asked = '';
  try { asked = decodeURIComponent(window.location.hash.slice(1)); } catch { /* A broken address names no circle. */ }
  return circles.find(c => c.name === asked)?.name ?? null;
};

/** As in the simulator: labels never under 12px, the height held to a share of the screen. */
const frame = {
  '--seat-map-min': `${Math.ceil((SEAT_MAP.width * 12) / LABEL_SIZE)}px`,
  '--seat-map-ratio': (SEAT_MAP.width / SEAT_MAP.height).toFixed(4),
} as CSSProperties;

/** A party the model leaves out, in the circle where it has a seat (`context.json`): JPP in Madeira. */
export interface OutsideParty { party: string; circle: string }

/**
 * The estimate's 230 seats on the simulator's map, the safe ones filled and the open ones hollow, with
 * the 20 circles listed beside it or, once the reader chooses one, that circle's parties, margins and
 * the deputies who dispute its open places. The map is hidden from screen readers, which choose with
 * the select or the list and hear the same figures.
 */
export function DistrictSeats({ circles, totals, outside, locale, sinceYear }: {
  circles: readonly CircleDetails[];
  totals: ReadonlyArray<{ party: string; seats: number }>;
  outside: readonly OutsideParty[];
  locale: NowcastLocale;
  sinceYear: string;
}) {
  const pt = locale === 'pt';
  const panel = useRef<HTMLDivElement>(null);
  const select = useRef<HTMLSelectElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setSelected(fromHash(circles));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [circles]);
  const choose = (name: string | null) => {
    setSelected(name);
    window.history.replaceState(null, '', name ? `#${encodeURIComponent(name)}` : window.location.pathname + window.location.search);
    // From a line far down the list, the shorter panel that takes its place would be out of view.
    if ((panel.current?.getBoundingClientRect().top ?? 0) < 0) panel.current?.scrollIntoView({ block: 'start' });
  };
  // A name in the list and "Todos os círculos" leave the page as they act, so the keyboard goes on from the select.
  const chooseHere = (name: string | null) => {
    choose(name);
    select.current?.focus({ preventScroll: true });
  };

  const names = circles.map(c => c.name).sort((a, b) => circleName(a, locale).localeCompare(circleName(b, locale), locale));
  const circle = circles.find(c => c.name === selected) ?? null;
  const drawn = circles.map(c => {
    const open = openSeats(c);
    return { name: c.name, seats: c.seats.map(s => ({ list: s.party, look: open.includes(s) ? ('open' as const) : undefined })), strong: open.length > 0 };
  });

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[18.5rem_minmax(0,1fr)] xl:grid-cols-[auto_minmax(0,1fr)]">
      {/* The key comes first, so on a phone a tap on the map shows its circle's figures right under it. */}
      <div className={mapStyles.mapFrame} style={frame}>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
          {totals.filter(t => t.seats > 0).map(t => (
            <li key={t.party} className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink"><Swatch party={t.party} />{partyName(t.party)} <span className="font-bold">{t.seats}</span></li>
          ))}
        </ul>
        <p className="mb-3 mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-graphite">
          <span className="inline-flex items-center gap-1.5"><OpenKey />{pt ? 'quase certo' : 'almost certain'}</span>
          <span className="inline-flex items-center gap-1.5"><OpenKey open />{pt ? 'em aberto' : 'open'}</span>
        </p>
        <SeatMapDrawing circles={drawn} selected={selected} onSelect={choose} locale={locale} />
      </div>
      <div ref={panel} className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 border-b border-ink text-base">
          <span className="text-xs font-semibold text-graphite">{pt ? 'Círculo' : 'District'}</span>
          <InlineSelect
            ref={select}
            label={pt ? 'Círculo eleitoral' : 'Electoral district'}
            value={selected ?? ''}
            options={['', ...names]}
            words={n => (n ? circleName(n, locale) : pt ? 'Todo o país' : 'All of Portugal')}
            onChange={n => choose(n || null)}
          />
          <span className="text-sm tabular-nums text-graphite" aria-live="polite">{circle ? countLine(circle, outside, locale) : ''}</span>
          {circle && <Action variant="text" className="ml-auto" onClick={() => chooseHere(null)}>{pt ? 'Todos os círculos' : 'All districts'}</Action>}
        </div>
        {circle
          ? <Circle circle={circle} locale={locale} sinceYear={sinceYear} />
          : <CircleList circles={circles} outside={outside} onChoose={chooseHere} locale={locale} sinceYear={sinceYear} />}
      </div>
    </div>
  );
}

/** "sem contar com o JPP": what a circle's figures leave out, told where they are read. */
function without(name: string, outside: readonly OutsideParty[], locale: NowcastLocale): string | null {
  const left = outside.filter(o => o.circle === name).map(o => o.party);
  if (left.length === 0) return null;
  return locale === 'pt' ? `sem contar com ${left.map(art).join(' e ')}` : `not counting ${left.map(partyName).join(' and ')}`;
}

/** The circles at home, the ones with most open seats first; a name opens its circle. */
function CircleList({ circles, outside, onChoose, locale, sinceYear }: { circles: readonly CircleDetails[]; outside: readonly OutsideParty[]; onChoose: (name: string) => void; locale: NowcastLocale; sinceYear: string }) {
  const pt = locale === 'pt';
  const heads = {
    open: pt ? 'Lugares em aberto' : 'Open seats',
    change: pt ? `Face a ${sinceYear}` : `Since ${sinceYear}`,
    last: pt ? 'Quem disputa o último' : 'Last seat',
  };
  const abroad = abroadLine(circles, locale);
  const Label = ({ children }: { children: string }) => <span className="sr-only">{children} </span>;
  const seat = (s: PlacedSeat) => (
    <span key={s.party} className="inline-flex items-center gap-1.5 whitespace-nowrap"><Swatch party={s.party} />{seatName(s, locale)} {chanceText(s.p, locale)}</span>
  );
  const cell = 'align-top md:py-1.5 md:pl-4';
  return (
    <>
    <p className="pt-2 text-xs text-graphite md:hidden">
      {pt ? `Lugares em aberto, mudanças face a ${sinceYear} e quem disputa o último.` : `Open seats, changes since ${sinceYear} and who could win the last seat.`}
    </p>
    <table className="block w-full border-collapse text-sm tabular-nums md:table">
      <caption className="sr-only">
        {pt
          ? `Os 20 círculos do território, com os lugares em aberto, o que muda face a ${sinceYear} e os dois partidos que disputam o último lugar.`
          : `The 20 home districts, with their open seats, what changes since ${sinceYear} and the two parties that could win the last one.`}
      </caption>
      <thead className="sr-only md:not-sr-only md:table-header-group">
        <tr className="border-b border-grid text-xs text-graphite">
          <th scope="col" className="py-1 text-left font-normal"><span className="sr-only">{pt ? 'Círculo' : 'District'}</span></th>
          <th scope="col" className="py-1 pl-4 text-left font-normal">{heads.open}</th>
          <th scope="col" className="py-1 pl-4 text-left font-normal">{heads.change}</th>
          <th scope="col" className="py-1 pl-4 text-left font-normal">{heads.last}</th>
        </tr>
      </thead>
      <tbody className="block md:table-row-group">
        {circleLines(circles).map(l => (
          <tr key={l.name} onClick={() => onChoose(l.name)} className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 border-b border-grid pb-2.5 hover:bg-field md:table-row md:pb-0">
            <th scope="row" className="text-left align-top font-semibold text-ink md:whitespace-nowrap md:py-1.5">
              <button type="button" onClick={e => { e.stopPropagation(); onChoose(l.name); }} className="tap-target text-left">{circleName(l.name, locale)}</button>
            </th>
            <td className={`${cell} whitespace-nowrap text-graphite`}><Label>{heads.open}</Label>{pt ? `${l.open} de ${l.seats}` : `${l.open} of ${l.seats}`}<span className="md:hidden">{pt ? ' em aberto' : ' open'}</span></td>
            <td className={`${cell} text-ink max-md:col-span-2`}>
              <Label>{heads.change}</Label>
              {l.change.length > 0
                ? <span className="flex flex-wrap gap-x-3">{l.change.map(c => <span key={c.party} className="inline-flex items-center gap-1.5 whitespace-nowrap"><Swatch party={c.party} />{partyName(c.party)} {formatSignedNumber(c.delta, locale, 0)}</span>)}</span>
                : <span className="text-graphite">{pt ? 'sem mudanças' : 'no change'}</span>}
            </td>
            <td className={`${cell} text-ink max-md:col-span-2`}>
              <Label>{heads.last}</Label>
              {l.last ? <span className="flex flex-wrap gap-x-3">{l.last.map(seat)}</span> : <span className="text-graphite">{pt ? 'nenhum em aberto' : 'none open'}</span>}
              {without(l.name, outside, locale) && <span className="block text-xs text-graphite">{without(l.name, outside, locale)}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {abroad && <p className="mt-2 text-sm text-graphite">{abroad}</p>}
    </>
  );
}

/** "16 deputados, 3 em aberto"; "6 deputados, 2 em aberto, sem contar com o JPP". */
function countLine(circle: CircleDetails, outside: readonly OutsideParty[], locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const open = openSeats(circle).length;
  return [
    `${circle.seats.length} ${pt ? 'deputados' : 'seats'}`,
    open === 0 ? (pt ? 'nenhum em aberto' : 'none open') : `${open} ${pt ? 'em aberto' : 'open'}`,
    without(circle.name, outside, locale),
  ].filter(Boolean).join(', ');
}

/** One circle: each party's seats with their margin, and who disputes the open ones. */
function Circle({ circle, locale, sinceYear }: { circle: CircleDetails; locale: NowcastLocale; sinceYear: string }) {
  return (
    <div className="grid gap-x-8 gap-y-5 pt-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {ABROAD_CIRCLES.includes(circle.name) ? <Abroad circle={circle} locale={locale} /> : (
        <div>
          <SeatTable rows={circle.parties.map(p => ({ ...p, vote: p.share == null ? null : 100 * p.share }))} most={Math.max(4, ...circle.parties.map(p => Math.max(p.hi, p.before)))} locale={locale} sinceYear={sinceYear} />
          <SeatKey locale={locale} majority={false} />
        </div>
      )}
      <Disputed circle={circle} locale={locale} />
    </div>
  );
}

/** A circle abroad, which no poll covers: the seats the last two elections agree on. */
function Abroad({ circle, locale }: { circle: CircleDetails; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const sure = circle.parties.filter(p => p.lo > 0);
  return (
    <div className="text-sm text-graphite">
      <p className="max-w-[60ch]">{pt ? 'Não há sondagens para a emigração. Usamos os resultados de 2024 e 2025.' : 'Polls do not cover emigrant voters. We use the 2024 and 2025 results.'}</p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-base text-ink">
        {sure.map(p => <li key={p.party} className="inline-flex items-center gap-1.5"><Swatch party={p.party} />{partyName(p.party)} <span className="font-bold tabular-nums">{p.lo}</span></li>)}
      </ul>
    </div>
  );
}

/** Who disputes a circle's open seats, the closest contests in view and the others folded. */
function Disputed({ circle, locale }: { circle: CircleDetails; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const open = openSeats(circle).length;
  if (open === 0) return null;
  const { closest, others } = circle.disputed;
  const title = open === 1 ? (pt ? 'Quem disputa o lugar em aberto' : 'Who could win the open seat') : pt ? `Quem disputa os ${open} lugares em aberto` : `Who could win the ${open} open seats`;
  const rows = (seats: readonly PlacedSeat[]) => <tbody>{seats.map(s => <ProbRow key={`${s.party}${s.nth}`} parties={[s.party]} label={seatName(s, locale)} p={s.p} locale={locale} />)}</tbody>;
  return (
    <div className="self-start">
      <table className="w-full border-collapse">
        <caption className="border-b border-ink pb-1 text-left text-sm font-semibold text-ink">{title}</caption>
        {rows(closest)}
      </table>
      {others.length > 0 && (
        <Disclosure summary={others.length === 1 ? (pt ? 'Mais um, menos renhido' : 'One more, less close') : pt ? `Mais ${others.length}, menos renhidos` : `${others.length} more, less close`}>
          <table className="w-full border-collapse"><caption className="sr-only">{title}</caption>{rows(others)}</table>
        </Disclosure>
      )}
    </div>
  );
}
