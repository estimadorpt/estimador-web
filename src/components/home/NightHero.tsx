'use client';

import { Action } from '@/components/brand/Action';
import { MarkLoading } from '@/components/brand/MarkLoading';
import { Needle } from '@/components/night/Needle';
import { useLiveNight } from '@/components/night/useLiveNight';
import { liveAge, liveTitle, needlePairs, needleReading } from '@/lib/election-night';
import type { NowcastLocale } from '@/lib/nowcast-copy';

/**
 * The homepage's lead on an election's two days: what the projection says at this moment, with its needle.
 * Until the last polls close it says only when the projection opens.
 */
export function NightHero({ locale }: { locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const live = useLiveNight();
  const { night, lost } = live;
  const age = liveAge(live, locale);
  const moment = night?.moments.at(-1);
  const pair = night && needlePairs(night.moments).at(-1);
  return (
    <section aria-labelledby="home-night" className="min-w-0 min-[900px]:grid min-[900px]:grid-cols-2 min-[900px]:items-center min-[900px]:gap-x-10">
      <div>
        <p className="mb-1 text-base font-semibold leading-5 text-ink">{pt ? 'Noite eleitoral' : 'Election night'}</p>
        <h1 id="home-night" className="text-balance text-2xl">{night ? liveTitle(night, locale) : pt ? 'Noite eleitoral em direto' : 'Election night, live'}</h1>
        {age && <p className="mt-2 text-sm text-graphite">{age}</p>}
        <div className="mt-4">
          <Action href="/eleicoes/noite-eleitoral" locale={locale} arrow>{moment ? (pt ? 'Ver a noite toda' : 'See the whole night') : pt ? 'Rever as noites anteriores' : 'Replay earlier nights'}</Action>
        </div>
      </div>
      {moment && pair && (
        <div className="mt-6 min-[900px]:mt-0">
          <Needle reading={needleReading(moment, pair, 'votes')} pair={pair} result={null} view="votes" replay={night} scene={pair.join()} locale={locale} />
        </div>
      )}
      {!night && !lost && <div className="mt-6 flex min-h-[22rem] items-center justify-center min-[900px]:mt-0"><MarkLoading height={24} /></div>}
    </section>
  );
}
