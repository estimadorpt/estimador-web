import { createPageMetadata } from '@/lib/metadata';
import { Header } from "@/components/Header";
import { SiteFooter } from '@/components/SiteFooter';
import { getTranslations } from 'next-intl/server';
import { setRequestLocale } from '@/i18n/request-locale';
import { PageHero } from '@/components/PageHero';
import type { Metadata } from 'next';
import { readFileSync, existsSync } from 'fs';
import path from 'path';
import { MDXRemote } from 'next-mdx-remote/rsc';
import { getMDXComponents } from '@/mdx-components';
import { loadEconomyDashboard, loadJsonData } from '@/lib/utils/data-loader';
import { NOWCAST_DIR, nowcastProblems, type NowcastFile } from '@/lib/legislative-nowcast';
import { formatElectionLongDate } from '@/lib/election-display';
import { loadLigaPlayers, loadLigaSummary } from '@/lib/utils/football-data-loader';
import { formatLongDate } from '@/lib/football-format';
import { ECONOMY_PUBLISHED, economyState, type EconomyState } from '@/lib/config/economy-status';
import { Link } from '@/i18n/routing';
import { fmtDate } from '@/lib/utils/economy-format';
import { POPULATION_PUBLISHED, POPULATION_RELEASE } from '@/lib/config/population';
import { formatDay } from '@/components/population/quality/copy';
import { HONESTY } from '@/lib/population/labels';
import { playerSeasonReach } from '@/lib/utils/player-pages';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });

  return createPageMetadata({
    locale,
    path: '/sobre',
    title: t('meta.aboutTitle'),
    description: t('meta.aboutDescription'),
  });
}

function getAboutPath(locale: string): string {
  return path.join(process.cwd(), 'src/content/about', `${locale}.mdx`);
}

function getAboutContent(locale: string): { content: string; actualLocale: string } {
  // Try preferred locale first
  let mdxPath = getAboutPath(locale);

  if (existsSync(mdxPath)) {
    return {
      content: readFileSync(mdxPath, 'utf8'),
      actualLocale: locale
    };
  }

  // Fallback to Portuguese
  if (locale !== 'pt') {
    mdxPath = getAboutPath('pt');
    if (existsSync(mdxPath)) {
      return {
        content: readFileSync(mdxPath, 'utf8'),
        actualLocale: 'pt'
      };
    }
  }

  // Fallback to English
  mdxPath = getAboutPath('en');
  if (existsSync(mdxPath)) {
    return {
      content: readFileSync(mdxPath, 'utf8'),
      actualLocale: 'en'
    };
  }

  throw new Error('No about content found');
}

/**
 * The one status list on /sobre (`<EstadoAtual />` in the MDX): every section
 * in the order of what is live, each with its status, what it is and where its
 * method is explained. Only the economy's status is derived (`economyState`:
 * the editorial flag, then the staleness guard /economia itself uses), so that
 * line cannot drift from what the section shows. The Liga's player cut-off
 * is read from players.json, the season its fit ends with (audit CL2-02), and
 * its status names the latest forecast's round and date (FR3V-M3). The
 * rest is stable editorial fact (CLAUDE.md, "Sections"), not something a
 * loader here can compute.
 */
