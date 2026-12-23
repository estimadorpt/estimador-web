import { createPageMetadata } from '@/lib/metadata';
import {
  loadLigaData,
  loadLigaWithDeltas,
  loadLigaHistorical,
  probabilityHistory,
  loadLigaSamples,
  loadLigaMarketScorecard,
  loadLigaPlayers,
  loadUpcomingFixtures,
  loadPlayedFixtures,
} from "@/lib/utils/football-data-loader";
import { CURRENT_LIGA_SEASON, teamDisplayName, teamWithArticle } from "@/lib/config/football";
import { titleFinding, titleSeasons } from "@/lib/football-finding";
import { seasonRecord } from "@/lib/football-record";
import { SeasonRecord } from "@/components/football/SeasonRecord";
import { describePp, formatDateSpan, formatInteger, formatLongDate } from "@/lib/football-format";
import {
  forecastStatus,
  nextRoundTiming,
  roundPlayedLine,
} from "@/lib/football-status";
import { ClockSwitch } from "@/components/football/ClockSwitch";
import { LigaSectionNav } from "@/components/football/LigaSectionNav";
import { evaluatesCurrentModel } from "@/lib/football-scorecard";
import { Header } from "@/components/Header";
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { DataCard } from "@/components/viz/DataCard";
import { LeagueTable, ClubChooser } from "@/components/charts/football/LeagueTable";
import type { PointsInterval } from "@/components/charts/football/LeagueTable";
import { Coupon, type CouponFixture } from "@/components/football/Coupon";
import { TitleRaceChart } from "@/components/charts/football/TitleRaceChart";
import { previousModelMatchdays } from "@/components/charts/football/probability-history-table";
import { RelegationChart } from "@/components/charts/football/RelegationChart";
import { TeamStrengthRatings } from "@/components/charts/football/TeamStrengthRatings";
import { LuckIndex } from "@/components/charts/football/LuckIndex";
import type { LuckEntry } from "@/components/charts/football/LuckIndex";
import { SectionNotes } from "@/components/articles/SectionNotes";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { setRequestLocale } from "@/i18n/request-locale";
import { playerSeasonReach } from "@/lib/utils/player-pages";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  // The description names the season the forecast is for (audit FA2-09, SP2-05).
  const { prediction } = await loadLigaData();
  return createPageMetadata({
    locale,
    path: `/desporto/liga`,
    title: t("meta.ligaTitle"),
    description: t("meta.ligaDescription", { season: prediction?.season ?? CURRENT_LIGA_SEASON }),
  });
}

