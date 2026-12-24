'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChoiceGroup } from '@/components/brand/Choice';
import { ProbBar } from '@/components/instrument';
import { countedText, firstSentence, onNight, type NightReplay as Replay } from '@/lib/election-night';
import { formatElectionNumber } from '@/lib/election-display';
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { NightChart } from './NightChart';
import { NightTable, type NightView } from './NightTable';
import { SurpriseMap } from './SurpriseMap';

/** The slider's track in steps, so the thumb sits where the chart puts that moment. */
const TRACK = 1000;
/** How long the night stays on each moment when it plays by itself. */
const STEP_MS = 850;
const TICKS = [0, 0.01, 0.05, 0.1, 0.25, 0.5, 1];

/**
 * One election night, from the first parish to the last. The reader moves through it with a slider or
 * lets it play; the table, the chart, the map and what is still out follow the same moment.
 */
export function NightReplay({ replay, start, locale, children }: { replay: Replay; start: number; locale: NowcastLocale; /** What stands under "large parishes report last", beside the map. */ children?: ReactNode }) {
  const pt = locale === 'pt';
  const { moments } = replay;
  const [i, setI] = useState(() => Math.max(0, moments.findIndex(m => m.at === start)));
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<NightView>('votes');
  const slider = useRef<HTMLInputElement>(null);
  const moment = moments[i];
  const last = moments.length - 1;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setI(now => Math.min(last, now + 1)), STEP_MS);
    return () => clearInterval(timer);
  }, [playing, last]);
  useEffect(() => { if (i === last) setPlaying(false); }, [i, last]);

  const goTo = useCallback((position: number) => {
    const at = position / TRACK;
    let best = 0;
    moments.forEach((m, k) => { if (Math.abs(onNight(m.at) - at) < Math.abs(onNight(moments[best].at) - at)) best = k; });
    setPlaying(false);
    setI(best);
  }, [moments]);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 } as Record<string, number>)[event.key];
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? last : step == null ? null : Math.min(last, Math.max(0, i + step));
    if (target == null) return;
    event.preventDefault();
    setPlaying(false);
    setI(target);
  };
  const play = () => {
    if (playing) { setPlaying(false); return; }
    if (i === last) setI(0);
    setPlaying(true);
  };

  const n = (v: number) => formatElectionNumber(v, locale);
  const counted = countedText(moment.at, locale);
  const parishes = pt ? `${n(moment.parishes)} das ${n(replay.parishes)} freguesias` : `${n(moment.parishes)} of ${n(replay.parishes)} parishes`;
  const words = moment.at === 0 ? (pt ? 'Antes da contagem' : 'Before the count') : pt ? `${counted} dos votos contados` : `${counted} of the votes counted`;
  const sizeName = (from: number, to: number | null) => (to == null
    ? pt ? `Mais de ${n(from)} inscritos` : `Over ${n(from)} voters`
    : from === 0 ? (pt ? `Até ${n(to)} inscritos` : `Up to ${n(to)} voters`) : pt ? `De ${n(from)} a ${n(to)}` : `${n(from)} to ${n(to)}`);

  return (
    <div>
      <div className="sticky top-[60px] z-20 -mx-4 border-b border-rule bg-paper px-4 pt-3">
        <div className="flex min-h-11 items-center justify-between gap-x-4">
          <p className="min-w-0 leading-5 text-ink"><span className="fig text-lg font-bold">{words}</span><span className="text-sm text-graphite max-sm:block sm:ml-2.5">{moment.at === 0 ? (pt ? 'só com as sondagens' : 'polls only') : parishes}</span></p>
          <button type="button" onClick={play} className="min-h-11 shrink-0 border border-ink bg-ink px-4 text-sm font-semibold leading-none text-paper hover:bg-ink-dark">
            {playing ? (pt ? 'Parar' : 'Stop') : pt ? 'Ver a noite' : 'Play the night'}
          </button>
        </div>
        <input
          ref={slider}
          type="range"
          min={0}
          max={TRACK}
          step={1}
          value={Math.round(onNight(moment.at) * TRACK)}
          onChange={event => goTo(Number(event.target.value))}
          onKeyDown={onKeyDown}
          aria-label={pt ? 'Votos contados' : 'Votes counted'}
          aria-valuetext={`${words}, ${parishes}`}
          className="square-range"
        />
        <div className="relative -mt-2.5 mx-2.5 h-6 text-xs tabular-nums text-graphite" aria-hidden="true">
          {TICKS.map(t => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: `${onNight(t) * 100}%` }}>{n(t * 100)}{t === 1 ? '%' : ''}</span>
          ))}
        </div>
      </div>

      <div className="mt-6 grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
        <section aria-labelledby="noite-projecao" className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <h2 id="noite-projecao" className="text-xl text-ink">{pt ? 'A contagem e a projeção' : 'The count and the projection'}</h2>
            <ChoiceGroup<NightView>
              label={pt ? 'O que mostrar' : 'What to show'}
              value={view}
              onChange={setView}
              options={[{ value: 'votes', label: pt ? 'Votos' : 'Votes' }, { value: 'seats', label: pt ? 'Deputados' : 'Seats' }]}
            />
          </div>
          <NightTable moment={moment} result={replay.result} view={view} locale={locale} />
          <p className="mt-3 min-h-12 text-base text-ink">{firstSentence(moment, locale)}</p>
        </section>
        <section aria-labelledby="noite-grafico" className="min-w-0">
          <h2 id="noite-grafico" className="text-xl text-ink">{view === 'votes' ? (pt ? 'A noite em votos' : 'The night in votes') : pt ? 'A noite em deputados' : 'The night in seats'}</h2>
          <NightChart replay={replay} now={i} view={view} ticks={TICKS} locale={locale} />
        </section>
      </div>

      <div className="mt-12 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <SurpriseMap counted={moment.parishes} total={replay.parishes} locale={locale} />
        <div className="grid min-w-0 gap-y-10">
        <section aria-labelledby="noite-tamanho" className="min-w-0 border-t border-ink pt-3">
          <h2 id="noite-tamanho" className="text-xl text-ink">{pt ? 'As freguesias grandes chegam no fim' : 'Large parishes report last'}</h2>
          <p className="mt-1 text-sm text-graphite">{moment.at === 0 ? (pt ? 'Freguesias já contadas, por número de inscritos.' : 'Parishes already counted, by number of voters.') : pt ? `Freguesias já contadas com ${counted} dos votos.` : `Parishes already counted with ${counted} of the votes in.`}</p>
          <table className="mt-3 w-full border-collapse border-t border-ink text-sm">
            <caption className="sr-only">{pt ? 'Freguesias contadas por tamanho.' : 'Parishes counted, by size.'}</caption>
            <tbody>
              {moment.sizes.map(s => (
                <tr key={s.from} className="border-b border-grid">
                  <th scope="row" className="py-2.5 pr-2 text-left font-normal text-ink">{sizeName(s.from, s.to)}</th>
                  <td className="whitespace-nowrap py-2.5 text-right tabular-nums text-ink">{pt ? `${n(s.counted)} de ${n(s.parishes)}` : `${n(s.counted)} of ${n(s.parishes)}`}</td>
                  <td className="w-[118px] py-2.5 pl-3"><ProbBar p={s.counted / s.parishes} width={104} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-base text-ink">
            {pt
              ? 'As aldeias acabam de contar mais cedo. Dão mais votos à AD do que as cidades e menos à IL e ao Livre, por isso a contagem começa longe do resultado. E uma surpresa nas aldeias diz pouco sobre as cidades: a projeção conta com isso.'
              : 'Villages finish counting sooner. They give AD more votes than the cities do, and IL and Livre fewer, so the count starts far from the result. And a surprise in the villages says little about the cities, which the projection takes into account.'}
          </p>
        </section>
        {children}
        </div>
      </div>
    </div>
  );
}
