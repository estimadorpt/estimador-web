'use client';

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { BandGlyph, IntervalBand, NowGlyph, onScale } from '@/components/instrument';
import type { HundredOutcomes } from '@/lib/nowcast-outcomes';
import { leadersOf, otherSeats, outcomeWords } from '@/lib/nowcast-outcomes';
import { partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import { formatSignedNumber } from '@/lib/typography';

export interface HeroRow { party: string; seats: number; lo: number; hi: number; before: number | null }

const COLUMNS = 20;
const MAJORITY = 116;
const NONE = -1;
/** Two parties or more level: no party's colour. */
const TIE_COLOUR = 'var(--color-scale)';

/**
 * The hundred possible results as a grid of dots, one parliament each, coloured by who comes
 * first, beside the seats of the three largest parties. Picking a dot (a tap, a drag, the
 * arrow keys or the button) says what that parliament would be and marks it on the seat
 * ruler as a hollow square: one possible result, not something that happened.
 */
export function HundredResults({ locale, hundred, groups, rows, others, colours, previousYear }: {
  locale: NowcastLocale;
  hundred: HundredOutcomes;
  /** The sums without Chega that could govern, by party code. */
  groups: ReadonlyArray<readonly string[]>;
  /** The three largest parties, with their margin and the last election's seats. */
  rows: readonly HeroRow[];
  others: ReadonlyArray<{ party: string; seats: number }>;
  colours: Readonly<Record<string, string>>;
  previousYear: string;
}) {
  const pt = locale === 'pt';
  const { parties, first, tie, outcomes } = hundred;
  const [chosen, setChosen] = useState(NONE);
  const [spoken, setSpoken] = useState('');
  const grid = useRef<HTMLDivElement>(null);
  /** The dot chosen when the pointer went down: a second tap on it goes back to all hundred. */
  const before = useRef(NONE);

  const seats = chosen === NONE ? null : outcomes[chosen];
  const words = (i: number) => outcomeWords(outcomes[i], parties, groups, locale);
  const now = seats ? words(chosen) : null;
  const colourOf = (row: readonly number[]) => {
    const lead = leadersOf(row);
    return lead.length === 1 ? colours[parties[lead[0]]] : TIE_COLOUR;
  };
  const seatsIn = (party: string) => (seats ? seats[parties.indexOf(party)] : null);
  const top = Math.max(MAJORITY + 16, ...rows.flatMap(r => [r.hi, r.before ?? 0, ...outcomes.map(o => o[parties.indexOf(r.party)])]));

  /** Which dot a pointer is over; none in the grid's margins. */
  const at = (event: PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>) => {
    const box = grid.current!.getBoundingClientRect();
    const column = Math.floor(((event.clientX - box.left) / box.width) * COLUMNS);
    const row = Math.floor(((event.clientY - box.top) / box.height) * (outcomes.length / COLUMNS));
    return column < 0 || column >= COLUMNS || row < 0 || row >= outcomes.length / COLUMNS ? NONE : row * COLUMNS + column;
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const i = event.buttons > 0 ? at(event) : NONE;
    if (i === NONE) return;
    // Away from the dot it started on, this is a drag: the dot it ends on is chosen, never cleared.
    if (i !== before.current) before.current = NONE;
    setChosen(i);
  };
  const tap = (event: React.MouseEvent<HTMLDivElement>) => {
    const i = at(event);
    if (i !== NONE) setChosen(i === before.current ? NONE : i);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = outcomes.length - 1;
    if (event.key === 'Escape') { setChosen(NONE); return; }
    const step = ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUMNS, ArrowUp: -COLUMNS } as Record<string, number>)[event.key];
    // From no dot at all, any arrow starts at the first.
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? last : step == null ? null : chosen === NONE ? 0 : Math.min(last, Math.max(0, chosen + step));
    if (target == null) return;
    event.preventDefault();
    setChosen(target);
  };
  const draw = () => {
    let i = Math.floor(Math.random() * outcomes.length);
    if (i === chosen) i = (i + 1) % outcomes.length;
    setChosen(i);
    const { first: lead, majority } = words(i);
    // The same sentence twice in a row would not be read out again: a trailing space makes it a new one.
    setSpoken(said => (said === `${lead}. ${majority}` ? `${said}\u00a0` : `${lead}. ${majority}`));
  };

  return (
    <div className="grid items-start gap-x-14 min-[900px]:grid-cols-2">
      <div className="min-w-0">
        <div
          ref={grid}
          role="slider"
          tabIndex={0}
          aria-label={pt ? '100 resultados possíveis' : '100 possible results'}
          aria-valuemin={0}
          aria-valuemax={outcomes.length}
          aria-valuenow={chosen + 1}
          aria-valuetext={now ? `${now.first}. ${now.majority}` : pt ? 'Todos os 100' : 'All 100'}
          onPointerDown={() => { before.current = chosen; }}
          onPointerMove={drag}
          onClick={tap}
          onKeyDown={onKeyDown}
          className="mt-3 grid cursor-pointer touch-pan-y select-none grid-cols-[repeat(20,minmax(0,1fr))] gap-[3px] outline-offset-4 [-webkit-tap-highlight-color:transparent] min-[900px]:mt-[18px] min-[900px]:gap-[5px]"
        >
          {outcomes.map((row, i) => (
            <i
              key={i}
              aria-hidden="true"
              className={`block aspect-square rounded-full [forced-color-adjust:none] ${i === chosen ? 'shadow-[0_0_0_2px_var(--color-paper),0_0_0_4px_var(--color-ink)]' : seats ? 'opacity-30' : ''}`}
              style={{ background: colourOf(row) }}
            />
          ))}
        </div>
        <div className="mt-2.5 flex min-h-[66px] items-center justify-between gap-3.5">
          {now ? (
            <div className="min-w-0">
              <p className="text-balance text-[17px] font-bold leading-[1.2] text-ink">{now.first}</p>
              <p className="mt-0.5 text-[15px] leading-5 text-ink">{now.majority}</p>
            </div>
          ) : (
            <div className="min-w-0">
              <p className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-[15px] leading-6 text-ink">
                {first.map(f => <Count key={f.party} n={f.count} name={partyName(f.party)} colour={colours[f.party]} />)}
                {tie > 0 && <Count n={tie} name={pt ? (tie === 1 ? 'empate' : 'empates') : tie === 1 ? 'tie' : 'ties'} colour={TIE_COLOUR} />}
              </p>
              <p className="mt-0.5 text-[14px] leading-[18px] text-graphite">{pt ? 'Quem tem mais deputados. Escolhe um ponto.' : 'Most seats in each. Pick a dot.'}</p>
            </div>
          )}
          <button type="button" onClick={draw} className="min-h-11 shrink-0 border border-ink bg-ink px-3.5 text-[15px] font-semibold leading-none text-paper hover:bg-ink-dark">
            {seats ? (pt ? 'Sortear outro' : 'Draw another') : pt ? 'Sortear um' : 'Draw one'}
          </button>
        </div>
        {/* The slider reads its own value to a keyboard; only the button needs a voice. */}
        <p role="status" className="sr-only">{spoken}</p>
      </div>

      <div className="min-w-0 min-[900px]:mt-3.5">
        <table className="mt-1.5 w-full table-fixed border-collapse">
          <caption className="sr-only">
            {pt ? `Deputados estimados dos três maiores partidos, margem de 90% e variação face a ${previousYear}.` : `Estimated seats for the three largest parties, 90% range and change since ${previousYear}.`}
          </caption>
          <colgroup><col className="w-[62px] min-[900px]:w-[80px]" /><col className="w-[34px] min-[900px]:w-[40px]" /><col /><col className="w-[78px] min-[900px]:w-[92px]" /></colgroup>
          <thead>
            <tr className="border-b border-ink align-bottom text-[12.5px] leading-4 text-graphite">
              <th scope="col" className="pb-0.5 text-left font-normal"><span className="sr-only">{pt ? 'Partido' : 'Party'}</span></th>
              <th scope="col" className="relative pb-0.5 font-normal"><span className="absolute bottom-0.5 right-0 whitespace-nowrap">{pt ? 'Deputados' : 'Seats'}</span></th>
              <th scope="col" className="pb-0.5 pl-3.5 font-normal">
                <span className="sr-only">{pt ? 'Margem de 90%' : '90% range'}</span>
                <span aria-hidden="true" className="relative block h-4">
                  {[40, 80, MAJORITY].map(v => <span key={v} className="absolute -translate-x-1/2 tabular-nums" style={{ left: onScale(v, 0, top) }}>{v}</span>)}
                </span>
              </th>
              <th scope="col" className="pb-0.5 text-right font-normal">{pt ? `Face a ${previousYear}` : `vs ${previousYear}`}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => {
              const change = r.before == null ? null : r.seats - r.before;
              const here = seatsIn(r.party);
              const range = pt ? `entre ${r.lo} e ${r.hi}` : `${r.lo} to ${r.hi}`;
              const picked = here == null ? '' : pt ? `; ${here} neste resultado` : `; ${here} in this result`;
              return (
                <tr key={r.party} className="h-[37px] border-b border-grid min-[900px]:h-[42px]">
                  <th scope="row" className="text-left text-[16px] font-semibold text-ink">{partyName(r.party)}</th>
                  <td className="fig text-right text-[20px] leading-none text-ink min-[900px]:text-[23px]">{r.seats}</td>
                  <td className="pl-3.5"><IntervalBand lo={r.lo} md={r.seats} hi={r.hi} min={0} max={top} now={r.before} pick={here} reference={MAJORITY} label={`${range}${picked}`} /></td>
                  <td className="whitespace-nowrap text-right text-[14px] tabular-nums text-graphite">
                    {change == null ? '—' : change === 0 ? (pt ? 'igual' : 'same') : formatSignedNumber(change, locale)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-0.5 text-[13px] leading-[18px] text-graphite">
          <span className="inline-flex items-center gap-1.5"><BandGlyph />{pt ? '9 em 10 vezes' : '9 times in 10'}</span>
          <span className="inline-flex items-center gap-1.5"><NowGlyph />{previousYear}</span>
          {seats && <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-3 w-3 border-2 border-ink" />{pt ? 'este resultado' : 'this result'}</span>}
          <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-3 border-l border-dashed border-ink" />{pt ? `${MAJORITY} é maioria` : `${MAJORITY} is a majority`}</span>
        </p>
        {others.length > 0 && (
          <p className="mt-1.5 text-[14px] leading-5 text-graphite">
            {pt ? 'Outros' : 'Others'}: {otherSeats(others.map(o => ({ party: o.party, seats: seatsIn(o.party) ?? o.seats })), locale)}.
          </p>
        )}
      </div>
    </div>
  );
}

function Count({ n, name, colour }: { n: number; name: string; colour: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <i aria-hidden="true" className="inline-block h-[11px] w-[11px] rounded-full [forced-color-adjust:none]" style={{ background: colour }} />
      <b className="fig text-[18px]">{n}</b>{name}
    </span>
  );
}
