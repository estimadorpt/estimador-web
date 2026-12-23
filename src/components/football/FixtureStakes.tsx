import { Link } from '@/i18n/routing';
import { teamWithArticle } from '@/lib/config/football';
import { kickoffSteps, matchPlayedLine, matchStartedLine } from '@/lib/football-status';
import { ClockSwitch } from './ClockSwitch';
import { formatClubPercent, type ClubOutlookEntry, type Locale } from './club-outlook';

/**
 * The three-outcome stakes card: one club's relevant season objective, its
 * dated baseline and what each result of its supported fixture would change
 * it to. Shared verbatim between the homepage football module and the club
 * page (diagnosis §4/§5 — "a stronger answer format exists in the product
 * and should be promoted/reused, not rebuilt"). Callers render their own
 * headline ("X: o que muda contra o Y?") above this; this component owns only
 * the objective/status line, the four figures and the conditional-vs-match
 * disclaimer. With `matchLink`, it ends with the way to the match page (the
 * club page, audit PUB2-04; the homepage has its own action).
 */
export function FixtureStakes({
  locale,
  entry,
  matchLink = false,
}: {
  locale: Locale;
  entry: ClubOutlookEntry;
  matchLink?: boolean;
}) {
  const pt = locale === 'pt';
  const clubFor = pt ? teamWithArticle(entry.team, 'para') : entry.label;
  const clubOf = pt ? teamWithArticle(entry.team, 'de') : entry.label;

  // After kickoff the status line stops calling the game "próximo" and dates
  // the forecast instead (audit FRESH-01), and two hours on it says the game
  // was played, not that it is under way (FR3-04).
  const statusLine = entry.fixtureStatusLabel ? (
    <ClockSwitch
      initial={entry.fixtureStatusLabel}
      steps={kickoffSteps(
        entry.fixtureKickoff,
        Boolean(entry.fixtureKickoff),
        matchStartedLine(entry.forecastTimestamp, locale),
        matchPlayedLine(entry.forecastTimestamp, locale),
      )}
    />
  ) : null;

  const linkClass = 'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink underline underline-offset-4';
  const link = matchLink && entry.matchHref ? (
    <p>
      <Link href={entry.matchHref} locale={locale} className={linkClass}>
        {pt ? 'Análise do jogo' : 'Match analysis'} <span aria-hidden="true">→</span>
      </Link>
    </p>
  ) : null;

  if (!entry.objective || entry.baseline == null) {
    // Neither the title nor relegation reaches 1% (Santa Clara, Sp. Braga):
    // the next game's own 1X2 is still worth showing (audit FA2-14).
    return (
      <div className="space-y-3">
        {statusLine && (
          <p className="text-[12px] font-semibold text-graphite">{statusLine}</p>
        )}
        {entry.matchOutcome && (
          <dl className="grid grid-cols-3 gap-x-4 gap-y-3 sm:max-w-md">
            <div>
              <dt className="text-xs text-stone-500">{pt ? 'Ganhar' : 'Win'}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-ink">{formatClubPercent(entry.matchOutcome.win, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">{pt ? 'Empatar' : 'Draw'}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-ink">{formatClubPercent(entry.matchOutcome.draw, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">{pt ? 'Perder' : 'Lose'}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-ink">{formatClubPercent(entry.matchOutcome.loss, locale)}</dd>
            </div>
          </dl>
        )}
        <p className="text-sm leading-relaxed text-stone-600">
          {entry.matchOutcome
            ? pt
              ? `Probabilidades deste jogo ${clubFor}. O título e a despromoção estão ambos abaixo de 1%.`
              : `Match probabilities for ${entry.label}. Title and relegation chances are both under 1%.`
            : pt
              ? `O título e a despromoção estão ambos abaixo de 1% ${clubFor}.`
              : `Title and relegation chances are both under 1% for ${entry.label}.`}
        </p>
        {link}
      </div>
    );
  }

  const stakesReady = entry.hasFixture && entry.win != null && entry.draw != null && entry.loss != null;

  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-graphite">
        <span>{pt ? `${entry.objectiveLabel} ${clubOf}` : `${entry.label}: ${entry.objectiveLabel?.toLowerCase()}`}</span>
        {statusLine && (
          <span className="font-medium text-graphite">{statusLine}</span>
        )}
      </p>
      {entry.postponedLabel && (
        <p className="text-xs text-stone-500">{entry.postponedLabel}</p>
      )}

      {stakesReady ? (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-stone-500">
                <ClockSwitch
                  initial={pt ? 'Agora' : 'Now'}
                  steps={entry.fixtureKickoff ? [{ at: entry.fixtureKickoff, value: pt ? 'Antes do jogo' : 'Before kickoff' }] : []}
                />
              </dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-ink">{formatClubPercent(entry.baseline, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">{pt ? 'Se ganhar' : 'If they win'}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-ink">{formatClubPercent(entry.win as number, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">{pt ? 'Se empatar' : 'If they draw'}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-ink">{formatClubPercent(entry.draw as number, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">{pt ? 'Se perder' : 'If they lose'}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-ink">{formatClubPercent(entry.loss as number, locale)}</dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-stone-500">
            {pt
              ? `Probabilidade de ${entry.objectiveLabel?.toLowerCase()} no fim da época após cada resultado.`
              : `End-of-season ${entry.objectiveLabel?.toLowerCase()} chance after each result.`}
            {entry.matchWinProbability != null && (
              <>
                {' '}
                {pt
                  ? `Probabilidade de vitória ${clubOf} neste jogo`
                  : `${entry.label} win chance for this match`}
                : <strong className="font-semibold text-stone-600">{formatClubPercent(entry.matchWinProbability, locale)}</strong>.
              </>
            )}
          </p>
        </>
      ) : entry.hasFixture ? (
        <p className="text-sm leading-relaxed text-stone-600">
          {pt
            ? `${entry.objectiveLabel} ${clubOf}: ${formatClubPercent(entry.baseline, locale)}. O efeito deste jogo não foi publicado.`
            : `${entry.label}’s ${entry.objectiveLabel?.toLowerCase()} chance is ${formatClubPercent(entry.baseline, locale)}. This match’s effect has not been published.`}
        </p>
      ) : (
        <p className="text-sm leading-relaxed text-stone-600">
          {pt
            ? `${entry.objectiveLabel} ${clubOf}: ${formatClubPercent(entry.baseline, locale)}. Não há próximo jogo nesta previsão.`
            : `${entry.label}’s ${entry.objectiveLabel?.toLowerCase()} chance is ${formatClubPercent(entry.baseline, locale)}. There is no upcoming match in this forecast.`}
        </p>
      )}
      {link}
    </div>
  );
}