function EstadoAtual({
  economyNow,
  economyDateLabel,
  playerSeason,
  ligaLatest,
  nowcastLatest,
  locale,
}: {
  economyNow: EconomyState;
  economyDateLabel: string | null;
  /** The last season in the player models' fit ("2025-26"), or null. */
  playerSeason: string | null;
  /** The latest Liga forecast: the round it follows and when it was updated, or null. */
  ligaLatest: { matchday: number; updated: string } | null;
  /** The live legislative nowcast's run day and last poll (formatted), or null. */
  nowcastLatest: { estimate: string; lastPoll: string } | null;
  locale: string;
}) {
  const pt = locale !== 'en';
  // Dated like the population row: which forecast is live, and from when
  // (FR3V-M3), read from the file the Liga page reads.
  const ligaStatus = ligaLatest
    ? (pt
        ? `Publicada. Última previsão a ${ligaLatest.updated}, depois da jornada ${ligaLatest.matchday}.`
        : `Published. Latest forecast on ${ligaLatest.updated}, after matchday ${ligaLatest.matchday}.`)
    : (pt
        ? 'Publicada, com uma previsão nova a cada jornada.'
        : 'Published, with a new forecast every matchday.');
  const economyStatus = economyNow === 'preparing'
    ? (pt ? 'Em preparação. Ainda não publicámos leituras da economia.' : 'In preparation. We have not published any readings of the economy yet.')
    : economyNow === 'paused'
    ? (pt
        ? `Em pausa${economyDateLabel ? `, última leitura a ${economyDateLabel}` : ''}.`
        : `Paused${economyDateLabel ? `, last reading ${economyDateLabel}` : ''}.`)
    : (pt
        ? `Publicada${economyDateLabel ? `, atualizada a ${economyDateLabel}` : ''}.`
        : `Published${economyDateLabel ? `, updated ${economyDateLabel}` : ''}.`);

  const items: { label: string; href: string; status: string; text: string; method: { href: string; label: string } }[] = [
    {
      label: pt ? 'População' : 'Population',
      href: '/populacao',
      status: pt
        ? `Publicada. Versão ${POPULATION_RELEASE}, de ${formatDay(POPULATION_PUBLISHED, 'pt')}, feita com os Censos 2021.`
        : `Published. Release ${POPULATION_RELEASE}, dated ${formatDay(POPULATION_PUBLISHED, 'en')}, built on the 2021 Census.`,
      // The producer's positioning sentence verbatim (HONESTY.positioning), then
      // which parishes "every parish" means, as a sentence of its own.
      text: pt
        ? `${HONESTY.positioning.pt} São as 3 092 freguesias dos Censos 2021 (limites da CAOP 2021). As pessoas e os agregados são gerados, não são reais. Podes procurar a tua freguesia, jogar a Freguesia misteriosa do dia e fazer download dos microdados.`
        : `${HONESTY.positioning.en} That is the 3,092 parishes of the 2021 Census (CAOP 2021 boundaries). The people and households are generated, not real. You can look up your parish, play the daily Mystery parish and download the microdata.`,
      method: { href: '/populacao/metodologia', label: pt ? 'Metodologia da população' : 'Population methodology' },
    },
    {
      label: 'Liga Portugal',
      href: '/desporto/liga',
      status: ligaStatus,
      text: pt
        ? `Um modelo bayesiano simula milhares de épocas para estimar a classificação final, as probabilidades de título e de despromoção e o que cada jogo muda nessas contas.${playerSeason ? ` Outros modelos avaliam os jogadores, com uma métrica para cada dimensão. Os de finalização e de contribuição ofensiva ${playerSeason}.` : ''}`
        : `A Bayesian model simulates thousands of seasons to estimate the final table, the title and relegation probabilities and what each match does to them.${playerSeason ? ` Other models rate the players, with one metric per dimension. The finishing and attacking contribution models ${playerSeason}.` : ''}`,
      method: { href: '/desporto/liga/metodologia', label: pt ? 'Metodologia da Liga Portugal' : 'Liga Portugal methodology' },
    },
    ...(nowcastLatest ? [{
      label: pt ? 'Próximas legislativas' : 'Next parliamentary election',
      href: '/eleicoes/proximas-legislativas',
      status: pt
        ? `Publicada. Estimativa de ${nowcastLatest.estimate}, com sondagens até ${nowcastLatest.lastPoll}.`
        : `Published. Estimate of ${nowcastLatest.estimate}, with polls up to ${nowcastLatest.lastPoll}.`,
      text: pt
        ? 'Não há eleições marcadas. A estimativa usa as sondagens publicadas desde as legislativas de 2025 e diz quantos votos e deputados teria cada partido se a votação fosse no dia da última. É refeita sempre que sai uma sondagem.'
        : 'No election has been called. The estimate uses the polls published since the 2025 election and says how many votes and seats each party would have if the vote were on the day of the latest one. It is redone whenever a new poll comes out.',
      method: { href: '/eleicoes/proximas-legislativas/metodologia', label: pt ? 'Como lemos as sondagens' : 'How we read the polls' },
    }] : []),
    {
      label: pt ? 'Eleições presidenciais 2026' : 'Presidential election 2026',
      href: '/eleicoes/presidenciais',
      status: pt ? 'Arquivo. Fica como foi publicada.' : 'Archive. It stays as published.',
      text: pt
        ? 'As previsões que publicámos para as duas voltas, com as sondagens dessa altura e a evolução de cada candidato. O modelo também estimou o desvio habitual de cada empresa de sondagens, mas ficou muito perto de zero e não o mostramos.'
        : 'The forecasts we published for both rounds, with the polls of the time and each candidate’s trend. The model also estimated each pollster’s usual deviation, but it came out very close to zero and we do not show it.',
      method: { href: '/eleicoes/metodologia', label: pt ? 'Metodologia das eleições' : 'Election methodology' },
    },
    {
      label: pt ? 'Eleições legislativas 2025' : 'Parliamentary election 2025',
      href: '/eleicoes/legislativas',
      status: pt ? 'Arquivo. Fica como foi publicada.' : 'Archive. It stays as published.',
      text: pt
        ? 'Quantos deputados o modelo dava a cada partido, distrito a distrito, com os mandatos em disputa e o desvio habitual de cada empresa de sondagens.'
        : 'How many seats the model gave each party, district by district, with the seats in play and each pollster’s usual deviation.',
      method: { href: '/eleicoes/metodologia', label: pt ? 'Metodologia das eleições' : 'Election methodology' },
    },
    {
      label: pt ? 'Economia' : 'Economy',
      href: '/economia',
      status: economyStatus,
      text: pt
        ? 'Indicadores da atividade, do emprego e da inflação em Portugal. Por agora só há explicações sobre como os ler.'
        : 'Indicators of activity, jobs and inflation in Portugal. For now there are only explanations of how to read them.',
      method: { href: '/economia/metodologia', label: pt ? 'Metodologia da economia' : 'Economy methodology' },
    },
  ];

  // One rule between items and none doubled at the end: the MDX's "---"
  // closes the list (CL2-11). The id is the mission paragraph's link target.
  return (
    <ul id="o-que-esta-publicado" className="mb-5 list-none divide-y divide-line border-t border-line pl-0">
      {items.map(item => (
        // Full width, so each rule between items is as long as the list's own (CL2-11).
        <li key={item.href} className="max-w-none py-5">
          {/* Stand-alone links, so a thumb-sized target on a phone (UXM3-07). */}
          <h3 className="m-0 text-lg">
            <Link href={item.href} locale={locale} className="tap-target text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">{item.label}</Link>
          </h3>
          <p className="mt-1 font-sans text-sm font-semibold text-graphite">{item.status}</p>
          <p className="mt-2">{item.text}</p>
          <p className="mt-1 font-sans text-sm">
            <Link href={item.method.href} locale={locale} className="tap-target text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">{item.method.label}</Link>
          </p>
        </li>
      ))}
    </ul>
  );
}

