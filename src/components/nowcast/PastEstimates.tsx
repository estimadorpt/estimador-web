'use client';

import { useEffect, useRef, useState } from 'react';
import { Action } from '@/components/brand/Action';
import { InlineSelect } from '@/components/brand/InlineSelect';
import { ShareLink } from '@/components/brand/ShareLink';
import { SeatKey, SeatTable } from '@/components/nowcast/parts';
import { formatElectionLongDate } from '@/lib/election-display';
import { bySeats, citation, HISTORY_PATH, type PastEstimate } from '@/lib/nowcast-history';

/**
 * One published estimate at a time, with the sentence and the link that cite it. The date lives in the
 * address (`#2026-12-22`), so a link keeps showing that day's figures after the estimate has moved on.
 */
export function PastEstimates({ estimates, before, sinceYear, locale }: {
  estimates: readonly PastEstimate[];
  /** Seats at the last election. */
  before: Record<string, number>;
  sinceYear: string;
  locale: 'pt' | 'en';
}) {
  const pt = locale === 'pt';
  const [date, setDate] = useState(estimates[0].date);
  const [copied, setCopied] = useState<'copied' | 'failed' | null>(null);
  const section = useRef<HTMLElement>(null);
  const e = estimates.find(x => x.date === date) ?? estimates[0];

  useEffect(() => {
    const read = () => {
      const asked = window.location.hash.slice(1);
      if (!estimates.some(x => x.date === asked)) return;
      setDate(asked);
      section.current?.scrollIntoView({ block: 'start' });
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [estimates]);

  const choose = (chosen: string) => {
    setDate(chosen);
    setCopied(null);
    try { window.history.replaceState(window.history.state, '', `#${chosen}`); } catch { /* the address is a convenience */ }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${citation(e, locale)} https://estimador.pt/${locale}${HISTORY_PATH}/#${e.date}`);
      setCopied('copied');
    } catch {
      setCopied('failed');
    }
  };

  const rows = bySeats(e).map(r => ({ party: r.party, seats: r.seats[0], lo: r.seats[1], hi: r.seats[2], before: before[r.party] ?? null, vote: r.votes[0] }));
  return (
    <section ref={section} aria-labelledby="estimativa-titulo" className="grid gap-x-12 gap-y-6 border-t border-ink pt-3 lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]">
      <div>
        <h2 id="estimativa-titulo" className="flex flex-wrap items-center gap-x-2 text-xl text-ink">
          {pt ? 'Estimativa de' : 'Estimate from'}{' '}
          <InlineSelect label={pt ? 'Data da estimativa' : 'Date of the estimate'} value={e.date} options={estimates.map(x => x.date)} words={d => formatElectionLongDate(d, locale)} onChange={choose} />
        </h2>
        <div className="mt-3" aria-live="polite">
          <SeatTable rows={rows} locale={locale} sinceYear={sinceYear} />
        </div>
        <SeatKey locale={locale} />
      </div>
      <div className="lg:border-l lg:border-rule lg:pl-6">
        <h3 className="text-lg text-ink">{pt ? 'Como citar' : 'How to cite'}</h3>
        <p className="mt-2 max-w-[60ch] select-all text-base leading-[25px] text-ink">{citation(e, locale)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Action onClick={() => void copy()}>{pt ? 'Copiar texto e link' : 'Copy text and link'}</Action>
          <ShareLink title={pt ? `Estimativa de ${formatElectionLongDate(e.date, locale)}` : `Estimate from ${formatElectionLongDate(e.date, locale)}`} hash={`#${e.date}`} locale={locale} />
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm text-graphite">
          {copied === 'copied' ? (pt ? 'Texto e link copiados.' : 'Text and link copied.') : copied === 'failed' ? (pt ? 'Não foi possível copiar. Seleciona o texto.' : 'Could not copy. Select the text.') : ''}
        </p>
      </div>
    </section>
  );
}
