'use client';

import { PageHero } from '@/components/PageHero';
import { liveTitle } from '@/lib/election-night';
import { formatElectionLongDate } from '@/lib/election-display';
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { useLiveNight } from './useLiveNight';

/** The page's opening while a night is under way: the title says what the projection says now. */
export function LiveHero({ back, lede, locale }: { back: string; lede: string; locale: NowcastLocale }) {
  const pt = locale === 'pt';
  const { night } = useLiveNight();
  const date = night && formatElectionLongDate(night.election, locale);
  return (
    <PageHero
      compact
      back={{ href: '/eleicoes/arquivo', label: back, locale }}
      eyebrow={pt ? 'Noite eleitoral' : 'Election night'}
      title={night ? liveTitle(night, locale) : pt ? 'Noite eleitoral em direto' : 'Election night, live'}
      lede={lede}
      meta={<span className="min-h-5">{date && (pt ? `Legislativas de ${date}.` : `Parliamentary election of ${date}.`)}</span>}
    />
  );
}
