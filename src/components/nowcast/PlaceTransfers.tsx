'use client';

import { useEffect, useRef, useState } from 'react';
import { PARISH_PREFERENCE_KEY } from '@/lib/home-parish';
import { facing, placeProblems, type PlaceTransfers as PlacesFile } from '@/lib/vote-transfers';
import { flowLabel, placeSentence } from '@/lib/vote-transfers-copy';
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { useNear } from '@/components/home/useNear';
import { BalanceRow, votesText } from './transfer-parts';

export interface PlaceGroup { region: string; places: Array<[code: string, name: string]> }

/** The balances between the three largest parties and abstention in one município, from the page's second file. */
export function PlaceTransfers({ url, groups, initial, locale, caption, headVotes }: { url: string; groups: PlaceGroup[]; initial: string; locale: NowcastLocale; caption: string; headVotes: string }) {
  const pt = locale === 'pt';
  const root = useRef<HTMLDivElement>(null);
  const near = useNear(root);
  const [code, setCode] = useState(initial);
  const [file, setFile] = useState<PlacesFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // The município of the parish a returning reader chose on the homepage.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PARISH_PREFERENCE_KEY)?.slice(0, 4);
      if (stored && groups.some(g => g.places.some(([c]) => c === stored))) setCode(stored);
    } catch { /* No storage: the page keeps the one it was exported with. */ }
  }, [groups]);

  useEffect(() => {
    if (!near) return;
    let live = true;
    setFailed(false);
    fetch(url)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<PlacesFile>; })
      .then(data => { if (placeProblems(data).length > 0) throw new Error('not the places file'); if (live) setFile(data); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [near, url, attempt]);

  const flows = (file?.places[code] ?? []).map(facing).sort((a, b) => b.votes[0] - a.votes[0]);
  const reach = Math.max(1, ...flows.flatMap(f => [Math.abs(f.votes[1]), f.votes[2]]));
  const scale = { min: Math.min(0, ...flows.map(f => f.votes[1])), max: reach };
  const count = (v: number) => votesText(v, locale);

  return (
    <div ref={root}>
      <label className="block max-w-sm text-sm font-semibold text-ink">
        {pt ? 'Concelho' : 'Municipality'}
        <select value={code} onChange={e => setCode(e.target.value)} className="mt-1.5 block h-11 w-full border border-ink bg-paper px-2.5 text-base font-normal text-ink">
          {groups.map(g => (
            <optgroup key={g.region} label={g.region}>
              {g.places.map(([c, name]) => <option key={c} value={c}>{name}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <p className="mt-3 min-h-6 text-base text-ink" aria-live="polite">{flows.length > 0 ? placeSentence(flows, locale, count) : ''}</p>
      {failed ? (
        <p className="mt-2 text-sm text-graphite">
          {pt ? 'Não foi possível carregar os concelhos.' : 'The municipalities could not be loaded.'}{' '}
          <button type="button" onClick={() => setAttempt(n => n + 1)} className="min-h-11 text-ink underline underline-offset-4">{pt ? 'Tentar de novo' : 'Try again'}</button>
        </p>
      ) : (
        // Six rows are reserved, so the page does not move when the file arrives.
        <div className="min-h-[21.5rem]">
          {flows.length > 0 && (
            <table className="mt-2 w-full table-fixed border-collapse text-sm">
              <caption className="sr-only">{caption}</caption>
              <colgroup><col className="w-[12rem] max-sm:w-[9.5rem]" /><col className="w-[4rem]" /><col /></colgroup>
              <thead>
                <tr className="border-b border-ink text-xs text-graphite">
                  <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Saldo' : 'Balance'}</th>
                  <th scope="col" className="pb-1 text-right font-normal">{headVotes}</th>
                  <th scope="col" className="pb-1 pl-3 text-left font-normal">{pt ? '9 em 10 vezes' : '9 in 10 times'}</th>
                </tr>
              </thead>
              <tbody>
                {flows.map(f => <BalanceRow key={f.from + f.to} from={f.from} to={f.to} label={flowLabel(f.from, f.to, locale)} value={f.votes} scale={scale} write={count} locale={locale} />)}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
