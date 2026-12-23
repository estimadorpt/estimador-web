import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { createPageMetadata, siteTitle } from '@/lib/metadata';
import { Header } from "@/components/Header";
import { PageHero } from '@/components/PageHero';
import { LigaSectionNav } from "@/components/football/LigaSectionNav";
import { SiteFooter } from '@/components/SiteFooter';
import { Link } from "@/i18n/routing";
import { ArrowRight } from "lucide-react";
import { loadSeasonReview } from "@/lib/utils/football-data-loader";
import {
  FinalTable,
  ReportCard,
  TitleRaceEvolution,
} from "@/components/charts/football/SeasonReview";
import { LuckIndex } from "@/components/charts/football/LuckIndex";
import type { LuckEntry } from "@/components/charts/football/LuckIndex";
import { DataCard } from "@/components/viz/DataCard";
import { teamDisplayName } from "@/lib/config/football";
import { formatDecimal, formatInteger, formatLongDate, formatSigned } from "@/lib/football-format";
import { matchdayListPhrase, modelPlainName } from "@/lib/football-model-evaluation";
import { forecastProvenance, type ForecastStamp } from "@/lib/season-review-provenance";
import type { Metadata } from "next";
import { setRequestLocale } from '@/i18n/request-locale';

const SEASON = "2025-26";

/** Each archived forecast file's matchday, timestamp, model and simulation count. */
async function loadForecastStamps(season: string): Promise<Array<ForecastStamp & { nSims: number | null }>> {
  try {
    const dir = path.join(process.cwd(), "public", "data", "football", `liga-${season}`);
    const files = (await readdir(dir)).filter((f) => /^md\d+\.json$/.test(f));
    return await Promise.all(
      files.map(async (f) => {
        const d = JSON.parse(await readFile(path.join(dir, f), "utf8"));
        return {
          matchday: typeof d.matchday === "number" ? d.matchday : Number(f.slice(2, -5)),
          timestamp: typeof d.timestamp === "string" ? d.timestamp : null,
          model: typeof d.model === "string" ? d.model : null,
          nSims: typeof d.n_sims === "number" ? d.n_sims : null,
        };
      }),
    );
  } catch {
    return [];
  }
}

