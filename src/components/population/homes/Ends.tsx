'use client';

import { useMemo } from 'react';
import { PAGE, percent } from '@/lib/homes/copy';
import { ends, type PlaceAnswer } from '@/lib/homes/question';
import type { Locale } from '@/lib/population/labels';

/** Where the share is highest and lowest, five municipalities of each, without numbering them. */
export function Ends({ places, note, onChoose, locale }: { places: readonly PlaceAnswer[]; /** Which municipalities are left out. */ note: string; onChoose: (code: string) => void; locale: Locale }) {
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
      <p className="mt-2 text-xs text-graphite">{note}</p>
    </div>
  );
}