export default async function LigaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });

  // seasonSamples stays for the table's final-points intervals; the
  // draw-a-season widget that also read it was cut in the 2026-08 trim.
  const [{ prediction, scenarios, deltas }, historical, seasonSamples, upcomingFixtures, scorecard, players, playedFixtures] =
    await Promise.all([
      loadLigaWithDeltas(),
      loadLigaHistorical(),
      loadLigaSamples(),
      loadUpcomingFixtures(),
      loadLigaMarketScorecard(),
      loadLigaPlayers(),
      loadPlayedFixtures(),
    ]);
  const record = seasonRecord(playedFixtures, locale);
  // The player models' cut-off, read the way /sobre reads it: the last season
  // in players.json's fit, never a typed year.
  const playerReach = playerSeasonReach(players?.generated_from?.seasons, locale);

  // The two probability charts get only what they draw (SP-08).
  const probabilities = probabilityHistory(historical);
  // Part of the first move on each line is a change of model, not of results:
  // the pre-season point came from the previous model (audit VFA-M4). The
  // tip and the table twin mark the point; the caption says it once.
  const previousModelRounds = previousModelMatchdays(probabilities);
  const preSeasonNote = previousModelRounds.length === 0
    ? ""
    : locale === "pt"
      ? previousModelRounds.length === 1 && previousModelRounds[0] === 0
        ? " O ponto da pré-época (J0) vem do modelo anterior."
        : ` Os pontos de ${previousModelRounds.map(m => `J${m}`).join(", ")} vêm do modelo anterior.`
      : previousModelRounds.length === 1 && previousModelRounds[0] === 0
        ? " The pre-season point (MD0) comes from the previous model."
        : ` The points for ${previousModelRounds.map(m => `MD${m}`).join(", ")} come from the previous model.`;

  // Every fixture still to play that carries a published 1X2, with its own
  // kickoff (game_fixtures.json), conditionals and match page: the round in
  // progress and the next one alike (audit F-H4).
  const fixtureCards: CouponFixture[] = upcomingFixtures
    .filter(f => f.p_home != null && f.p_draw != null && f.p_away != null)
    .map(f => ({
      home: f.home,
      away: f.away,
      matchday: f.matchday,
      kickoff: f.kickoff,
      kickoffConfirmed: f.kickoffConfirmed,
      p_home: f.p_home as number,
      p_draw: f.p_draw as number,
      p_away: f.p_away as number,
      scenario: f.scenario,
      postponed: f.postponed === true,
      href: `/desporto/liga/jogo/${f.slug}`,
    }));

  if (!prediction) {
    return (
      <div className="football-page min-h-screen bg-paper">
        <Header />
        <main id="main-content" tabIndex={-1}>
        <LigaSectionNav current="previsoes" locale={locale} />
          <PageHero
            compact
            eyebrow={t("football.title")}
            title={t("football.subtitle")}
            lede={locale === "pt"
              ? "Previsão indisponível de momento."
              : "Forecast unavailable right now."}
          />
        </main>
        <SiteFooter locale={locale} />
      </div>
    );
  }

  // Final-points intervals for the league table. samples.json carries the
  // quantiles index-aligned with its own teams array; a feed without the
  // quartiles simply leaves the table as it was.
  const pointsIntervals: Record<string, PointsInterval> = {};
  if (
    seasonSamples?.teams &&
    seasonSamples.points_q25 &&
    seasonSamples.points_q75
  ) {
    seasonSamples.teams.forEach((team, i) => {
      const q05 = seasonSamples.points_q05?.[i];
      const q25 = seasonSamples.points_q25?.[i];
      const q50 = seasonSamples.points_q50?.[i];
      const q75 = seasonSamples.points_q75?.[i];
      const q95 = seasonSamples.points_q95?.[i];
      if (
        q05 == null || q25 == null || q50 == null || q75 == null || q95 == null
      ) {
        return;
      }
      pointsIntervals[team] = { q05, q25, q50, q75, q95 };
    });
  }

  const matchdayComplete = !prediction.matches_remaining?.length;
  const updatedDate = formatLongDate(prediction.timestamp, locale);
  const simsLabel = formatInteger(prediction.n_sims, locale);
  // The headline states the finding in words people repeat; the standfirst
  // gives the counts behind it, read from the scenarios file when published.
  const byTitle = [...prediction.table].sort((a, b) => b.p_champion - a.p_champion);
  const favourite = byTitle[0];
  const headline = titleFinding(favourite.team, favourite.p_champion, locale);
  const seasonsOf = (r: (typeof byTitle)[number]) => formatInteger(titleSeasons(r.team, r.p_champion, prediction.n_sims, scenarios?.victory_paths), locale);
  const chasers = byTitle.slice(1, 3).filter(r => r.p_champion >= 0.01);
  const longShot = byTitle.slice(1).find(r => r.p_champion > 0 && r.p_champion < 0.01);
  // A count of seasons for every club named, never a count beside a
  // percentage ("Sp. Braga em 0,1%", review October 2026): "O Porto vence em
  // 33 065 das 50 000 simulações, o Benfica em 14 644 e o Sporting em 2 291."
  const favName = locale === "pt"
    ? teamWithArticle(favourite.team).replace(/^./, c => c.toUpperCase())
    : teamDisplayName(favourite.team);
  const named = [...chasers, ...(longShot ? [longShot] : [])].map(r =>
    `${locale === "pt" ? teamWithArticle(r.team) : teamDisplayName(r.team)} ${locale === "pt" ? "em" : "in"} ${seasonsOf(r)}`);
  const lead = locale === "pt"
    ? `${favName} vence em ${seasonsOf(favourite)} das ${simsLabel} simulações`
    : `${favName} win in ${seasonsOf(favourite)} of ${simsLabel} simulations`;
  const standfirst = named.length === 0
    ? `${lead}.`
    : named.length === 1
      ? `${lead} ${locale === "pt" ? "e" : "and"} ${named[0]}.`
      : `${lead}, ${named.slice(0, -1).join(", ")} ${locale === "pt" ? "e" : "and"} ${named[named.length - 1]}.`;

  // A concise factual change beside the forecast date (diagnosis §5 "League
  // page" — "a concise factual change"): the club whose title probability
  // moved most since the previous published matchday.
  const biggestMover = prediction.matchday_results?.length && deltas
    ? Object.values(deltas).reduce<typeof deltas[string] | null>(
        (best, d) => (!best || Math.abs(d.p_champion_delta) > Math.abs(best.p_champion_delta) ? d : best),
        null,
      )
    : null;
  // Named against the forecast it compares with, not "the previous matchday":
  // once jornada 8 is played, "desde a jornada anterior" read as a move
  // caused by it (audit FR3V-M1). The table's own words (LeagueTable `since`).
  const factualChange =
    biggestMover && Math.abs(biggestMover.p_champion_delta) >= 1
      ? locale === "pt"
        ? `${teamWithArticle(biggestMover.team).replace(/^./, c => c.toUpperCase())} ${describePp(biggestMover.p_champion_delta / 100, locale)} nas hipóteses de título face à previsão da jornada ${prediction.matchday - 1}.`
        : `${teamDisplayName(biggestMover.team)}’s title chance is ${describePp(biggestMover.p_champion_delta / 100, locale)} since the matchday ${prediction.matchday - 1} forecast.`
      : null;

  // "Previsão de 11 out., com 7 dos 9 jogos da jornada 8 disputados.
  // A próxima sai depois da jornada 8 (11–12 out.).", every part from the
  // data, in the words every Liga hero uses (football-status.ts); once the
  // round is over it says the new forecast is in preparation (FRESH-01).
  const timing = nextRoundTiming(prediction, upcomingFixtures);
  const nextRound = timing.round;
  const status = forecastStatus(prediction, upcomingFixtures, locale);
  const nextRoundPlayedAt = timing.playedAt;
  const nextRoundStartsAt = timing.startsAt;

  // The games to come are the next round plus any game left over from an
  // earlier one: the heading names the round and counts the leftovers, which
  // carry their own "jogo em atraso" badge (audit UXD3-02, CL3-01). The date
  // span is the round's own: the leftover is dated on its card.
  const postponedCards = fixtureCards.filter(f => f.postponed || (nextRound != null && f.matchday < nextRound));
  const roundCards = fixtureCards.filter(f => !postponedCards.includes(f));
  const cardRounds = Array.from(new Set(roundCards.map(f => f.matchday))).sort((a, b) => a - b);
  const cardSpan = formatDateSpan(roundCards.map(f => f.kickoff), locale);
  const postponedCount = postponedCards.length;
  const postponedPhrase = postponedCount === 0
    ? ""
    : locale === "en"
      ? `, plus ${postponedCount === 1 ? "one postponed match" : `${postponedCount} postponed matches`}`
      : `, e ${postponedCount === 1 ? "um jogo em atraso" : postponedCount === 2 ? "dois jogos em atraso" : `${postponedCount} jogos em atraso`}`;
  const roundsHeading = cardRounds.length === 0
    ? (locale === "en" ? "Postponed matches" : "Jogos em atraso")
    : cardRounds.length === 1
      ? `${t("football.matchday")} ${cardRounds[0]}`
      : locale === "en"
        ? `Matchdays ${cardRounds.slice(0, -1).join(", ")} and ${cardRounds[cardRounds.length - 1]}`
        : `Jornadas ${cardRounds.slice(0, -1).join(", ")} e ${cardRounds[cardRounds.length - 1]}`;
  const sourceLine = locale === "pt"
    ? `Modelo estimador.pt, ${simsLabel} simulações`
    : `estimador.pt model, ${simsLabel} simulations`;
  const updatedLine = updatedDate;
  const methodLabel = locale === "pt" ? "Como funciona o modelo" : "How the model works";

  const allTeams = prediction.table.map(t => t.team);

  // The scorecard card names the model it evaluated, read from the file: it
  // is not always the model behind this page's forecast (FB-05).
  const scorecardCard = scorecard
    ? evaluatesCurrentModel(scorecard.model, prediction.model)
      ? locale === "pt"
        ? `Testámos o modelo contra a linha de fecho do mercado em ${formatInteger(scorecard.n, locale)} jogos e ${scorecard.n_seasons} épocas.`
        : `We tested this model against the market’s closing line over ${formatInteger(scorecard.n, locale)} matches and ${scorecard.n_seasons} seasons.`
      : locale === "pt"
        ? `O modelo anterior (${scorecard.model}) foi testado contra a linha de fecho em ${formatInteger(scorecard.n, locale)} jogos e ${scorecard.n_seasons} épocas. O atual (${prediction.model}) ainda não foi avaliado.`
        : `The previous model (${scorecard.model}) was tested against the closing line over ${formatInteger(scorecard.n, locale)} matches and ${scorecard.n_seasons} seasons. The current model (${prediction.model}) has not been evaluated yet.`
    : locale === "pt"
      ? "Avaliação do modelo contra a linha de fecho do mercado."
      : "Evaluation of the model against the market’s closing line.";

  const pt = locale !== "en";
  // Once the round is played, the game stops offering it: its next round
  // opens with the next forecast (audit FR3V-M1).
  const playedSteps = (value: ReactNode) => (nextRoundPlayedAt ? [{ at: nextRoundPlayedAt, value }] : []);
  const teasers: Array<{ href: string; title: string; body: ReactNode; action: string }> = [
    {
      href: "/desporto/liga/jogo-previsoes",
      // Marked as a game: the name alone does not say it (audit CL2-13).
      title: pt ? "Contra o Modelo (jogo semanal)" : "Beat the Model (weekly game)",
      body: (
        <ClockSwitch
          initial={pt
            ? "Prevê os jogos da jornada antes do início e compara com o modelo. Não precisas de conta."
            : "Predict the games each matchday before kick-off and compare your picks with the model. You do not need an account."}
          steps={playedSteps(pt
            ? "A próxima jornada abre com a nova previsão. Até lá, vê em quantos jogos ficaste à frente do modelo."
            : "The next matchday opens with the new forecast. Until then, see how many matches you beat the model on.")}
        />
      ),
      action: pt ? "Jogar" : "Play",
    },
    {
      href: "/desporto/liga/modelo",
      title: pt ? "Modelo vs mercado" : "Model vs market",
      body: scorecardCard,
      action: pt ? "Ver avaliação" : "See scorecard",
    },
    {
      href: "/desporto/liga/2025-26",
      title: pt ? "Época 2025-26" : "2025-26 season",
      body: pt
        ? "O Porto foi campeão com 88 pontos, o Sporting ficou em segundo com 89 golos e o Benfica terminou em terceiro sem perder. Inclui o xG e as previsões da época."
        : "Porto won with 88 points, Sporting finished second with 89 goals and Benfica came third unbeaten. Includes each side’s xG and the season’s forecasts.",
      action: pt ? "Ler balanço" : "Read review",
    },
    {
      href: "/desporto/liga/jogadores",
      // Neutral title, and the data cut-off on the way in (UXD2-15, CL2-02).
      title: pt ? "Jogadores" : "Players",
      body: pt
        ? `Medimos finalização, contribuição ofensiva, posse disputada e guarda-redes, cada uma com a sua escala e a sua margem.${playerReach ? ` Finalização e contribuição ${playerReach}.` : ""}`
        : `Finishing, attacking contribution, contested possession and goalkeeping, each with its own scale and margin.${playerReach ? ` Finishing and contribution ${playerReach}.` : ""}`,
      action: pt ? "Ver jogadores" : "See players",
    },
  ];

  return (
    <div className="football-page min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <LigaSectionNav current="previsoes" locale={locale} />
      <PageHero
        compact
        eyebrow={`${t("football.title")} ${prediction.season}, ${locale === "pt" ? `jornada ${prediction.matchday}` : `matchday ${prediction.matchday}`}`}
        title={headline}
        lede={standfirst}
        actions={
          <ClubChooser
            teams={allTeams}
            label={locale === "pt" ? "O teu clube" : "Your club"}
            placeholder={locale === "pt" ? "Escolhe um clube" : "Choose a club"}
          />
        }
        meta={
          <span>
            <ClockSwitch initial={status.initial} steps={status.steps} />
            {factualChange ? ` ${factualChange}` : ""}
          </span>
        }
      />

      {/* League Table */}
      <section className="border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 py-10">
          <h2 className="section-head mb-1 text-xl">
            {t("football.predictedStandings")}
          </h2>
          <p className="text-sm text-stone-500 mb-6">
            {t("football.standingsDescription", {
              count: simsLabel,
            })}
          </p>
          <LeagueTable
            data={prediction.table}
            actualStandings={prediction.actual_standings}
            deltas={prediction.matchday_results?.length ? deltas : undefined}
            intervals={
              Object.keys(pointsIntervals).length ? pointsIntervals : undefined
            }
            nSims={prediction.n_sims}
            model={prediction.model}
            calibration={scorecard?.calibration ?? null}
            matchday={prediction.matchday}
            previousMatchday={prediction.matchday > 1 ? prediction.matchday - 1 : undefined}
            labels={{
              team: t("football.team"),
              meanPoints: t("football.meanPoints"),
              goalDifference: t("football.goalDifference"),
              championship: t("football.championship"),
              top3: t("football.top3"),
              relegation: t("football.relegation"),
              played: t("football.played"),
              actualPoints: t("football.actualPoints"),
            }}
          />

          {/* xPts — expected points from match-level xG */}
          {prediction.xpts_table && prediction.xpts_table.length > 0 && prediction.actual_standings && (() => {
            const actualMap = new Map(prediction.actual_standings!.map(s => [s.team, s]));
            const luckEntries: LuckEntry[] = prediction.xpts_table!
              .map(xp => {
                const actual = actualMap.get(xp.team);
                if (!actual) return null;
                return {
                  team: xp.team,
                  actualPts: actual.points,
                  expectedPts: xp.xpts,
                  delta: actual.points - xp.xpts,
                };
              })
              .filter((e): e is LuckEntry => e !== null)
              .sort((a, b) => b.delta - a.delta);
            if (luckEntries.length === 0) return null;
            return (
              <DataCard
                className="mt-10"
                title={t("football.luckIndex")}
                subtitle={t("football.luckIndexDescription")}
                source={t("football.xgAttribution")}
                updated={updatedLine}
                methodologyHref={locale === "pt" ? "/desporto/liga/metodologia#pontos-esperados-xpts" : "/desporto/liga/metodologia#expected-points-xpts"}
                methodologyLabel={locale === "pt" ? "Como se calculam os xPts" : "How xPts work"}
                locale={locale}
              >
                <LuckIndex
                  entries={luckEntries}
                  locale={locale}
                  labels={{
                    overperforming: t("football.overperforming"),
                    underperforming: t("football.underperforming"),
                    pointsShort: t("football.luckRealPtsShort"),
                    expectedShort: t("football.luckExpectedShort"),
                  }}
                />
              </DataCard>
            );
          })()}
        </div>
      </section>

      {/* The games to come, in kickoff order with Lisbon dates and times,
          ahead of the table (reading the outlook and finding what's next are
          the first tasks). Each card's stakes come from its own published
          conditionals (audit F-H4). */}
      {fixtureCards.length > 0 && (
        <section className="border-b border-stone-200" aria-labelledby="liga-next-round">
          <div className="max-w-7xl mx-auto px-4 py-10">
            <p className="text-xs font-semibold text-graphite mb-1">
              <ClockSwitch
                initial={matchdayComplete && cardRounds.length === 1 ? t("football.nextMatchday") : (locale === "en" ? "Upcoming matches" : "Jogos por disputar")}
                steps={nextRound != null ? [
                  { at: nextRoundStartsAt, value: locale === "en" ? `Matchday ${nextRound} under way` : `Jornada ${nextRound} em curso` },
                  { at: nextRoundPlayedAt, value: roundPlayedLine(nextRound, locale) },
                ] : []}
              />
            </p>
            <h2 id="liga-next-round" className="section-head mb-1 text-xl">
              {roundsHeading}
              {cardSpan ? `, ${cardSpan}` : ""}
              {postponedPhrase}
            </h2>
            <p className="text-sm text-stone-500 mb-6 max-w-3xl">
              {locale === "en"
                ? "Lisbon time. Below each match is the swing in title or relegation chances for the club with most at stake. “Little at stake” means neither club’s chance moves by 5 pp."
                : "Hora de Lisboa. Por baixo de cada jogo está o clube com mais em jogo e o efeito no título ou na despromoção. «Pouco em jogo» significa que nenhum dos dois muda 5 pp."}{" "}
              {/* The method behind these swings, not the generic page (audit METH3-17). */}
              <Link
                href={locale === "pt" ? "/desporto/liga/metodologia#jogos-decisivos" : "/desporto/liga/metodologia#decisive-matches"}
                locale={locale}
                className="font-semibold text-ink underline underline-offset-4"
              >
                {locale === "pt" ? "Como calculamos" : "How we measure stakes"}
              </Link>
            </p>
            <Coupon fixtures={fixtureCards} locale={locale} forecastTimestamp={prediction.timestamp} columns={2} />
          </div>
        </section>
      )}

      {/* What the model said and what happened: the season's pre-kickoff
          record against the model's own ranges. */}
      {record.games > 0 && (
        <section className="border-b border-rule" aria-labelledby="liga-record">
          <div className="max-w-7xl mx-auto px-4 py-10">
            <h2 id="liga-record" className="section-head text-xl mb-5">
              {locale === "pt" ? "O que dissemos e o que aconteceu" : "What we said and what happened"}
            </h2>
            <SeasonRecord record={record} locale={locale} />
          </div>
        </section>
      )}

      {/* Title Race */}
      {historical.length > 1 && (
        <section className="border-b border-rule">
          <div className="max-w-7xl mx-auto px-4 py-10">
            <DataCard
              titleAs="h2"
              title={locale === "pt" ? "Evolução das hipóteses de título" : "Title chances over the season"}
              subtitle={`${locale === "pt"
                ? "Inclui todos os clubes que já passaram de 1%. Cada ponto é uma previsão publicada."
                : "Includes every club that has been above 1%. Each dot is a published forecast."}${preSeasonNote}`}
              source={sourceLine}
              updated={updatedLine}
              methodologyHref="/desporto/liga/metodologia"
              methodologyLabel={methodLabel}
              locale={locale}
            >
              <TitleRaceChart
                historical={probabilities}
                yAxisLabel={t("football.championPercent")}
                caveat={<>
                  {t("football.titleCalibrationCaveat")}{" "}
                  <Link
                    href={locale === "pt"
                      ? "/desporto/liga/metodologia#quem-lidera-ganha-o-titulo-mais-vezes-do-que-o-modelo-diz"
                      : "/desporto/liga/metodologia#leaders-win-the-title-more-often-than-the-model-says"}
                    locale={locale}
                    className="font-semibold text-ink underline underline-offset-4"
                  >
                    {locale === "pt" ? "Como fizemos este teste" : "How we tested this"}
                  </Link>
                </>}
              />
            </DataCard>
          </div>
        </section>
      )}

      {/* Relegation Battle — defaults to the highest-risk club plus a few
          comparisons; "todas as equipas" stays one click away. */}
      {historical.length > 1 && (
        <section className="border-b border-rule">
          <div className="max-w-7xl mx-auto px-4 py-10">
            <DataCard
              titleAs="h2"
              title={locale === "pt" ? "Evolução do risco de despromoção" : "Relegation risk over the season"}
              subtitle={`${locale === "pt"
                ? "Conta o 17.º e o 18.º lugares; o 16.º vai ao play-off e não entra aqui."
                : "Counts 17th and 18th; 16th goes to the play-off and is not counted."}${preSeasonNote}`}
              source={sourceLine}
              updated={updatedLine}
              methodologyHref="/desporto/liga/metodologia"
              methodologyLabel={methodLabel}
              locale={locale}
            >
              <RelegationChart historical={probabilities} yAxisLabel={t("football.relegationPercent")} />
            </DataCard>
          </div>
        </section>
      )}

      {/* Team Strength Ratings */}
      {prediction.team_strengths && (
        <section className="border-b border-rule">
          <div className="max-w-7xl mx-auto px-4 py-10">
            {/* Club pages link here for every club's rank (PUB3-12). */}
            <DataCard
              titleAs="h2"
              titleId="forca-das-equipas"
              title={locale === "pt" ? "Ataque e defesa" : "Attack and defence"}
              source={sourceLine}
              updated={updatedLine}
              methodologyHref="/desporto/liga/metodologia"
              methodologyLabel={methodLabel}
              locale={locale}
            >
              <TeamStrengthRatings
                strengths={prediction.team_strengths}
                labels={{
                  attack: t("football.attack"),
                  defense: t("football.defense"),
                  worse: t("football.worse"),
                  better: t("football.better"),
                }}
              />
            </DataCard>
          </div>
        </section>
      )}

      {/* Written analysis about the league, before the furniture that closes
          the page. */}
      <SectionNotes
        section="football"
        locale={locale}
        className="border-b border-rule"
        containerClassName="max-w-7xl mx-auto px-4 py-10"
      />

      {/* Everything else about the Liga, as one group of teasers in one
          rhythm, two to a row from sm, the action under the text so a phone
          never squeezes the copy into a column (audit UXM2-05, PUB2-23,
          UXD2-15). The last section: the footer draws the rule (UXD-10). */}
      <section aria-labelledby="liga-mais">
        <div className="max-w-7xl mx-auto px-4 py-10">
          <h2 id="liga-mais" className="section-head text-xl mb-3">
            {locale === "en" ? "More on the Liga" : "Mais sobre a Liga"}
          </h2>
          <p className="text-sm text-graphite leading-relaxed max-w-3xl">
            {t("football.modelDescription", {
              count: simsLabel,
            })}
          </p>
          <ul className="mt-6 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {teasers.map(teaser => (
              <li key={teaser.href} className="min-w-0">
                <Link
                  href={teaser.href}
                  locale={locale}
                  className="flex h-full flex-col border-t border-rule pt-3 pb-4 transition-colors duration-150 hover:bg-field"
                >
                  <div className="min-w-0">
                    <h3 className="text-lg leading-snug text-ink">{teaser.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-graphite">{teaser.body}</p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 self-start text-sm font-semibold text-ink underline underline-offset-4 md:mt-auto md:pt-3">
                    {teaser.action}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link
              href="/desporto/liga/metodologia"
              locale={locale}
              className="text-sm font-semibold text-ink underline underline-offset-4 inline-flex min-h-11 items-center gap-1 group"
            >
              {t("football.methodology")}
              <ArrowRight aria-hidden="true" className="w-4 h-4" />
            </Link>
            <Link
              href="/desporto/liga/dados"
              locale={locale}
              className="text-sm font-semibold text-ink underline underline-offset-4 inline-flex min-h-11 items-center gap-1 group"
            >
              {locale === "en" ? "Open data" : "Dados abertos"}
              <ArrowRight aria-hidden="true" className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
