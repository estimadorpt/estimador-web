'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Action } from '@/components/brand/Action';
import { ChoiceGroup } from '@/components/brand/Choice';
import { MarkLoading } from '@/components/brand/MarkLoading';
import { ProbBar } from '@/components/instrument';
import { LIVE_NIGHT_URL } from '@/lib/config/live-night';
import { countedText, firstSentence, heldSentence, isLive, lisbonTime, needlePairs, needleReading, nightClock, nightParishesUrl, nightUrl, onNight, type NightReplay as Replay, type NightView } from '@/lib/election-night';
import { formatElectionLongDate, formatElectionNumber } from '@/lib/election-display';
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { Chances } from './Chances';
import { Needle } from './Needle';
import { NightChart } from './NightChart';
import { NightTable } from './NightTable';
import { SurpriseMap } from './SurpriseMap';
import { useLiveNight } from './useLiveNight';

/** The slider's track in steps, so the thumb sits where the chart puts that moment. */
const TRACK = 1000;
/** How long the night stays on each moment when it plays by itself. */
const STEP_MS = 800;
const TICKS = [0, 0.1, 0.25, 0.5, 0.75, 1];
const BLOCK = 'min-w-0 border-t border-ink pt-3';
const LIVE = 'live';
const LIVE_MAP = { places: `${LIVE_NIGHT_URL}/live-map.json`, figures: `${LIVE_NIGHT_URL}/live-parishes.json` };

/**
 * Election nights, from the first parishes to the last. The reader picks a night and moves through it with
 * a slider or lets it play; the needle, the chances, the table, the chart, the map and what is still out
 * follow the same moment. A night under way comes first and stays on its latest moment as parishes come in,
 * until the reader goes back to an earlier one.
 */