const copy = {
  pt: {
    title: "Liga Portugal 2025-26",
    metaTitle: "Revisão da Liga Portugal 2025-26",
    shortTitle: "Época 2025-26",
    description:
      "O FC Porto ganhou a Liga 2025-26 com 88 pontos, o Sporting marcou 89 golos e o Benfica não perdeu. Classificação final, xG e avaliação do modelo.",
    back: "Liga Portugal",
    kicker: "Revisão da época",
    unavailable: "Dados da época 2025-26 indisponíveis.",
    standfirstA:
      "O FC Porto foi campeão com 88 pontos (28 vitórias, quatro empates e duas derrotas). O Sporting marcou 89 golos, mais 23 do que o campeão, fechou com a melhor diferença de golos (+65) e ficou a seis pontos. O Benfica cumpriu as 34 jornadas sem perder e acabou em terceiro, com 11 empates. O Tondela e o AVS desceram.",
    tableTitle: "Classificação final",
    luckTitle: "Pontos acima e abaixo do xG",
    luckIntro:
      "Em cada jogo, o xG das duas equipas gera probabilidades de vitória, empate e derrota, de onde saem os pontos esperados. A soma da época mostra quem fez mais ou menos pontos do que as oportunidades sugeriam.",
    luckNote:
      "A diferença mistura três fatores que não conseguimos separar: eficácia na finalização, defesas do guarda-redes e acaso. Também não sabemos quanto disso se repete na época seguinte.",
    raceTitle: "Evolução da corrida ao título",
    reportTitle: "O que o modelo acertou e errou",
    wrongTitle: "Os maiores erros",
    creditsTitle: "Fontes e notas",
    methodology: "Como funciona o modelo",
    current: "Ver a época atual",
    data: "Dados abertos",
  },
  en: {
    title: "Liga Portugal 2025-26",
    metaTitle: "Liga Portugal 2025-26 review",
    shortTitle: "2025-26 season",
    description:
      "FC Porto won Liga Portugal 2025-26 on 88 points, Sporting scored 89 goals and Benfica went unbeaten. Final table, xG and model review.",
    back: "Liga Portugal",
    kicker: "Season review",
    unavailable: "2025-26 season data unavailable.",
    standfirstA:
      "FC Porto won the title on 88 points (28 wins, four draws and two defeats). Sporting scored 89 goals, 23 more than the champions, posted the league’s best goal difference (+65) and finished six points behind. Benfica went all 34 matchdays unbeaten and came third, with 11 draws. Tondela and AVS went down.",
    tableTitle: "Final table",
    luckTitle: "Points above and below xG",
    luckIntro:
      "In each match, both teams’ xG gives probabilities of a win, draw and loss, and from them the expected points. The season total shows who took more or fewer points than their chances suggested.",
    luckNote:
      "The gap mixes three things we cannot separate: finishing, goalkeeping and chance. Nor do we know how much of it carries over to the next season.",
    raceTitle: "Title race through the season",
    reportTitle: "What the model got right and wrong",
    wrongTitle: "The biggest misses",
    creditsTitle: "Sources and notes",
    methodology: "How the model works",
    current: "See the current season",
    data: "Open data",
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
  return createPageMetadata({
    locale,
    path: `/desporto/liga/2025-26`,
    title: siteTitle(c.metaTitle),
    description: c.description,
  });
}

export default async function SeasonReviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== "en";
  const c = pt ? copy.pt : copy.en;
  const [review, stamps] = await Promise.all([loadSeasonReview(SEASON), loadForecastStamps(SEASON)]);
  const prov = forecastProvenance(stamps);

  if (!review) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <main id="main-content" tabIndex={-1}>
        <LigaSectionNav current="previsoes" locale={locale} />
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

  const luckEntries: LuckEntry[] = review.luck.map((r) => ({
    team: r.team,
    actualPts: r.points,
    expectedPts: r.xpts,
    delta: r.delta,
  }));

  const luckiest = review.overperformers[0];
  const unluckiest = review.underperformers[0];
  const bestFinishing = [...review.luck].sort((a, b) => b.finishing - a.finishing)[0];
  // The two best by xPts: a 1,2-point gap is a tie, not a ranking (MR2-V03).
  const xgLeaders = [...review.luck].sort((a, b) => b.xpts - a.xpts).slice(0, 2);
  const rc = review.report_card;
  const lastForecast = review.forecast_matchdays[review.forecast_matchdays.length - 1];
  // Which forecasts were published at the time and which were generated
  // afterwards in one batch, read from the files' own timestamps (F-H3).
  const inReview = new Set(review.forecast_matchdays);
  const published = prov.published.filter((md) => inReview.has(md));
  const reconstructed = prov.reconstructed.filter((md) => inReview.has(md));
  const batchDate = prov.reconstructedOn ? formatLongDate(prov.reconstructedOn, locale) : null;
  const model = prov.models.length === 1 ? modelPlainName(prov.models[0], locale) : null;
  const mdPhrase = (mds: number[]) =>
    pt
      ? `${mds.length === 1 ? "jornada" : "jornadas"} ${matchdayListPhrase(mds, locale)}`
      : `matchday${mds.length === 1 ? "" : "s"} ${matchdayListPhrase(mds, locale)}`;
  const provenance = pt
    ? [
        `Foram ${review.forecast_matchdays.length} previsões, todas feitas com ${model ?? "o modelo anterior"}.${published.length ? ` As ${published.length} das ${mdPhrase(published)} saíram na altura, depois de cada jornada.` : ""}${reconstructed.length ? ` As ${reconstructed.length} das ${mdPhrase(reconstructed)} foram geradas depois, num só lote${batchDate ? `, a ${batchDate}` : ""}: como os ficheiros não registam com que jogos cada uma foi ajustada, lê-as como reconstituições e não como previsões feitas na altura.` : ""}`,
      ]
    : [
        `There were ${review.forecast_matchdays.length} forecasts, all from ${model ?? "the previous model"}.${published.length ? ` The ${published.length} for ${mdPhrase(published)} were published at the time, after each round.` : ""}${reconstructed.length ? ` The ${reconstructed.length} for ${mdPhrase(reconstructed)} were generated afterwards in one batch${batchDate ? `, on ${batchDate}` : ""}: because the files do not record which matches each one used, read them as reconstructions rather than live forecasts.` : ""}`,
      ];

  // The two charts' frames (CLAUDE.md "Chart frame", audit UXD2-07): the
  // archived run named in the footer, its simulation count and the date of
  // its last forecast, all read from the files.
  const reviewStamps = stamps.filter((s) => inReview.has(s.matchday));
  const simCounts = Array.from(new Set(reviewStamps.map((s) => s.nSims).filter((n): n is number => n != null)));
  const lastStamp = reviewStamps.find((s) => s.matchday === lastForecast) ?? null;
  const raceSource = simCounts.length === 1
    ? pt
      ? `Modelo anterior do estimador.pt, ${formatInteger(simCounts[0], locale)} simulações por previsão`
      : `estimador.pt’s previous model, ${formatInteger(simCounts[0], locale)} simulations per forecast`
    : pt
      ? "Modelo anterior do estimador.pt"
      : "estimador.pt’s previous model";
  const raceUpdated = lastStamp?.timestamp
    ? pt
      ? `Última previsão: jornada ${lastForecast}, ${formatLongDate(lastStamp.timestamp, locale)}`
      : `Last forecast: matchday ${lastForecast}, ${formatLongDate(lastStamp.timestamp, locale)}`
    : undefined;
  const reviewUpdated = pt
    ? `Revisão gerada a ${formatLongDate(review.generated, locale)}`
    : `Review generated on ${formatLongDate(review.generated, locale)}`;

  // One decimal in the page's format, negatives with U+2212 (formatDecimal).
  const nf = (v: number, d = 1) => formatDecimal(v, locale, d);

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <LigaSectionNav current="previsoes" locale={locale} />
      <PageHero
        measure="wide"
        compact
        back={{ href: "/desporto/liga", label: c.back, locale }}
        eyebrow={c.kicker}
        title={c.title}
        lede={c.standfirstA}
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-10"><div className="max-w-5xl">
        {/* Headline numbers */}
        {/* The four numbers, each under an ink rule (no tiles). */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-6 mb-12">
          {[
            {
              value: `${review.table[0].points}`,
              label: pt
                ? `pontos do ${teamDisplayName(review.champion)}, campeão`
                : `points for champions ${teamDisplayName(review.champion)}`,
            },
            {
              value: `${review.table[1].gf}`,
              label: pt
                ? `golos do ${teamDisplayName(review.table[1].team)}, o melhor ataque, que ficou em segundo`
                : `goals for ${teamDisplayName(review.table[1].team)}, the best attack, who finished second`,
            },
            {
              value: `${review.table[2].drawn}`,
              label: pt
                ? `empates do ${teamDisplayName(review.table[2].team)}, que não perdeu um jogo`
                : `draws for ${teamDisplayName(review.table[2].team)}, who went unbeaten`,
            },
            {
              value: `${nf(Math.abs(unluckiest.delta))}`,
              label: pt
                ? `pontos abaixo do xG para o ${teamDisplayName(unluckiest.team)}, despromovido (finalização, guarda-redes e acaso)`
                : `points below xG for relegated ${teamDisplayName(unluckiest.team)} (finishing, goalkeeping and chance)`,
            },
          ].map((kpi) => (
            <div key={kpi.label} className="border-t border-ink pt-3">
              <div className="text-3xl font-display font-extrabold text-ink tabular-nums">
                {kpi.value}
              </div>
              <div className="text-xs text-stone-500 mt-1 leading-snug">{kpi.label}</div>
            </div>
          ))}
        </div>

        {/* Final table */}
        <section className="mb-14">
          <h2 className="text-2xl md:text-[28px] mb-1">{c.tableTitle}</h2>
          <p className="text-sm text-stone-500 mb-6 max-w-3xl">
            {pt
              ? `Os ${review.matches_played} jogos da época, com os pontos esperados (xPts) calculados a partir do xG de cada jogo e a diferença entre pontos reais e esperados.`
              : `All ${review.matches_played} matches, with expected points (xPts) computed from each match’s xG and the gap between real and expected points.`}
          </p>
          <FinalTable data={review} locale={locale} />
        </section>

        {/* Luck index */}
        <section className="mb-14">
          <h2 className="text-2xl md:text-[28px] mb-1">{c.luckTitle}</h2>
          <p className="text-sm text-stone-500 mb-6 max-w-3xl">{c.luckIntro}</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="border-t-2 border-emerald-700 pt-3">
              <div className="text-[12px] font-semibold text-graphite mb-1">
                {pt ? "Mais acima do xG" : "Furthest above xG"}
              </div>
              <p className="text-sm text-stone-700 leading-relaxed">
                {pt ? (
                  <>
                    O <strong>{teamDisplayName(luckiest.team)}</strong> somou{" "}
                    {luckiest.points} pontos com um xG que valia{" "}
                    {nf(luckiest.xpts)}, ou seja, <strong>{nf(luckiest.delta)}</strong> acima do
                    esperado, a maior diferença da Liga.{" "}
                    {xgLeaders.length === 2 && Math.abs(xgLeaders[0].xpts - xgLeaders[1].xpts) < 3
                      ? <>Pelo xG, o {teamDisplayName(xgLeaders[0].team)} e o {teamDisplayName(xgLeaders[1].team)} ficaram quase empatados ({nf(xgLeaders[0].xpts)} e {nf(xgLeaders[1].xpts)}).</>
                      : xgLeaders[0] ? <>A tabela do xG punha o {teamDisplayName(xgLeaders[0].team)} em primeiro.</> : null}{" "}
                    <Link href="/desporto/liga/metodologia#pontos-esperados-xpts" locale={locale} className="font-medium text-ink underline underline-offset-4">O que o xPts mede</Link>
                  </>
                ) : (
                  <>
                    <strong>{teamDisplayName(luckiest.team)}</strong> took{" "}
                    {luckiest.points} points from xG worth {nf(luckiest.xpts)},{" "}
                    <strong>{nf(luckiest.delta)}</strong> above expectation, the largest
                    gap in the league.{" "}
                    {xgLeaders.length === 2 && Math.abs(xgLeaders[0].xpts - xgLeaders[1].xpts) < 3
                      ? <>On xG, {teamDisplayName(xgLeaders[0].team)} and {teamDisplayName(xgLeaders[1].team)} were virtually level ({nf(xgLeaders[0].xpts)} and {nf(xgLeaders[1].xpts)}).</>
                      : xgLeaders[0] ? <>The xG table had {teamDisplayName(xgLeaders[0].team)} first.</> : null}{" "}
                    <Link href="/desporto/liga/metodologia#expected-points-xpts" locale={locale} className="font-medium text-ink underline underline-offset-4">What xPts measures</Link>
                  </>
                )}
              </p>
            </div>
            <div className="border-t-2 border-red-600 pt-3">
              <div className="text-[12px] font-semibold text-graphite mb-1">
                {pt ? "Mais abaixo do xG" : "Furthest below xG"}
              </div>
              <p className="text-sm text-stone-700 leading-relaxed">
                {pt ? (
                  <>
                    O <strong>{teamDisplayName(unluckiest.team)}</strong> desceu com{" "}
                    {unluckiest.points} pontos, quando o xG lhe dava {nf(unluckiest.xpts)}, o suficiente para o{" "}
                    {unluckiest.xpts_pos}.º lugar. Marcou {unluckiest.gf} golos em
                    oportunidades que valiam {nf(unluckiest.xgf)}, a pior finalização
                    da Liga.
                  </>
                ) : (
                  <>
                    <strong>{teamDisplayName(unluckiest.team)}</strong> went down on{" "}
                    {unluckiest.points} points when xG gave them {nf(unluckiest.xpts)}, enough for{" "}
                    {unluckiest.xpts_pos}th place. They scored {unluckiest.gf} goals from
                    chances worth {nf(unluckiest.xgf)}, the worst finishing in the league.
                  </>
                )}
              </p>
            </div>
            <div className="border-t-2 border-stone-400 pt-3">
              <div className="text-[12px] font-semibold text-graphite mb-1">
                {pt ? "Melhor finalização" : "Best finishing"}
              </div>
              <p className="text-sm text-stone-700 leading-relaxed">
                {pt ? (
                  <>
                    O <strong>{teamDisplayName(bestFinishing.team)}</strong> marcou{" "}
                    {bestFinishing.gf} golos a partir de {nf(bestFinishing.xgf)} de xG (
                    <strong>{formatSigned(bestFinishing.finishing, locale)}</strong> face ao esperado). Ficou em
                    segundo porque o Porto ganhou mais três jogos.
                  </>
                ) : (
                  <>
                    <strong>{teamDisplayName(bestFinishing.team)}</strong> scored{" "}
                    {bestFinishing.gf} goals from {nf(bestFinishing.xgf)} xG (
                    <strong>{formatSigned(bestFinishing.finishing, locale)}</strong> against expectation). They
                    finished second because Porto won three more matches.
                  </>
                )}
              </p>
            </div>
          </div>

          <DataCard
            title={pt ? "Pontos reais e pontos esperados (xPts) por clube" : "Real and expected points (xPts) by club"}
            source={pt
              ? `xG da FotMob, ${review.matches_played} jogos, e xPts calculados pelo estimador.pt`
              : `FotMob xG, ${review.matches_played} matches, and xPts computed by estimador.pt`}
            updated={reviewUpdated}
            methodologyHref={pt ? "/desporto/liga/metodologia#pontos-esperados-xpts" : "/desporto/liga/metodologia#expected-points-xpts"}
            methodologyLabel={pt ? "O que o xPts mede" : "What xPts measures"}
            locale={locale}
          >
            <LuckIndex
              entries={luckEntries}
              locale={pt ? "pt" : "en"}
              labels={{
                overperforming: pt ? "Acima do esperado" : "Above expectation",
                underperforming: pt ? "Abaixo do esperado" : "Below expectation",
                pointsShort: pt ? "pts reais" : "real pts",
                expectedShort: pt ? "esperados" : "expected",
              }}
            />
          </DataCard>
          <p className="text-xs text-stone-500 mt-4 max-w-3xl border-l-2 border-stone-200 pl-4">
            {c.luckNote}
          </p>
        </section>

        {/* Title race evolution */}
        <section className="mb-14">
          <h2 className="text-2xl md:text-[28px] mb-1">{c.raceTitle}</h2>
          <p className="text-sm text-stone-500 mb-6 max-w-3xl">
            {pt
              ? `Probabilidade de título atribuída pelo modelo anterior em cada previsão${simCounts.length === 1 ? `, com ${formatInteger(simCounts[0], locale)} simulações por jornada` : ""}.`
              : `Title probability from the previous model at each forecast${simCounts.length === 1 ? `, with ${formatInteger(simCounts[0], locale)} simulations per round` : ""}.`}
          </p>
          <DataCard
            title={pt ? "Probabilidade de título por jornada" : "Title probability by matchday"}
            source={raceSource}
            updated={raceUpdated}
            methodologyHref="/desporto/liga/metodologia"
            methodologyLabel={c.methodology}
            locale={locale}
          >
            <TitleRaceEvolution
              race={review.title_race}
              totalMatchdays={review.matchdays}
              locale={locale}
              reconstructed={reconstructed}
              outcomeLabel={
                pt
                  ? `As previsões terminam na jornada ${lastForecast}; as últimas ${review.matchdays - lastForecast} jornadas não foram simuladas. O ${teamDisplayName(review.champion)} foi campeão.`
                  : `Forecasts stop at matchday ${lastForecast}; the last ${review.matchdays - lastForecast} rounds were never simulated. ${teamDisplayName(review.champion)} won the title.`
              }
            />
          </DataCard>
        </section>

        {/* Report card */}
        {rc && (
          <section className="mb-14">
            <h2 className="text-2xl md:text-[28px] mb-3">{c.reportTitle}</h2>
            <div className="mb-6 max-w-3xl space-y-2 border-t border-rule pt-3 text-sm leading-relaxed text-stone-700">
              {provenance.map((line) => <p key={line.slice(0, 32)}>{line}</p>)}
              <p>
                {pt ? "As previsões de 2026-27 usam outro modelo, avaliado em " : "The 2026-27 forecasts use a different model, evaluated on "}
                <Link href="/desporto/liga/modelo" locale={locale} className="text-ink underline underline-offset-4">
                  {pt ? "modelo vs mercado" : "model vs market"}
                </Link>
                .
              </p>
            </div>
            <ReportCard data={review} locale={locale} reconstructed={reconstructed} />

            <div className="mt-8 border-l-2 border-stone-300 pl-4 max-w-3xl">
              <h3 className="text-sm font-bold text-stone-500 mb-2">
                {c.wrongTitle}
              </h3>
              <div className="text-sm text-stone-600 leading-relaxed space-y-3">
                {pt ? (
                  <>
                    <p>
                      O maior desvio foi com o Arouca. Na previsão reconstituída
                      da jornada 16, o modelo projetava-o para 29,6 pontos e dava-lhe 33% de probabilidade
                      de descer. Acabou em nono, com 42 pontos, um erro de 12,4 pontos.
                    </p>
                    <p>
                      Com o AVS foi sempre pessimista: na última previsão projetava 15,6 pontos
                      e o clube fez 21. O AVS desceu, mas o modelo já dava a descida como
                      praticamente certa na previsão reconstituída da jornada 8, demasiado cedo para
                      tanta certeza.
                    </p>
                    <p>
                      O modelo não usa xG e colocou o Porto como claro favorito durante toda
                      a época, enquanto os pontos esperados (xPts) deixavam o Sporting e o Porto
                      quase empatados (71,7 e 70,5).
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      The biggest miss was Arouca. In the reconstructed
                      matchday 16 forecast, the model projected them for 29.6 points with a 33% chance
                      of going down. They finished ninth on 42 points, an error of 12.4 points.
                    </p>
                    <p>
                      It was consistently too pessimistic on AVS: the last forecast had them on
                      15.6 points and they took 21. They went down, but the model already
                      treated relegation as near certain in the reconstructed matchday 8
                      forecast, far too early for that level of certainty.
                    </p>
                    <p>
                      The model does not use xG and had Porto clear favourites all season,
                      whereas expected points (xPts) left Sporting and Porto nearly level
                      (71.7 and 70.5).
                    </p>
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Small print */}
        <section className="pt-8 border-t border-stone-200">
          <h2 className="text-sm font-bold text-stone-500 mb-3">
            {c.creditsTitle}
          </h2>
          <p className="text-sm text-stone-500 leading-relaxed max-w-3xl">
            {pt
              ? `Classificação final a partir dos ${review.matches_played} jogos da época. Os xPts são calculados jogo a jogo por Poisson agregado sobre o xG da FotMob (${review.xg_matches_per_team} jogos por equipa, cobertura total) e não usam os parâmetros do modelo.${published.length ? ` As previsões das ${mdPhrase(published)} vêm dos ficheiros publicados na altura, sem recálculo.` : ""}${reconstructed.length ? ` As das ${mdPhrase(reconstructed)} foram reconstituídas depois${batchDate ? `, a ${batchDate}` : ""}.` : ""} Todas vêm do modelo anterior.`
              : `Final table from all ${review.matches_played} matches of the season. xPts are computed match by match using an aggregate Poisson over FotMob xG (${review.xg_matches_per_team} matches per team, full coverage) and do not use the model’s parameters.${published.length ? ` Forecasts for ${mdPhrase(published)} come from the files published at the time, with no later recalculation.` : ""}${reconstructed.length ? ` Those for ${mdPhrase(reconstructed)} were reconstructed afterwards${batchDate ? `, on ${batchDate}` : ""}.` : ""} All come from the previous model.`}
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
            <Link
              href="/desporto/liga"
              locale={locale}
              className="text-sm font-medium text-ink underline underline-offset-4 inline-flex min-h-11 items-center gap-1 group"
            >
              {c.current}
              <ArrowRight aria-hidden="true" className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              href="/desporto/liga/dados"
              locale={locale}
              className="text-sm font-medium text-ink underline underline-offset-4 inline-flex min-h-11 items-center gap-1 group"
            >
              {c.data}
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