export default async function AboutPage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });

  const { content: mdxContent, actualLocale } = getAboutContent(locale);

  // The one status this page derives rather than restates: the economy's,
  // with the guard /economia uses. Everything else is editorial fact.
  // The feed is not shipped while the section is in preparation.
  const economyData = ECONOMY_PUBLISHED ? await loadEconomyDashboard() : null;
  const economyDateIso = economyData?.as_of ?? economyData?.vintage_date;
  const economyNow = economyState(economyDateIso);
  const economyDateLabel = economyData?.vintage_date ? fmtDate(economyData.vintage_date, locale) : null;
  // The player models' cut-off, the same season /desporto/liga/jogadores and
  // the Liga methodology name (CL2-02).
  const [players, ligaSummary] = await Promise.all([loadLigaPlayers(), loadLigaSummary()]);
  // "vão até ao fim da época 2025-26", or "incluem a época 2026-27, em curso".
  const playerSeason = playerSeasonReach(players?.generated_from?.seasons, locale);
  // The latest forecast's round and update date, as the Liga page's status line has them.
  const ligaUpdated = ligaSummary?.timestamp ? formatLongDate(ligaSummary.timestamp, locale) : '';
  const ligaLatest = ligaSummary && ligaUpdated ? { matchday: ligaSummary.matchday, updated: ligaUpdated } : null;
  // The live nowcast's dates, from the file its page reads; no row when the file is missing or refused.
  const nowcast = await loadJsonData<NowcastFile>('nowcast.json', NOWCAST_DIR).catch(() => null);
  const nowcastLatest = nowcast && nowcastProblems(nowcast).length === 0
    ? { estimate: formatElectionLongDate(nowcast.run.as_of, locale), lastPoll: formatElectionLongDate(nowcast.run.last_poll, locale) }
    : null;

  const components = getMDXComponents({
    EstadoAtual: () => (
      <EstadoAtual economyNow={economyNow} economyDateLabel={economyDateLabel} playerSeason={playerSeason} ligaLatest={ligaLatest} nowcastLatest={nowcastLatest} locale={locale} />
    ),
  });

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main id="main-content" tabIndex={-1}>
        {/* The lede says who makes the site; the descriptor is already in
            this page's footer, so it is not stated a third time (CL2-16). */}
        <PageHero
          measure="reading"
          compact
          title={t('about.title')}
          lede={locale === 'en'
            ? 'An independent project by Bernardo Caldas, with data and models about Portugal.'
            : 'Um projeto independente de Bernardo Caldas, com dados e modelos sobre Portugal.'}
        />

        <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4 md:pb-12 md:pt-6"><div className="max-w-3xl">
        {/* Locale Notice (if fallback) */}
        {actualLocale !== locale && (
          <p className="mb-6 border-t border-rule pt-3 text-sm text-amber-800">
            <strong className="font-semibold">{locale === 'en' ? 'Note:' : 'Nota:'}</strong>{' '}
            {locale === 'en'
              ? `This page is only available in Portuguese. Showing Portuguese version.`
              : `Esta página apenas está disponível em português.`
            }
          </p>
        )}

        {/* The first heading sits under the hero's rule at the section gap,
            not at a heading's full top margin (CL2-11). */}
        <article className="article-body max-w-none [&>:first-child]:!mt-0" lang={actualLocale}>
          <MDXRemote source={mdxContent} components={components} />
        </article>
        </div></div>
      </main>

      <SiteFooter locale={locale} />
    </div>
  );
}