export function NightReplay({ years, first, start, locale, record, method }: {
  /** The nights on offer; the first one's file comes with the page, the others are fetched when chosen. */
  years: readonly number[];
  first: Replay;
  start: number;
  locale: NowcastLocale;
  /** How past nights went, beside the chart, and how it is made, beside the map. */
  record: ReactNode;
  method: ReactNode;
}) {
  const pt = locale === 'pt';
  /** The night the reader picked; until then a live night, when there is one, and the first of the past ones. */
  const [picked, setPicked] = useState<string | null>(null);
  const [nights, setNights] = useState<Record<string, Replay>>({ [years[0]]: first });
  const [failed, setFailed] = useState<string | null>(null);
  /** The moment shown; null is the latest, which a live night stays on. */
  const [i, setI] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<NightView>('votes');
  const { night: tonight, lost } = useLiveNight();
  const started = tonight != null && tonight.moments.length > 0;
  // Until a chosen night arrives, the one on the page stays.
  const wanted = picked ?? (started ? LIVE : String(years[0]));
  const shown = wanted === LIVE && !started ? String(years[0]) : wanted;
  const live = shown === LIVE;
  const replay: Replay = live ? tonight : nights[shown];
  const { moments } = replay;
  const last = moments.length - 1;
  const opening = live ? last : Math.max(0, picked ? moments.findIndex(m => m.at > 0) : moments.findIndex(m => m.at === start));
  const now = Math.min(i ?? opening, last);
  const moment = moments[now];
  const pairs = useMemo(() => needlePairs(moments), [moments]);
  const following = live && i == null;

  /** The night asked for last: a slower answer to an earlier choice does not take its place. */
  const asked = useRef('');
  const choose = (chosen: string) => {
    asked.current = chosen;
    const open = () => { if (asked.current === chosen) { setPicked(chosen); setPlaying(false); setI(null); } };
    setFailed(null);
    if (chosen === LIVE || nights[chosen]) { open(); return; }
    fetch(nightUrl(Number(chosen)))
      .then(response => (response.ok ? (response.json() as Promise<Replay>) : Promise.reject(new Error(String(response.status)))))
      .then(night => { setNights(have => ({ ...have, [chosen]: night })); open(); })
      .catch(() => { if (asked.current === chosen) setFailed(chosen); });
  };

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setI(k => Math.min(last, k + 1)), STEP_MS);
    return () => clearInterval(timer);
  }, [playing, last]);
  // The end of a played night, and the live one's latest moment once the reader reaches it.
  useEffect(() => { if (i != null && i >= last) { setPlaying(false); if (live) setI(null); } }, [i, last, live]);

  const goTo = useCallback((position: number) => {
    const at = position / TRACK;
    let best = 0;
    moments.forEach((m, k) => { if (Math.abs(onNight(m.at) - at) < Math.abs(onNight(moments[best].at) - at)) best = k; });
    setPlaying(false);
    setI(best);
  }, [moments]);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 } as Record<string, number>)[event.key];
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? last : step == null ? null : Math.min(last, Math.max(0, now + step));
    if (target == null) return;
    event.preventDefault();
    setPlaying(false);
    setI(target);
  };
  const play = () => {
    if (playing) { setPlaying(false); return; }
    if (live && !following) { setI(null); return; }
    setI(now === last ? 0 : now);
    setPlaying(true);
  };
  const action = playing ? (pt ? 'Parar' : 'Stop')
    : !live ? (pt ? 'Ver a noite' : 'Play the night')
    : following ? (pt ? 'Rever a noite' : 'Replay the night') : pt ? 'Voltar ao direto' : 'Back to live';

  const n = (v: number) => formatElectionNumber(v, locale);
  const counted = countedText(moment.at, locale);
  const clock = nightClock(moment, locale);
  const parishes = pt ? `${n(moment.parishes)} das ${n(replay.parishes)} freguesias` : `${n(moment.parishes)} of ${n(replay.parishes)} parishes`;
  const words = moment.at === 0 ? (pt ? 'Antes da contagem' : 'Before the count') : `${clock ? `${clock}, ` : ''}${pt ? `${counted} dos votos` : `${counted} of the votes`}`;
  const sizeName = (from: number, to: number | null) => (to == null
    ? pt ? `Mais de ${n(from)} inscritos` : `Over ${n(from)} voters`
    : from === 0 ? (pt ? `Até ${n(to)} inscritos` : `Up to ${n(to)} voters`) : pt ? `De ${n(from)} a ${n(to)}` : `${n(from)} to ${n(to)}`);
  const pair = pairs[now];
  const [left, right] = pair.map(p => (!replay.result ? 0 : view === 'votes' ? replay.result[p].share * 100 : replay.result[p].seats));
  const waiting = isLive(replay) ? heldSentence(replay, locale) : null;

  // On a live night the page waits for its first answer rather than open on another year.
  if (LIVE_NIGHT_URL && !tonight && !lost) {
    return <p role="status" className="flex min-h-[60vh] items-start gap-3 text-base text-ink"><MarkLoading height={24} />{pt ? 'A carregar a noite eleitoral.' : 'Loading the election night.'}</p>;
  }
  return (
    <div>
      {tonight && !started && (
        <p className="mb-5 max-w-2xl border-l border-ink pl-3 text-base text-ink">
          {pt
            ? `A projeção para ${formatElectionLongDate(tonight.election, locale)} começa às ${lisbonTime(tonight.opens, locale)}, hora de Lisboa. A lei proíbe publicar antes dessa hora qualquer estimativa baseada em sondagens. Até lá, podes rever as noites anteriores.`
            : `The projection for ${formatElectionLongDate(tonight.election, locale)} starts at ${lisbonTime(tonight.opens, locale)}, Lisbon time. Portuguese law forbids publishing anything based on polls before then. In the meantime, you can replay earlier nights.`}
        </p>
      )}
      {LIVE_NIGHT_URL && lost && (
        <p role="status" className="mb-5 max-w-2xl border-l border-ink pl-3 text-base text-ink">
          {tonight?.updated
            ? pt ? `Sem ligação aos resultados. Estes números são das ${lisbonTime(tonight.updated, locale)}. Voltamos a tentar de meio em meio minuto.` : `No connection to the results. These figures are from ${lisbonTime(tonight.updated, locale)}. We try again every half minute.`
            : pt ? 'Não foi possível carregar os resultados em direto. Voltamos a tentar de meio em meio minuto.' : 'The live results did not load. We try again every half minute.'}
        </p>
      )}
      <ChoiceGroup
        label={pt ? 'Noite eleitoral' : 'Election night'}
        value={shown}
        onChange={choose}
        options={[...(started ? [{ value: LIVE, label: pt ? 'Em direto' : 'Live' }] : []), ...years.map(y => ({ value: String(y), label: String(y) }))]}
      />
      <p role="status" className={failed ? 'mt-2 text-sm text-ink' : 'sr-only'}>{failed ? (pt ? `Não foi possível carregar a noite de ${failed}. Tenta outra vez.` : `The ${failed} election night did not load. Try again.`) : ''}</p>
      <div className="sticky top-[60px] z-20 -mx-4 mt-4 border-b border-rule bg-paper px-4 pt-3">
        <div className="flex min-h-11 items-center justify-between gap-x-4">
          <p className="min-w-0 leading-5 text-ink"><span className="fig text-lg font-bold">{words}</span><span className="text-sm text-graphite max-sm:block sm:ml-2.5">{moment.at === 0 ? (pt ? 'apenas sondagens' : 'polls only') : parishes}</span></p>
          {last > 0 && <Action onClick={play} className="shrink-0">{action}</Action>}
        </div>
        <input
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
            <span key={t} className={`absolute ${t === 1 ? '-right-2.5' : '-translate-x-1/2'}`} style={t === 1 ? undefined : { left: `${onNight(t) * 100}%` }}>{n(t * 100)}{t === 1 ? '%' : ''}</span>
          ))}
        </div>
      </div>

      {/* On a phone: the needle, the chances, the table, what is still out. From 1024px, in two columns. */}
      <div className="mt-6 grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
        <section aria-labelledby="noite-agulha" className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <h2 id="noite-agulha" className="text-xl text-ink">{pt ? 'Quem ganha e por quanto' : 'Who wins and by how much'}</h2>
            <ChoiceGroup<NightView>
              label={pt ? 'O que mostrar' : 'What to show'}
              value={view}
              onChange={setView}
              options={[{ value: 'votes', label: pt ? 'Votos' : 'Votes' }, { value: 'seats', label: pt ? 'Deputados' : 'Seats' }]}
            />
          </div>
          <div className="mt-4">
            <Needle reading={needleReading(moment, pair, view)} pair={pair} result={replay.result ? right - left : null} view={view} replay={replay} scene={`${shown} ${pair.join()} ${view}`} locale={locale} />
          </div>
        </section>
        <section aria-labelledby="noite-hipoteses" className={`${BLOCK} lg:col-start-2 lg:row-start-2`}>
          <h2 id="noite-hipoteses" className="text-xl text-ink">{pt ? 'As hipóteses de cada partido' : 'Each party’s chances'}</h2>
          <p className="mt-1 min-h-12 text-base text-ink">{firstSentence(moment, locale, replay.names)}</p>
          <Chances moment={moment} replay={replay} locale={locale} />
        </section>
        <section aria-labelledby="noite-projecao" className="min-w-0 max-lg:border-t max-lg:border-ink max-lg:pt-3 lg:col-start-2 lg:row-start-1">
          <h2 id="noite-projecao" className="text-xl text-ink">{pt ? 'A contagem e a projeção' : 'The count and the projection'}</h2>
          <NightTable moment={moment} replay={replay} view={view} locale={locale} />
        </section>
        <section aria-labelledby="noite-tamanho" className={`${BLOCK} lg:col-start-1 lg:row-start-2`}>
          <h2 id="noite-tamanho" className="text-xl text-ink">{pt ? 'As freguesias maiores fecham por último' : 'Large parishes report last'}</h2>
          <p className="mt-1 text-sm text-graphite">{moment.at === 0 ? (pt ? 'Freguesias apuradas, por número de inscritos.' : 'Parishes counted, by number of voters.') : pt ? `Freguesias apuradas com ${counted} dos votos.` : `Parishes counted with ${counted} of the vote in.`}</p>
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
              ? 'As aldeias fecham a contagem mais cedo e não votam como as cidades. Uma surpresa nas aldeias diz pouco sobre as cidades, e a projeção tem isso em conta.'
              : 'Villages finish counting sooner and do not vote like cities. A surprise in the villages tells us little about the cities, and the projection accounts for that.'}
          </p>
          {waiting && <p className="mt-3 text-base text-ink">{waiting}</p>}
        </section>
        <section aria-labelledby="noite-grafico" className={BLOCK}>
          <h2 id="noite-grafico" className="text-xl text-ink">{view === 'votes' ? (pt ? 'Votos ao longo da noite' : 'Vote shares through the night') : pt ? 'Deputados ao longo da noite' : 'Seats through the night'}</h2>
          <NightChart replay={replay} now={now} view={view} ticks={TICKS} locale={locale} />
        </section>
        <div className="min-w-0">{record}</div>
        <SurpriseMap
          key={shown}
          files={live ? LIVE_MAP : { figures: nightParishesUrl(Number(shown)) }}
          version={isLive(replay) ? replay.updated ?? '' : shown}
          names={replay.names}
          counted={moment.units ?? moment.parishes}
          locale={locale}
        />
        <div className="grid min-w-0 gap-y-10">{method}</div>
      </div>
    </div>
  );
}
