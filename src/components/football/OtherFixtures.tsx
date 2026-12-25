'use client';

import { Link } from '@/i18n/routing';
import { ClockSwitch } from '@/components/football/ClockSwitch';
import { kickoffSteps } from '@/lib/football-status';

/** A game still to play, in the words the match page wrote for it. */
export interface OtherFixture {
  slug: string;
  game: string;
  /** Its Lisbon date and time, or its round while there is none. */
  when: string;
  /** Follows the time of a postponed game. */
  note?: string;
  kickoff: string | null;
  confirmed: boolean;
  odds?: string;
}

/**
 * The other games still to play, under a match page's own; each says when it started and was played
 * by the reader's clock. A client component on purpose: every match of the season keeps its page, and
 * as a view the list travels as a line of words a game instead of its markup (`payload-views.test.ts`).
 */
export function OtherFixtures({ fixtures, started, played, locale }: {
  fixtures: OtherFixture[];
  /** What a game says from its kickoff, and once it is over. */
  started: string;
  played: string;
  locale: string;
}) {
  return (
    <ol className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
      {fixtures.map(f => (
        <li key={f.slug}>
          <Link
            href={`/desporto/liga/jogo/${f.slug}`}
            locale={locale}
            className="block h-full border-t border-rule py-2.5 transition-colors duration-150 hover:bg-field"
          >
            <span className="block text-xs font-semibold tabular-nums text-stone-500">
              <ClockSwitch initial={f.when} steps={kickoffSteps(f.kickoff, f.confirmed, started, played)} />
              {f.note}
            </span>
            <span className="block text-sm font-semibold text-ink">{f.game}</span>
            {f.odds && <span className="block text-xs tabular-nums text-stone-600">{f.odds}</span>}
          </Link>
        </li>
      ))}
    </ol>
  );
}
