import { IntervalBand, Ruler } from '@/components/instrument';
import { formatElectionLongDate, formatElectionNumber } from '@/lib/election-display';
import { isInside, recordCount, recordTitle, type PastForecast } from '@/lib/forecast-record';
import { partyName, type NowcastLocale } from '@/lib/nowcast-copy';

const SCALES: Record<PastForecast['id'], { min: number; max: number; minor: number; major: number; labels: number[]; reference?: number }> = {
  'parliamentary-2025': { min: 0, max: 100, minor: 10, major: 50, labels: [0, 50, 100] },
  'presidential-2026-first': { min: 0, max: 35, minor: 5, major: 10, labels: [0, 10, 20, 30] },
  'presidential-2026-second': { min: 0, max: 100, minor: 10, major: 50, labels: [0, 50, 100], reference: 50 },
};
/** A band under this many seats is too short to read on a ruler of a hundred. */
const DRAWN_FROM_SEATS = 20;

/**
 * What each archived forecast said beside what happened: the figure, its 90% margin with the result as
 * a black square, and the result as the official count prints it. A result outside its margin says so.
 */
export function ForecastRecord({ id, forecasts, locale }: { id: string; forecasts: readonly PastForecast[]; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const { inside: held, total, expected } = recordCount(forecasts);
  // The presidential first round had a model of its own, so its misses say nothing about the seats'.
  const first = forecasts.filter(f => f.id === 'presidential-2026-first').flatMap(f => f.rows).filter(r => !isInside(r)).length;
  const day = (iso: string) => formatElectionLongDate(iso, locale);
  const names: Record<PastForecast['id'], string> = {
    'parliamentary-2025': pt ? 'Deputados nas legislativas de 2025' : 'Seats in the 2025 parliamentary election',
    'presidential-2026-first': pt ? '1.ª volta das presidenciais de 2026' : 'First round of the 2026 presidential election',
    'presidential-2026-second': pt ? '2.ª volta das presidenciais de 2026' : 'Second round of the 2026 presidential election',
  };
  const count = (f: PastForecast) => {
    if (f.independent < f.rows.length) return pt ? 'As duas percentagens somam 100% e contam como um só resultado.' : 'The two vote shares add up to 100% and count as one result.';
    const inside = f.rows.filter(isInside).length;
    return pt ? `${inside} dos ${f.rows.length} resultados ficaram dentro das margens.` : `${inside} of the ${f.rows.length} results fell within their margins.`;
  };
  const block = (f: PastForecast) => {
    const { reference, ...scale } = SCALES[f.id];
    const seats = f.unit === 'seats';
    const figure = (v: number) => (seats ? formatElectionNumber(v, locale) : formatElectionNumber(v, locale, 1));
    const unit = seats ? '' : '%';
    return (
      <div key={f.id}>
        <h3 className="text-lg text-ink">{names[f.id]}</h3>
        <p className="mt-1 text-sm text-graphite">
          {pt ? `Previsão de ${day(f.cutoff)}, votação a ${day(f.date)}.` : `Forecast from ${day(f.cutoff)}, vote on ${day(f.date)}.`} {count(f)}
        </p>
        <table className="mt-3 w-full table-fixed border-collapse text-sm">
          <caption className="sr-only">
            {pt ? `${names[f.id]}, com a nossa previsão, a margem de 90% e o resultado oficial.` : `${names[f.id]}, with our forecast, the 90% margin and the official result.`}
          </caption>
          <colgroup><col className="w-[8.4rem] sm:w-[11rem]" /><col className="w-[3.2rem]" /><col /><col className="w-[4rem]" /></colgroup>
          <thead>
            <tr className="border-b border-ink align-bottom text-xs leading-[14px] text-graphite">
              <th scope="col" className="pb-1 text-left font-normal"><span className="sr-only">{seats ? (pt ? 'Partido' : 'Party') : (pt ? 'Candidato' : 'Candidate')}</span></th>
              <th scope="col" className="pb-1 text-right font-normal">{pt ? 'Previsão' : 'Forecast'}</th>
              <th scope="col" className="pb-1 pl-3 font-normal"><span className="sr-only">{pt ? 'Margem de 90%' : '90% margin'}</span><span aria-hidden="true"><Ruler {...scale} /></span></th>
              <th scope="col" className="pb-1 text-right font-normal">{pt ? 'Resultado' : 'Result'}</th>
            </tr>
          </thead>
          <tbody>
            {f.rows.map(r => (
              <tr key={r.name} className="border-b border-grid">
                <th scope="row" className="py-2 text-left font-semibold leading-[18px] text-ink">
                  <span className="flex items-baseline gap-1.5"><i aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0" style={{ background: r.color }} />{seats ? partyName(r.name) : r.name}</span>
                </th>
                <td className="text-right font-display text-base font-bold tabular-nums text-ink">{figure(r.forecast)}{unit}</td>
                <td className="pl-3">
                  {(!seats || r.forecast >= DRAWN_FROM_SEATS) && <IntervalBand lo={r.low} md={r.forecast} hi={r.high} result={r.result} reference={reference} min={scale.min} max={scale.max} />}
                  <span className="block text-xs leading-4 tabular-nums text-graphite">{pt ? `${figure(r.low)} a ${figure(r.high)}` : `${figure(r.low)} to ${figure(r.high)}`}</span>
                </td>
                <td className="text-right tabular-nums text-ink">
                  {/* The official count prints two decimals. */}
                  <span className="block font-display text-base font-bold leading-5">{formatElectionNumber(r.result, locale, seats ? 0 : 2)}{unit}</span>
                  {!isInside(r) && <span className="block text-xs font-semibold leading-4">{pt ? 'fora' : 'outside'}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="section-head text-xl">{recordTitle(forecasts, locale)}</h2>
      <p className="mt-2 max-w-3xl text-base leading-[25px] text-ink">
        {pt
          ? `Com margens de 90%, seriam de esperar cerca de ${expected}. Dos ${total - held} que ficaram fora da margem, ${first} são da 1.ª volta das presidenciais, prevista com outro modelo. O modelo das legislativas de 2025 não deixava folga para um novo erro das sondagens. O modelo da estimativa atual já tem isso em conta, pelo que as suas margens são mais largas.`
          : `With 90% margins, we would expect about ${expected}. Of the ${total - held} outside the margin, ${first} are from the first round of the presidential election, which we forecast with a different model. The 2025 parliamentary model left no room for a new polling error. The model behind today’s estimate allows for one, so its margins are wider.`}
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-graphite">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-7"><IntervalBand lo={2} md={5} hi={8} min={0} max={10} className="!min-w-0" /></span>{pt ? 'margem de 90%' : '90% margin'}</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-2.5 w-2.5 bg-ink" />{pt ? 'resultado' : 'result'}</span>
      </p>
      <div className="mt-5 grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <div>{forecasts.filter(f => f.unit === 'seats').map(block)}</div>
        <div className="space-y-8">{forecasts.filter(f => f.unit === 'votes').map(block)}</div>
      </div>
      <p className="mt-4 max-w-3xl text-xs leading-[19px] text-graphite">
        {pt
          ? 'Previsões arquivadas do estimador.pt e resultados oficiais (SGMAI), em percentagem dos votos válidos nas presidenciais. O JPP, que elegeu 1 deputado em 2025, não estava no modelo.'
          : 'Archived estimador.pt forecasts and official results (SGMAI), as a percentage of the valid vote for the presidential rounds. JPP, which won 1 seat in 2025, was not in the model.'}
      </p>
    </section>
  );
}
