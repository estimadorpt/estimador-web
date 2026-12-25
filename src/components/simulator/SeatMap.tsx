'use client';

import { formatElectionNumber, formatElectionPercent } from '@/lib/election-display';
import { formatSignedNumber } from '@/lib/typography';
import { InlineSelect } from '@/components/brand/InlineSelect';
import { Disclosure } from '@/components/viz/Disclosure';
import type { CircleResult, ScenarioResult } from '@/lib/simulator/engine';
import type { RuledResult } from '@/lib/simulator/rules';
import { circleName } from '@/lib/simulator/circle-names';
import { circleChanges, circleSeats } from '@/lib/simulator/seat-map';
import { capitalised, listColor, listName, withArticle, type Locale } from './copy';
import { SeatMapDrawing, type DrawnCircle } from './SeatMapDrawing';
import { useSettled } from './use-settled';

/**
 * The simulator's seat map: each square is a seat, coloured by the list that holds it under the
 * scenario. A seat that changed hands against 2025 has an ink ring, and the circle's name turns
 * from graphite to ink. With a national circle, the places each circle gives up are hollow and a
 * row at the foot holds its deputies.
 */
export function SeatMap({ result, base, selected, onSelect, locale }: {
  result: RuledResult;
  base: ScenarioResult;
  selected: string | null;
  onSelect: (circle: string) => void;
  locale: Locale;
}) {
  const circles = result.circles.map((c, i): DrawnCircle => {
    const seats = circleSeats(c.won, base.circles[i].won);
    return { name: c.name, seats: seats.map(s => ({ list: s.list, look: s.gained ? 'ringed' : undefined })), strong: seats.some(s => s.gained) };
  });
  return <SeatMapDrawing circles={circles} nationalSeats={result.compensation} selected={selected} onSelect={onSelect} locale={locale} />;
}

/**
 * The chosen circle's figures, beside the map: its lists' shares and seats under the scenario
 * against 2025, and who takes its last seat and how close the next list is. The select chooses
 * the circle for the keyboard and screen readers; with none chosen, the panel lists the circles
 * whose seats change, each line a button that chooses its circle (folded on a phone).
 */
