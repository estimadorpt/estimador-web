'use client';

import { useEffect, useState } from 'react';
import { Link } from '@/i18n/routing';
import { ClockSwitch } from '@/components/football/ClockSwitch';
import { readStoredClub, resolveInitialClub, writeStoredClub } from '@/components/football/club-preference';
import { TextLink } from '@/components/brand/TextLink';
import { formatPercent } from '@/lib/football-format';
import { kickoffSteps } from '@/lib/football-status';
import type { HomeClub, HomeGame, HomeLiga } from '@/lib/home-liga';
import { SeasonLines } from './SeasonLines';
import { HOME_BLOCK, HOME_LABEL } from './block';

const HUB = '/desporto/liga';

/**
 * The Liga as one line per club, matchday by matchday: the title contenders, or the race
 * the reader's club is in (the title, going down, a top-half finish). The club is kept on
 * the reader's device; every sentence was written at build time (`homeLiga`).
 */
export function LigaBlock({ locale, liga }: { locale: string; liga: HomeLiga }) {
  const pt = locale !== 'en';
  const [slug, setSlug] = useState('');
  useEffect(() => {
    const stored = resolveInitialClub(null, readStoredClub(), liga.clubs.map(c => c.slug));
    if (stored) setSlug(stored);
  }, [liga.clubs]);

  const bySlug = (s: string) => liga.clubs.find(c => c.slug === s);
  const club = bySlug(slug);
  const shown = club ?? bySlug(liga.leaders[0])!;
  const contenders = liga.leaders.map(s => bySlug(s)!);
  const drawn = !club ? contenders
    : club.race !== 'title' ? [club]
    : contenders.includes(club) ? contenders : [...contenders, club];
  const race = {
    title: pt ? 'Hipóteses de ser campeão, jornada a jornada' : 'Chance of the title, matchday by matchday',
    relegation: pt ? 'Hipóteses de descer, jornada a jornada' : 'Chance of going down, matchday by matchday',
    half: pt ? 'Hipóteses de acabar na primeira metade, jornada a jornada' : 'Chance of a top-half finish, matchday by matchday',
  }[shown.race];
  const describe = (c: HomeClub) => (pt ? `${c.name}, ${c.now} agora` : `${c.name}, ${c.now} now`);
  const game = club ? club.game : liga.game;

  return (
    <section aria-labelledby="home-liga" className={`${HOME_BLOCK} max-[899.98px]:grid-cols-[minmax(0,1fr)_132px] max-[899.98px]:gap-x-3 max-[899.98px]:[&>*:nth-child(n+3)]:col-span-2`}>
      {/* The picker sits beside the title on a phone, and under it with its label, level with
          the parish search, once the blocks are side by side. */}
      <div>
        <p className={HOME_LABEL}>Liga Portugal</p>
        <h2 id="home-liga" className="text-balance text-[23px] leading-[1.12] min-[900px]:text-[25px]">{shown.title}</h2>
      </div>
      <div className="min-[900px]:mt-3">
        <label htmlFor="home-club" className="mb-1.5 block text-sm font-semibold text-ink max-[899.98px]:sr-only">{pt ? 'Escolhe o teu clube' : 'Pick your club'}</label>
        <select
          id="home-club"
          value={slug}
          onChange={event => { setSlug(event.target.value); writeStoredClub(event.target.value || null); }}
          className="h-11 w-full border border-ink bg-paper px-2.5 text-[16px] text-ink min-[900px]:h-12 min-[900px]:text-[15px]"
        >
          <option value="">{pt ? 'O teu clube' : 'Your club'}</option>
          {liga.clubs.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      <SeasonLines
        lines={drawn.map(c => ({ name: c.name, colour: c.colour, series: c.series, now: c.now, quiet: Boolean(club) && c !== club }))}
        matchdays={liga.matchdays}
        label={`${race}: ${drawn.map(describe).join('; ')}`}
        locale={locale}
        printed={p => formatPercent(p, locale)}
      />
      <div>
        <p className="mt-2 text-[14px] leading-[19px] text-graphite">{shown.note}</p>
        {game && <NextGame key={game.slug} game={game} locale={locale} />}
      </div>
      <p className="mt-1">
        <TextLink href={club ? `${HUB}/${club.slug}` : HUB} locale={locale} className="text-[15px]">
          {club ? club.link : pt ? 'Ver todas as previsões da Liga' : 'See every Liga forecast'}
        </TextLink>
      </p>
    </section>
  );
}

function NextGame({ game, locale }: { game: HomeGame; locale: string }) {
  const pt = locale !== 'en';
  const started = pt ? 'O jogo já começou.' : 'The game has started.';
  const played = pt ? 'O jogo já acabou; a próxima previsão conta com ele.' : 'The game is over; the next forecast will count it.';
  return (
    <p className="mt-2 border-t border-rule pt-2 text-[15px] leading-[21px] text-ink">
      <Link href={`${HUB}/jogo/${game.slug}`} locale={locale} className="font-semibold underline decoration-ink/40 underline-offset-4 hover:decoration-ink">{game.label}</Link>, {game.when}.{' '}
      <ClockSwitch initial={game.stake} steps={kickoffSteps(game.kickoff, game.confirmed, started, played)} />
    </p>
  );
}
