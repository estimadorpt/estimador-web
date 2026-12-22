'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Action } from '@/components/brand/Action';
import { formatPercent } from '@/lib/football-format';

export interface CountOutcome {
  name: string;
  color: string;
  /** The published share, from every simulation. */
  published: string;
}

/**
 * How a probability is a count: the reader draws simulations one at a time (or
 * in bulk), sees the one just drawn, and each leaves a square in its winner's
 * colour. The tally approaches the published figure, printed beside it. The
 * simulations are the published ones, not made up in the browser.
 */
export function CountingMachine({ winners, outcomes, locale, copy, children }: {
  /** For each simulation, the index of its winner in `outcomes`. */
  winners: readonly number[];
  outcomes: readonly CountOutcome[];
  locale: string;
  copy: { one: string; more: (n: number) => string; all: (n: number) => string; again: string; counted: (n: number) => string; publishedHead: string; squares: string };
  /** The simulation just drawn. */
  children: (index: number) => ReactNode;
}) {
  const total = winners.length;
  const [count, setCount] = useState(1);
  /** The count last asked for: a screen reader hears where the count lands, not each frame on the way. */
  const [settled, setSettled] = useState<number | null>(null);
  const frame = useRef(0);
  const buttons = useRef<HTMLDivElement>(null);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const goTo = (target: number) => {
    cancelAnimationFrame(frame.current);
    const from = count;
    const to = Math.min(total, target);
    if (to - from <= 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(to);
      setSettled(to);
      return;
    }
    const start = performance.now();
    const length = Math.min(1600, 350 + (to - from) * 5);
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / length);
      setCount(Math.round(from + (to - from) * t));
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else setSettled(to);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const tally = outcomes.map(() => 0);
  for (let i = 0; i < count; i++) tally[winners[i]]++;
  const done = count >= total;

  // The buttons change when the count ends or starts again: the keyboard's place moves to the first new one.
  const asked = settled !== null;
  useEffect(() => {
    if (asked && document.activeElement === document.body) buttons.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [done, asked]);

  return (
    <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
      <div className="min-w-0">{children(count - 1)}</div>
      <div className="min-w-0">
        <p className="border-b border-ink pb-1.5 text-[14px] font-semibold leading-5 text-ink tnum">{copy.counted(count)}</p>
        <div className="mt-3 flex min-h-[8.25rem] flex-wrap content-start gap-0.5" role="img" aria-label={copy.squares}>
          {winners.map((w, i) => (
            <i key={i} className={`h-2.5 w-2.5 ${i < count ? '' : 'invisible'}`} style={{ background: outcomes[w].color }} />
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {settled === count ? `${copy.counted(count)}. ${outcomes.map((o, i) => `${o.name}: ${tally[i]}`).join(', ')}.` : ''}
        </p>
        <table className="mt-4 w-full border-collapse text-[14px]">
          <thead>
            <tr className="border-b border-ink text-[12px] text-graphite">
              <th scope="col" className="pb-1 text-left font-normal"><span className="sr-only">{locale === 'en' ? 'Outcome' : 'Resultado'}</span></th>
              <th scope="col" className="pb-1 text-right font-normal" colSpan={2}>{locale === 'en' ? 'your count' : 'a tua contagem'}</th>
              <th scope="col" className="pb-1 pl-3 text-right font-normal">{copy.publishedHead}</th>
            </tr>
          </thead>
          <tbody>
            {outcomes.map((o, i) => (
              <tr key={o.name} className="border-b border-grid">
                <th scope="row" className="py-1.5 text-left font-semibold text-ink">
                  <span className="inline-flex items-center gap-2"><i aria-hidden="true" className="h-2.5 w-2.5 shrink-0" style={{ background: o.color }} />{o.name}</span>
                </th>
                <td className="text-right tnum text-graphite">{tally[i]}</td>
                <td className="w-14 text-right text-[17px] font-bold tnum text-ink">{formatPercent(tally[i] / count, locale)}</td>
                <td className="pl-3 text-right tnum text-ink">{o.published}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div ref={buttons} className="mt-4 flex flex-wrap gap-2">
          {done ? (
            <Action variant="secondary" onClick={() => { cancelAnimationFrame(frame.current); setCount(1); setSettled(1); }}>{copy.again}</Action>
          ) : (
            <>
              <Action onClick={() => goTo(count + 1)}>{copy.one}</Action>
              <Action variant="secondary" onClick={() => goTo(count + 25)}>{copy.more(25)}</Action>
              <Action variant="secondary" onClick={() => goTo(total)}>{copy.all(total)}</Action>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