export function CirclePanel({ result, base, selected, onSelect, locale }: {
  result: RuledResult;
  base: ScenarioResult;
  selected: string | null;
  onSelect: (circle: string | null) => void;
  locale: Locale;
}) {
  const pt = locale === 'pt';
  const num = (v: number) => formatElectionNumber(v, locale);
  const signed = (v: number) => formatSignedNumber(v, locale);
  const names = result.circles.map(c => c.name).sort((a, b) => circleName(a, locale).localeCompare(circleName(b, locale), locale));
  const i = selected == null ? -1 : result.circles.findIndex(c => c.name === selected);
  const now = i >= 0 ? result.circles[i] : null;
  const before = i >= 0 ? base.circles[i] : null;
  const changes = (n: CircleResult, b: CircleResult) => circleChanges(n, b).map(x => `${listName(x.list, locale)} ${signed(x.d)}`).join(', ');
  const changed = result.circles
    .map((c, j) => ({ name: c.name, text: changes(c, base.circles[j]) }))
    .filter(c => c.text);
  // What a screen reader hears once the circle or the scenario settles; the figures below are
  // read when the reader moves into them.
  const summary = now && before ? circleSummary(now, before, locale) : '';
  const settledSummary = useSettled(summary, 400);

  const choose = pt ? 'Escolhe um círculo' : 'Choose a district';
  // Each line chooses its circle.
  const changeList = (
    <ul className="tabular-nums">
      {changed.map(c => (
        <li key={c.name}>
          <button type="button" onClick={() => onSelect(c.name)} className="tap-target w-full py-0.5 text-left hover:bg-field">
            <span><span className="font-semibold text-ink">{circleName(c.name, locale)}</span>, {c.text}</span>
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-2 border-b border-ink text-base">
        <span className="text-xs font-semibold text-graphite">{pt ? 'Círculo' : 'District'}</span>
        <InlineSelect
          label={pt ? 'Círculo eleitoral' : 'Electoral district'}
          value={selected ?? ''}
          options={['', ...names]}
          words={n => (n ? circleName(n, locale) : choose)}
          onChange={n => onSelect(n || null)}
        />
        {now && <span className="text-sm tabular-nums text-graphite">{pt ? `${num(now.seats)} deputados` : `${num(now.seats)} seats`}</span>}
      </div>

      <p aria-live="polite" className="sr-only">{settledSummary}</p>
      <div>
        {now && before ? (
          <CircleFigures now={now} before={before} locale={locale} />
        ) : (
          <div className="pt-2 text-sm">
            <p className="text-graphite">
              {changed.length === 0
                ? (pt ? 'Escolhe um círculo no mapa ou acima para ver os votos e o último mandato.' : 'Pick a district on the map or above to see its votes and last seat.')
                : (pt ? 'Escolhe um círculo no mapa ou na lista para ver os votos e o último mandato.' : 'Pick a district on the map or in the list to see its votes and last seat.')}
            </p>
            {changed.length === 0 ? (
              <>
                <p className="mt-2 font-semibold text-ink">{pt ? 'Onde mudam os deputados' : 'Where seats change'}</p>
                <p className="text-graphite">{pt ? 'Nenhum deputado muda face a 2025.' : 'No seat changes from 2025.'}</p>
              </>
            ) : (
              <>
                {/* On a phone the list folds, so the controls stay near the map. */}
                <Disclosure
                  className="mt-1 lg:hidden"
                  summary={pt
                    ? `Onde mudam os deputados (${num(changed.length)} ${changed.length === 1 ? 'círculo' : 'círculos'})`
                    : `Where seats change (${num(changed.length)} ${changed.length === 1 ? 'district' : 'districts'})`}
                >
                  {changeList}
                </Disclosure>
                <div className="mt-2 hidden lg:block">
                  <p className="font-semibold text-ink">{pt ? 'Onde mudam os deputados' : 'Where seats change'}</p>
                  {changeList}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** One circle in a sentence: "Lisboa, 48 mandatos: AD 15, PS 12 (−1), Chega 11 (+1)… Último mandato: Chega; a seguir, PS, a 1 234 votos." */
function circleSummary(now: CircleResult, before: CircleResult, locale: Locale): string {
  const pt = locale === 'pt';
  const num = (v: number) => formatElectionNumber(v, locale);
  const signed = (v: number) => formatSignedNumber(v, locale);
  const lists = Object.keys(now.won).sort((a, b) => (now.won[b] ?? 0) - (now.won[a] ?? 0));
  const seats = lists.map(p => {
    const d = (now.won[p] ?? 0) - (before.won[p] ?? 0);
    return `${listName(p, locale)} ${num(now.won[p])}${d ? ` (${signed(d)})` : ''}`;
  });
  const lost = circleChanges(now, before).filter(x => !now.won[x.list]).map(x => `${listName(x.list, locale)} 0 (${signed(x.d)})`);
  const head = `${circleName(now.name, locale)}, ${num(now.seats)} ${pt ? 'deputados' : 'seats'}, ${[...seats, ...lost].join(', ')}.`;
  if (now.fixed) return `${head} ${pt ? 'Como em 2025.' : 'As in 2025.'}`;
  const r = now.lastSeat.runnerUp;
  const last = pt
    ? `O último mandato vai para ${withArticle(now.lastSeat.list)}${r ? `. ${capitalised(withArticle(r.list))} precisaria de mais ${num(r.votes)} ${r.votes === 1 ? 'voto' : 'votos'}` : ''}.`
    : `The last seat goes to ${listName(now.lastSeat.list, locale)}${r ? `. ${listName(r.list, locale)} would need ${num(r.votes)} more ${r.votes === 1 ? 'vote' : 'votes'}` : ''}.`;
  return `${head} ${last}`;
}

function CircleFigures({ now, before, locale }: { now: CircleResult; before: CircleResult; locale: Locale }) {
  const pt = locale === 'pt';
  const pct = (v: number) => formatElectionPercent(v, locale);
  const num = (v: number) => formatElectionNumber(v, locale);
  const signed = (v: number) => formatSignedNumber(v, locale);
  const total = (c: CircleResult) => Object.values(c.votes).reduce((a, b) => a + b, 0) || 1;
  const tNow = total(now);
  const tBefore = total(before);
  const runner = now.lastSeat.runnerUp;
  // The lists that hold a seat here, now or in 2025, and the next one in line for the last seat.
  const lists = Array.from(new Set([
    ...Object.keys(now.won), ...Object.keys(before.won), ...(runner ? [runner.list] : []),
  ])).sort((a, b) => (now.votes[b] ?? 0) - (now.votes[a] ?? 0));
  const changes = circleChanges(now, before);

  return (
    <div className="pt-1">
      <table className="w-full border-collapse text-sm tabular-nums">
        <caption className="sr-only">
          {pt ? `${now.name}, votos e deputados neste cenário e em 2025` : `${circleName(now.name, locale)}, votes and seats in this scenario and in 2025`}
        </caption>
        <thead>
          <tr className="border-b border-grid text-xs font-semibold text-graphite">
            <th scope="col" className="py-1 pr-2 text-left">{pt ? 'Lista' : 'List'}</th>
            <th scope="col" className="px-2 py-1 text-right">%</th>
            <th scope="col" className="px-2 py-1 text-right">2025</th>
            <th scope="col" className="py-1 pl-2 text-right">{pt ? 'Deputados' : 'Seats'}</th>
          </tr>
        </thead>
        <tbody>
          {lists.map(list => {
            const s = now.won[list] ?? 0;
            const d = s - (before.won[list] ?? 0);
            return (
              <tr key={list} className="border-b border-grid">
                <th scope="row" className="py-1 pr-2 text-left font-semibold text-ink">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0" style={{ backgroundColor: listColor(list) }} />
                    {listName(list, locale)}
                  </span>
                </th>
                <td className="px-2 py-1 text-right text-ink">{pct((now.votes[list] ?? 0) / tNow)}</td>
                <td className="px-2 py-1 text-right text-graphite">{pct((before.votes[list] ?? 0) / tBefore)}</td>
                <td className="py-1 pl-2 text-right">
                  <span className="font-bold text-ink">{num(s)}</span>
                  {d !== 0 && <span className="ml-1 text-sm font-semibold text-ink">{signed(d)}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-sm text-ink">
        {now.fixed
          ? (pt ? 'Como em 2025. O simulador não muda a emigração.' : 'As in 2025. The simulator does not change emigration districts.')
          : (
            <>
              <span className="font-semibold">
                {pt
                  ? `O último mandato vai para ${withArticle(now.lastSeat.list)}`
                  : `The last seat goes to ${listName(now.lastSeat.list, locale)}`}
              </span>
              {runner
                ? (pt
                  ? `. ${capitalised(withArticle(runner.list))} precisaria de mais ${num(runner.votes)} ${runner.votes === 1 ? 'voto' : 'votos'}.`
                  : `. ${listName(runner.list, locale)} would need ${num(runner.votes)} more ${runner.votes === 1 ? 'vote' : 'votes'}.`)
                : '.'}
            </>
          )}
      </p>
      {!now.fixed && (
        <p className="mt-1 text-sm text-graphite">
          {changes.length
            ? `${pt ? 'Face a 2025' : 'Against 2025'}, ${changes.map(x => `${listName(x.list, locale)} ${signed(x.d)}`).join(', ')}.`
            : (pt ? 'Os mesmos deputados que em 2025.' : 'The same seats as in 2025.')}
        </p>
      )}
    </div>
  );
}
