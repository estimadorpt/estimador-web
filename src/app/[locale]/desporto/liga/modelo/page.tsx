import { createPageMetadata, siteTitle } from '@/lib/metadata';
import { Header } from "@/components/Header";
import { PageHero } from '@/components/PageHero';
import { LigaSectionNav } from "@/components/football/LigaSectionNav";
import { SiteFooter } from '@/components/SiteFooter';
import { Link } from "@/i18n/routing";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { loadLigaData, loadLigaMarketScorecard } from "@/lib/utils/football-data-loader";
import { MarketScorecard } from "@/components/charts/football/MarketScorecard";
import type { MarketScorecardData } from "@/components/charts/football/MarketScorecard";
import {
  evaluatesCurrentModel,
  marketSourcesPhrase,
  scorecardSeasonRange,
} from "@/lib/football-scorecard";
import {
  gamesOfMatchdays,
  leadVerdictSentence,
  modelPlainName,
  pointsCalibrationSentence,
  predictedMatchday,
  selectionCaveat,
  titleCalibrationParagraphs,
  TITLE_CALIBRATION,
} from "@/lib/football-model-evaluation";
import { CURRENT_LIGA_SEASON } from "@/lib/config/football";
import { formatInteger, formatLongDate } from "@/lib/football-format";
import type { Metadata } from "next";
import { setRequestLocale } from '@/i18n/request-locale';

// Every count, range and verdict on this page is read from
// market_scorecard.json, and the evaluated model is named from its `model`
// field, so the page cannot describe a different model from the one it
// evaluated (site review FB-05, 5 October 2026). Reader copy names the model
// in plain words; the codename stays on /dados (audit M-10, SP-16).

function summary(
  sc: MarketScorecardData,
  forecastModel: string | null,
  locale: string,
) {
  const pt = locale !== "en";
  const range = scorecardSeasonRange(sc, locale);
  const sources = marketSourcesPhrase(sc.market_sources, locale);
  const shin = /shin/i.test(sc.market);
  const mds = sc.checkpoints.map(predictedMatchday);
  const same = evaluatesCurrentModel(sc.model, forecastModel);
  const evaluated = modelPlainName(sc.model, locale);
  const current = forecastModel ? modelPlainName(forecastModel, locale) : null;
  // One sentence, from the same verdicts as the three cards below: the
  // cards are the one full statement of the result (audit MR2-18, UXD2-17).
  const lead = leadVerdictSentence(sc, locale);

  const which = same
    ? pt
      ? `O modelo avaliado é ${evaluated}, o mesmo que produz as previsões do site.`
      : `The model evaluated is ${evaluated}, the same one producing the site’s forecasts.`
    : pt
      ? `Avaliámos ${evaluated}. As previsões publicadas usam ${current ?? "outro modelo"}, que ainda não passou por esta comparação com o mercado.`
      : `This evaluation covers ${evaluated}. The published forecasts come from ${current ?? "another model"}, which has not yet been tested against the market.`;

  return {
    same,
    which,
    lead,
    intro: pt
      ? `Testámos ${formatInteger(sc.n, locale)} jogos de ${sc.n_seasons} épocas (${range}). ${lead}`
      : `We tested ${formatInteger(sc.n, locale)} matches across ${sc.n_seasons} seasons (${range}). ${lead}`,
    // What the page finds, not a claim the model is "à frente" anywhere
    // (audit FA2-09): the verdicts come from the file.
    description: pt
      ? `Modelo vs linha de fecho (${formatInteger(sc.n, locale)} jogos): ${lead.charAt(0).toLowerCase()}${lead.slice(1)}`
      : `Model vs closing line (${formatInteger(sc.n, locale)} matches): ${lead.charAt(0).toLowerCase()}${lead.slice(1)}`,
    footnote: pt
      ? `Avaliámos ${formatInteger(sc.n, locale)} jogos em ${sc.n_seasons} épocas (${range}), distribuídos por ${mds.length} jornadas (${gamesOfMatchdays(mds, locale)}). Cada jornada é prevista só com os jogos disputados até à anterior. As probabilidades do mercado vêm das cotações de fecho publicadas pela football-data.co.uk${sources ? ` (${sources})` : ""}${shin ? ", sem margem pelo método de Shin" : ""}. Avaliação gerada a ${formatLongDate(sc.generated_at, locale)}.`
      : `We scored ${formatInteger(sc.n, locale)} matches over ${sc.n_seasons} seasons (${range}), across ${mds.length} matchdays (${gamesOfMatchdays(mds, locale)}). Each matchday is forecast using only games played up to the round before. Market probabilities come from closing odds published by football-data.co.uk${sources ? ` (${sources})` : ""}${shin ? ", with the margin removed by Shin’s method" : ""}. Evaluation generated on ${formatLongDate(sc.generated_at, locale)}.`,
    // The evaluation is retrospective and not independent of the model's
    // choice (audit MR2-V01, FRESH-V1).
    selection: selectionCaveat(CURRENT_LIGA_SEASON, locale),
  };
}

