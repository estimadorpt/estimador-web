import { createPageMetadata, siteTitle } from '@/lib/metadata';
import { formatInteger, formatLongDate, formatSigned } from "@/lib/football-format";
import { Header } from "@/components/Header";
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { Link } from "@/i18n/routing";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { loadLiga2 } from "@/lib/utils/football-data-loader";
import {
  Liga2Caveats,
  Liga2FinalTable,
  Liga2ProbabilityTable,
  Liga2PromotionRace,
  Liga2Strengths,
} from "@/components/charts/football/Liga2Table";
import { liga2DisplayName } from "@/lib/config/football";
import type { Metadata } from "next";
import { setRequestLocale } from '@/i18n/request-locale';

const copy = {
  pt: {
    kicker: "Liga Portugal 2",
    title: "A Liga 2 em probabilidades",
    description:
      "Probabilidades de subida, descida e posição final na Liga Portugal 2, calculadas com um modelo baseado apenas em golos.",
    back: "Liga Portugal",
    unavailable: "Dados da Liga 2 indisponíveis de momento.",
    lighterLabel: "Modelo ligeiro",
    lighterBlurb:
      "Na Liga 2 só temos golos, sem remates à baliza, xG nem valores de plantel. O modelo aprende apenas com os resultados.",
    strengthsTitle: "Ataque e defesa ao longo da época",
    raceTitle: "Corrida à subida",
    caveatsTitle: "O que falta a este modelo",
    // The page's own words for what the data file lists under `caveats`.
    caveats: [
      "Este modelo é mais leve do que o da Primeira Liga. Só usa golos: não há remates à baliza, não há xG e não há valores de mercado dos plantéis, porque para a Liga 2 esses dados não existem na nossa base.",
      "Sem xG não há pontos esperados nem índice de sorte, as duas colunas que na Primeira separam mérito de resultado.",
      "O ajuste junta as últimas épocas com o mesmo peso, sem decaimento temporal. Um clube que mudou muito de plantel fica com a média dos seus anos recentes, não com a forma atual.",
      "As equipas B (Benfica B, FC Porto B, Sporting CP B) jogam mas não podem subir. A probabilidade de subida delas aparece como «—»; a passagem da vaga ao clube seguinte não está simulada, por isso as subidas dos restantes estão ligeiramente subestimadas.",
      "Clubes acabados de subir da Liga 3 chegam sem histórico nesta base. O modelo hierárquico dá-lhes a média da liga como ponto de partida, o que é prudente mas pouco informativo.",
      "Os golos das duas equipas são tratados como independentes (Poisson simples), sem correção de Dixon-Coles para empates nem componente partilhada.",
      "A época 2025-26 já terminou. As probabilidades mostradas foram recalculadas com ajustes que só viram os jogos disputados até cada jornada de referência, nenhum resultado posterior entrou no ajuste, mas são um exercício retrospetivo, não uma previsão publicada na altura.",
    ],
    checkpointTitle: "Previsões do modelo por jornada",
    matchdayLabel: (md: number) => `Jornada ${md}`,
    liveTitle: "Época em curso",
    methodology: "Como funciona o modelo",
    primeira: "Ver a Primeira Liga",
    footnote: "Notas técnicas",
  },
  en: {
    kicker: "Liga Portugal 2",
    title: "Liga 2 in probabilities",
    description:
      "Promotion, relegation and final-position probabilities for Liga Portugal 2, from a goals-only model.",
    back: "Liga Portugal",
    unavailable: "Liga 2 data unavailable right now.",
    lighterLabel: "Lighter model",
    lighterBlurb:
      "For Liga 2 we only have goals, with no shots on target, xG or squad values. The model learns from results alone.",
    strengthsTitle: "Attack and defence over the season",
    raceTitle: "The promotion race",
    caveatsTitle: "What this model leaves out",
    // The page's own words for what the data file lists under `caveats`.
    caveats: [
      "This is a lighter model than the Primeira Liga one. It uses goals only: no shots on target, no xG and no squad market values, because we do not hold that data for Liga 2.",
      "Without xG there are no expected points and no luck index, the two columns that separate merit from result in the Primeira pages.",
      "The fit pools recent seasons with equal weight and no time decay. A club that changed squad heavily gets the average of its recent years rather than its current form.",
      "B teams (Benfica B, FC Porto B, Sporting CP B) play but cannot be promoted. Their promotion probability is shown as “—”; the slot passing to the next eligible club is not simulated, so everyone else's promotion odds are slightly understated.",
      "Clubs just promoted from Liga 3 arrive with no history in this dataset. The hierarchical prior starts them at the league average, which is prudent but uninformative.",
      "Both teams' goals are treated as independent (plain Poisson), with no Dixon-Coles low-score correction and no shared component.",
      "The 2025-26 season is over. The probabilities shown come from refits that saw only matches played up to each checkpoint, no later result entered the fit, but they are a retrospective exercise, not a forecast published at the time.",
    ],
    checkpointTitle: "Model forecasts by matchday",
    matchdayLabel: (md: number) => `Matchday ${md}`,
    liveTitle: "Season in progress",
    methodology: "How the model works",
    primeira: "See Primeira Liga",
    footnote: "Technical notes",
  },
} as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = locale === "en" ? copy.en : copy.pt;
  // Unpublished for now: reachable by URL, but linked from nowhere, out of the
  // sitemap and not indexed. Flip `index` and the sitemap's HIDDEN_ROUTES when
  // the second tier earns its place.
  return createPageMetadata({
    locale,
    path: `/desporto/liga2`,
    title: siteTitle(c.title),
    description: c.description,
    index: false,
  });
}