const copy = {
  pt: {
    title: "Modelo vs mercado",
    fallbackDescription: "O modelo da Liga Portugal comparado com a linha de fecho das casas de apostas.",
    back: "Liga Portugal",
    kicker: "Avaliação do modelo",
    standfirstA:
      "Comparamos o modelo com a linha de fecho das casas de apostas, as probabilidades antes do apito inicial. Não publicamos cotações nem sugestões de aposta.",
    caveat:
      "Uma diferença abaixo de duas vezes o erro padrão pode ser acaso e conta como empate técnico.",
    unavailable: "Dados de avaliação indisponíveis.",
    evaluated: "Modelo avaliado",
    footnoteTitle: "Dados e método da avaliação",
    methodology: "Como funciona o modelo",
    // The title-calibration finding, as the methodology heads it; the label
    // stands in if a re-run of the assessment no longer supports it.
    calibrationFinding: "Quem lidera ganha o título mais vezes do que o modelo diz",
    calibrationTitle: "Probabilidades de título",
    calibrationScope:
      "A comparação com o mercado avalia apenas resultados de jogos individuais. As probabilidades de título e despromoção têm de ser verificadas à parte.",
    pointsTitle: "Intervalos de pontos finais",
  },
  en: {
    title: "Model vs market",
    fallbackDescription: "The Liga Portugal model compared with the bookmakers’ closing line.",
    back: "Liga Portugal",
    kicker: "Model evaluation",
    standfirstA:
      "We compare the model with the bookmakers’ closing line, the probabilities before kick-off. We publish no odds and no betting advice.",
    caveat:
      "A gap under twice its standard error can be chance alone and counts as a statistical tie.",
    unavailable: "Evaluation data unavailable.",
    evaluated: "Model evaluated",
    footnoteTitle: "Evaluation data and method",
    methodology: "How the model works",
    calibrationFinding: "Leaders win the title more often than the model says",
    calibrationTitle: "Title probabilities",
    calibrationScope:
      "The market comparison tests single matches only. Title and relegation chances have to be checked separately.",
    pointsTitle: "Final points ranges",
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
  const [scorecard, { prediction }] = await Promise.all([loadLigaMarketScorecard(), loadLigaData()]);
  return createPageMetadata({
    locale,
    path: `/desporto/liga/modelo`,
    // A colon, not a second separator before the site suffix (SP2-11).
    title: siteTitle(`${c.title}: Liga Portugal`),
    description: scorecard
      ? summary(scorecard, prediction?.model ?? null, locale).description
      : c.fallbackDescription,
  });
}

export default async function LigaModelPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const c = locale === "en" ? copy.en : copy.pt;
  const [scorecard, { prediction }] = await Promise.all([loadLigaMarketScorecard(), loadLigaData()]);
  const s = scorecard ? summary(scorecard, prediction?.model ?? null, locale) : null;
  const points = pointsCalibrationSentence(scorecard?.calibration ?? null, locale);

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <LigaSectionNav current="modelo" locale={locale} />
        <PageHero
          measure="wide"
          compact
          back={{ href: "/desporto/liga", label: c.back, locale }}
          eyebrow={c.kicker}
          title={c.title}
          lede={c.standfirstA}
          meta={scorecard ? (
            <span>
              {c.evaluated}: <strong className="font-semibold text-ink">{modelPlainName(scorecard.model, locale)}</strong>
            </span>
          ) : undefined}
        />

        <div className="mx-auto w-full max-w-7xl px-4 py-10"><div className="max-w-5xl">
          {s && (
            <div className="max-w-3xl space-y-4 mb-10">
              {!s.same && (
                <p className="text-base text-stone-800 leading-relaxed border-l-2 border-amber-400 pl-4">
                  {s.which}
                </p>
              )}
              <p className="text-lg text-stone-800 leading-relaxed font-medium">{s.intro}</p>
              <p className="text-sm text-stone-500 leading-relaxed border-l-2 border-stone-200 pl-4">
                {c.caveat} {s.selection}
              </p>
            </div>
          )}

          {scorecard ? (
            <MarketScorecard data={scorecard} locale={locale} />
          ) : (
            <p className="text-stone-500 py-10">{c.unavailable}</p>
          )}

          {/* What this page does not evaluate (audit F-H2, X-01). */}
          <section className="mt-12 max-w-3xl" aria-labelledby="calibracao-titulo">
            <h2 id="calibracao-titulo" className="text-2xl md:text-[28px] mb-3">
              {TITLE_CALIBRATION.leadersWonClean > TITLE_CALIBRATION.modelMeanClean ? c.calibrationFinding : c.calibrationTitle}
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed mb-4">{c.calibrationScope}</p>
            <p className="mb-4 border-t border-rule pt-2 text-sm font-medium leading-relaxed text-amber-800">
              {t("football.titleCalibrationCaveat")}
            </p>
            <div className="space-y-3 text-sm text-stone-600 leading-relaxed">
              {titleCalibrationParagraphs(locale).map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
            </div>
            {points && (
              <>
                <h3 className="text-lg text-stone-900 mt-8 mb-2">{c.pointsTitle}</h3>
                <p className="text-sm text-stone-600 leading-relaxed">{points}</p>
              </>
            )}
          </section>

          <section className="mt-12 pt-8 border-t border-rule">
            <h2 className="text-sm font-bold text-stone-500 mb-3">
              {c.footnoteTitle}
            </h2>
            {/* The selection caveat is said once, in the callout at the top
                (audit UXD2-17). */}
            {s && (
              <p className="text-sm text-stone-600 leading-relaxed max-w-3xl">
                {s.footnote} {s.which}
              </p>
            )}
            <div className="mt-5">
              <Link
                href="/desporto/liga/metodologia"
                locale={locale}
                className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink underline underline-offset-4"
              >
                {c.methodology}
                <ArrowRight aria-hidden="true" className="w-4 h-4" />
              </Link>
            </div>
          </section>
        </div></div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