export default async function Liga2Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== "en";
  const c = pt ? copy.pt : copy.en;
  const data = await loadLiga2();

  if (!data) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <main id="main-content" tabIndex={-1}>
          <PageHero
            measure="wide"
            compact
            back={{ href: "/desporto/liga", label: c.back, locale }}
            eyebrow={c.kicker}
            title={c.title}
            lede={c.unavailable}
          />
        </main>
        <SiteFooter locale={locale} />
      </div>
    );
  }

  const review = data.review;
  const live = data.live;
  const nSims = formatInteger(data.n_sims, locale);
  const totalMatches = data.history.reduce(
    (acc, h) => acc + h.final_table.reduce((a, r) => a + r.played, 0) / 2,
    0
  );

  // Everything the standfirst asserts is read off the payload, so the prose
  // cannot drift from the numbers when next season's file lands.
  const champion = review?.final_table[0];
  const runnerUp = review?.final_table[1];
  const third = review?.final_table[2];
  const firstCp = review?.checkpoints[0];
  const lastCp = review?.checkpoints[review.checkpoints.length - 1];
  const probAt = (cp: typeof firstCp, team: string | undefined) =>
    team === undefined
      ? null
      : (cp?.teams.find(t => t.team === team)?.p_promotion ?? null);
  const asPct = (v: number | null) =>
    v === null ? "—" : `${Math.round(v * 100)}%`;
  const missedOnGd =
    !!runnerUp && !!third && runnerUp.points === third.points;

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <PageHero
        measure="wide"
        compact
        back={{ href: "/desporto/liga", label: c.back, locale }}
        eyebrow={c.kicker}
        title={c.title}
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-10"><div className="max-w-5xl">

        {/* Lighter-model label, stated before any number is shown */}
        <div className="border-t border-rule pt-3 mb-8 max-w-3xl">
          <div className="flex items-start gap-3">
            <TriangleAlert aria-hidden="true" className="w-5 h-5 text-amber-700 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-amber-800 mb-1">
                {c.lighterLabel}: {pt ? data.model_label.pt : data.model_label.en}
              </p>
              <p className="text-sm text-stone-600 leading-relaxed">
                {c.lighterBlurb}
              </p>
            </div>
          </div>
        </div>

        {/* Status: review vs live, said plainly */}
        {data.status === "review" && review && (
          <div className="max-w-3xl space-y-4 mb-10">
            <p className="text-lg text-stone-600 leading-relaxed">
              {pt ? (
                <>
                  Esta página ainda não acompanha a época {data.target_season}:
                  os dados são de {formatLongDate(data.generated_at, locale)},
                  antes do arranque. Mostra a época {review.season}, já
                  concluída, e o que este modelo teria previsto enquanto
                  decorria.
                </>
              ) : (
                <>
                  This page does not follow the {data.target_season} season: the
                  data are from {formatLongDate(data.generated_at, locale)},
                  before kick-off. It shows the finished {review.season} season
                  and what this model would have forecast as it ran.
                </>
              )}
            </p>
            {champion && runnerUp && third && (
              <p className="text-lg text-stone-800 leading-relaxed font-medium">
                {pt ? (
                  <>
                    O {liga2DisplayName(champion.team)} subiu como campeão com{" "}
                    {champion.points} pontos.{" "}
                    {missedOnGd ? (
                      <>
                        A segunda vaga decidiu-se na diferença de golos: o{" "}
                        {liga2DisplayName(runnerUp.team)} e o{" "}
                        {liga2DisplayName(third.team)} acabaram ambos com{" "}
                        {runnerUp.points} pontos, e subiu quem tinha{" "}
                        {formatSigned(runnerUp.gd, locale, 0)} contra{" "}
                        {formatSigned(third.gd, locale, 0)}.
                      </>
                    ) : (
                      <>
                        O {liga2DisplayName(runnerUp.team)} subiu em segundo,
                        com {runnerUp.points} pontos.
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {liga2DisplayName(champion.team)} went up as champions on{" "}
                    {champion.points} points.{" "}
                    {missedOnGd ? (
                      <>
                        The second promotion place went to goal difference:{" "}
                        {liga2DisplayName(runnerUp.team)} and{" "}
                        {liga2DisplayName(third.team)} both finished on{" "}
                        {runnerUp.points} points, with{" "}
                        {formatSigned(runnerUp.gd, locale, 0)} beating{" "}
                        {formatSigned(third.gd, locale, 0)}.
                      </>
                    ) : (
                      <>
                        {liga2DisplayName(runnerUp.team)} went up in second on{" "}
                        {runnerUp.points} points.
                      </>
                    )}
                  </>
                )}
              </p>
            )}
          </div>
        )}

        {/* Headline numbers */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-6 mb-12">
          {[
            {
              value: formatInteger(totalMatches, locale),
              label: pt
                ? `jogos da Liga 2 no modelo (${data.history.length} épocas)`
                : `Liga 2 matches in the model (${data.history.length} seasons)`,
            },
            {
              value: nSims,
              label: pt
                ? "simulações por previsão"
                : "simulations per forecast",
            },
            {
              value: `${data.rules.promotion_slots}`,
              label: pt
                ? "subidas à Primeira Liga"
                : "promotion places to Primeira Liga",
            },
            {
              value: `${data.rules.relegation_slots}`,
              label: pt ? "descidas à Liga 3" : "relegation places to Liga 3",
            },
          ].map(kpi => (
            <div key={kpi.label} className="border-t border-ink pt-3">
              <div className="text-3xl font-display font-extrabold text-ink tabular-nums">
                {kpi.value}
              </div>
              <div className="text-xs text-stone-500 mt-1 leading-snug">
                {kpi.label}
              </div>
            </div>
          ))}
        </div>

        {/* Live season, when the data has one */}
        {live && (
          <section className="mb-14">
            <h2 className="text-2xl md:text-[28px] mb-1">
              {pt ? `Época ${live.season} em curso` : `${live.season} season in progress`}
            </h2>
            <p className="text-sm text-stone-500 mb-6 max-w-3xl">
              {pt
                ? `Jornada ${live.matchday}, com ${live.matches_remaining} jogos por disputar. Modelo ajustado a ${formatInteger(live.training_matches, locale)} jogos das épocas ${live.seasons_fitted.join(", ")}.`
                : `Matchday ${live.matchday}, with ${live.matches_remaining} matches left. Fitted on ${formatInteger(live.training_matches, locale)} matches from ${live.seasons_fitted.join(", ")}.`}
            </p>
            <Liga2ProbabilityTable rows={live.teams} locale={locale} label={`${c.liveTitle} ${live.season}`} />
            <h3 className="text-lg mt-10 mb-4">
              {c.strengthsTitle}
            </h3>
            <Liga2Strengths rows={live.team_strengths} locale={locale} />
          </section>
        )}

        {review && (
          <>
            {/* Final table */}
            <section className="mb-14">
              <h2 className="text-2xl md:text-[28px] mb-1">
                {pt ? `Classificação final de ${review.season}` : `${review.season} final table`}
              </h2>
              <p className="text-sm text-stone-500 mb-6 max-w-3xl">
                {pt
                  ? `Os ${review.matches} jogos das ${review.matchdays} jornadas, com ${data.rules.promotion_slots} subidas e ${data.rules.relegation_slots} descidas.`
                  : `All ${review.matches} matches over ${review.matchdays} matchdays, with ${data.rules.promotion_slots} promoted and ${data.rules.relegation_slots} relegated.`}
              </p>
              <Liga2FinalTable
                rows={review.final_table}
                locale={locale}
                label={pt ? `Classificação final ${review.season}` : `Final table ${review.season}`}
                promotionSlots={data.rules.promotion_slots}
                relegationSlots={data.rules.relegation_slots}
              />
            </section>

            {/* Promotion race across checkpoints */}
            {review.checkpoints.length > 1 && (
              <section className="mb-14">
                <h2 className="text-2xl md:text-[28px] mb-1">
                  {c.raceTitle}
                </h2>
                <p className="text-sm text-stone-500 mb-6 max-w-3xl">
                  {pt ? (
                    <>
                      À jornada {firstCp?.matchday}, o modelo dava{" "}
                      {asPct(probAt(firstCp, champion?.team))} de subida ao{" "}
                      {liga2DisplayName(champion?.team ?? "")} e{" "}
                      {asPct(probAt(firstCp, runnerUp?.team))} ao{" "}
                      {liga2DisplayName(runnerUp?.team ?? "")}. À jornada{" "}
                      {lastCp?.matchday}, essas probabilidades estavam em{" "}
                      {asPct(probAt(lastCp, champion?.team))} e{" "}
                      {asPct(probAt(lastCp, runnerUp?.team))}.
                    </>
                  ) : (
                    <>
                      After matchday {firstCp?.matchday}, the model gave{" "}
                      {liga2DisplayName(champion?.team ?? "")}{" "}
                      {asPct(probAt(firstCp, champion?.team))} and{" "}
                      {liga2DisplayName(runnerUp?.team ?? "")}{" "}
                      {asPct(probAt(firstCp, runnerUp?.team))} to go up. By
                      matchday {lastCp?.matchday}, those stood at{" "}
                      {asPct(probAt(lastCp, champion?.team))} and{" "}
                      {asPct(probAt(lastCp, runnerUp?.team))}.
                    </>
                  )}
                </p>
                <Liga2PromotionRace
                  checkpoints={review.checkpoints}
                  locale={locale}
                  generatedAt={data.generated_at}
                  nSims={data.n_sims}
                />
              </section>
            )}

            {/* Checkpoint tables */}
            <section className="mb-14">
              <h2 className="text-2xl md:text-[28px] mb-1">
                {c.checkpointTitle}
              </h2>
              <p className="text-sm text-stone-500 mb-6 max-w-3xl">
                {pt
                  ? `Cada tabela usa apenas os jogos disputados até essa jornada e corre ${nSims} simulações do resto da época. A última coluna mostra a posição final real.`
                  : `Each table uses only the matches played up to that round and runs ${nSims} simulations of the remaining fixtures. The last column shows where each club finished.`}
              </p>
              <div className="space-y-10">
                {review.checkpoints.map(cp => (
                  <div key={cp.matchday}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                      <h3 className="text-base text-stone-900">
                        {c.matchdayLabel(cp.matchday)}
                      </h3>
                      <span className="text-xs text-stone-500 tabular-nums">
                        {pt
                          ? `${cp.matches_played} jogos vistos, ${cp.matches_remaining} simulados`
                          : `${cp.matches_played} matches seen, ${cp.matches_remaining} simulated`}
                      </span>
                    </div>
                    <Liga2ProbabilityTable
                      rows={cp.teams}
                      locale={locale}
                      showFinalRank
                      label={c.matchdayLabel(cp.matchday)}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Team strengths */}
            <section className="mb-14">
              <h2 className="text-2xl md:text-[28px] mb-1">
                {c.strengthsTitle}
              </h2>
              <p className="text-sm text-stone-500 mb-6 max-w-3xl">
                {pt
                  ? `Forças estimadas a partir dos ${review.matches} jogos da época, já descontando o adversário e o fator casa.`
                  : `Strengths estimated from the season’s ${review.matches} matches, adjusted for opponent and home advantage.`}
              </p>
              <Liga2Strengths rows={review.team_strengths} locale={locale} />
            </section>
          </>
        )}

        {/* Caveats */}
        <section className="mb-14">
          <h2 className="text-2xl md:text-[28px] mb-6">
            {c.caveatsTitle}
          </h2>
          <Liga2Caveats items={c.caveats} />
        </section>

        {/* Small print */}
        <section className="border-t border-stone-200 pt-6">
          <h2 className="text-xs font-bold text-stone-500 mb-3">
            {c.footnote}
          </h2>
          <p className="text-sm text-stone-500 leading-relaxed max-w-3xl">
            {pt ? (
              <>
                Modelo Poisson hierárquico (Baio &amp; Blangiardo, 2010) com
                ataque e defesa por clube, vantagem caseira comum e restrição de
                soma zero, ajustado por MCMC. A subida corresponde aos dois
                primeiros lugares e a descida aos dois últimos. As equipas B
                jogam mas não podem subir, e a passagem da vaga ao clube
                seguinte não está simulada.{" "}
                {review &&
                  `Diagnóstico do ajuste da época: r̂ máximo ${review.strengths_convergence.max_rhat}, ESS mínimo ${formatInteger(review.strengths_convergence.min_ess_bulk, locale)}.`}
              </>
            ) : (
              <>
                Hierarchical Poisson model (Baio &amp; Blangiardo, 2010) with
                per-club attack and defence, a shared home advantage and a
                sum-to-zero constraint, fitted by MCMC. Promotion is defined as
                finishing in the top two and relegation as the bottom two.
                Reserve sides play but cannot go up, and the slot passing to the
                next eligible club is not simulated.{" "}
                {review &&
                  `Season fit diagnostics: max r̂ ${review.strengths_convergence.max_rhat}, min ESS ${formatInteger(review.strengths_convergence.min_ess_bulk, locale)}.`}
              </>
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            <Link
              href="/desporto/liga"
              locale={locale}
              className="text-sm font-medium text-ink underline underline-offset-4 inline-flex min-h-11 items-center gap-1 group"
            >
              {c.primeira}
              <ArrowRight aria-hidden="true" className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              href="/desporto/liga/metodologia"
              locale={locale}
              className="text-sm font-medium text-ink underline underline-offset-4 inline-flex min-h-11 items-center gap-1 group"
            >
              {c.methodology}
              <ArrowRight aria-hidden="true" className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </section>
      </div></div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
