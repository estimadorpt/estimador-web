import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createPageMetadata } from '@/lib/metadata';
import { Header } from "@/components/Header";
import { RouteMessages } from "@/components/RouteMessages";
import { SiteFooter } from '@/components/SiteFooter';
import { loadLigaHistorical, loadUpcomingFixtures } from "@/lib/utils/football-data-loader";
import { loadEconomyDashboard, loadLegislativeNowcast, loadPresidentialData, loadForecastData } from "@/lib/utils/data-loader";
import { ECONOMY_PUBLISHED, economyState } from "@/lib/config/economy-status";
import { loadLastForecastRecord, loadNowcastHundred } from "@/lib/utils/home-loader";
import { loadParishRecord, loadPopulationMeta } from "@/lib/utils/population-data-loader";
import { homeLiga } from "@/lib/home-liga";
import { DEFAULT_PARISH, districtSentences, parishFacts } from "@/lib/home-parish";
import { districtRows } from "@/lib/nowcast-districts";
import { formatCount } from "@/lib/population/format";
import { CLUE_ORDER } from "@/lib/population/game";
import { getArticlesBySection, getMDXArticlesByLocale } from "@/lib/mdx-articles";
import { ALL_ELECTIONS } from "@/lib/config/elections";
import { homepageConfig, resolveHomepageLayout } from "@/lib/config/homepage";
import { LigaBlock } from "@/components/home/LigaBlock";
import { MysteryBlock } from "@/components/home/MysteryBlock";
import { ParishBlock } from "@/components/home/ParishBlock";
import { EconomyPanel } from "@/components/home/EconomyPanel";
import { ElectionsPanel, type ElectionSnapshot } from "@/components/home/ElectionsPanel";
import { NightHero } from "@/components/home/NightHero";
import { NowcastHero } from "@/components/home/NowcastHero";
import { setRequestLocale } from '@/i18n/request-locale';
import { CONTAINER_CLASS } from '@/components/brand/Container';
import { TextLink } from '@/components/brand/TextLink';
import { ReadingRule } from "@/components/instrument";
import { brandLine } from '@/lib/brand/descriptor';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  return createPageMetadata({
    locale,
    path: '/',
    title: t("meta.homepageTitle"),
    description: t("meta.defaultDescription"),
  });
}

/**
 * The published data behind a configured election, or null when there is none.
 * Only read in election mode; standard mode never touches the election files.
 */
async function electionSnapshot(id: string): Promise<ElectionSnapshot | null> {
  if (id === 'presidential-2026') {
    const data = await loadPresidentialData();
    const forecast = (data as { forecast?: { updated_at?: string; candidates?: Array<{ name: string; mean: number; ci_lower?: number; ci_upper?: number }> } }).forecast;
    if (!forecast?.candidates?.length) return null;
    const leader = [...forecast.candidates].sort((a, b) => b.mean - a.mean)[0];
    return { id, updatedAt: forecast.updated_at, leader: { name: leader.name, mean: leader.mean, lo: leader.ci_lower, hi: leader.ci_upper } };
  }
  if (id === 'parliamentary-2025') {
    const data = await loadForecastData();
    return data.seatData.length ? { id } : null;
  }
  return null;
}

/** Where a reader goes next, under the blocks. */
const MORE = [
  { href: '/eleicoes/simulador', pt: 'Simulador de mandatos', en: 'Seat simulator' },
  { href: '/desporto/liga/jogo-previsoes', pt: 'Contra o Modelo', en: 'Beat the Model' },
  { href: '/populacao/dados', pt: 'Dados da população', en: 'Population data' },
  { href: '/metodologia', pt: 'Metodologia', en: 'Methodology' },
] as const;

/**
 * The homepage: one thing to do with each model, each in the form that suits it. In nowcast
 * mode (the shipped setting, src/lib/config/homepage.ts) the live legislative estimate leads
 * as one hundred possible results; then a parish on the map, a football club's season line
 * and today's mystery parish, side by side from 1200px. Without the estimate's files the
 * blocks stand under the masthead with the elections channel after them; in election mode the
 * configured election leads instead, and on an election's two days the live night does. The economy appears only once it publishes. Every
 * number on the page comes from the loaders; nothing is typed in.
 */
export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'home' });
  const pt = locale !== 'en';
  const lang = pt ? 'pt' : 'en';
  const config = homepageConfig();

  // The economy feed is not shipped while the section is in preparation, so it
  // is only read once the flag is on.
  const [history, upcoming, economy, populationMeta, parish] = await Promise.all([
    loadLigaHistorical(),
    loadUpcomingFixtures(),
    ECONOMY_PUBLISHED ? loadEconomyDashboard() : Promise.resolve(null),
    loadPopulationMeta(),
    loadParishRecord(DEFAULT_PARISH),
  ]);
  // The editorial flag first (src/lib/config/economy-status.json), then the
  // staleness guard: fresh data alone never puts a number on the homepage.
  const economyNow = economyState(economy?.as_of ?? economy?.vintage_date);

  const snapshot = config.mode === 'election' && config.election ? await electionSnapshot(config.election) : null;
  // Read once for the page: the lead in nowcast mode, else the first block of the
  // elections channel. A configured election on the lead shows neither, and an election's
  // two days allow no figure that comes from polls.
  const nowcast = snapshot || config.mode === 'night' ? null : await loadLegislativeNowcast();
  const live = nowcast?.available ? nowcast : null;
  const hundred = config.mode === 'nowcast' && live ? await loadNowcastHundred(live) : null;
  const layout = resolveHomepageLayout(config, { electionHasData: id => snapshot?.id === id, nowcastAvailable: hundred !== null });
  if (layout.fallback) console.warn(`[homepage] ${config.mode} mode requested${config.mode === 'election' ? ` (${config.election ?? 'no id'})` : ''} but ${layout.fallback}; using the standard layout`);
  const current = layout.election && snapshot ? { election: layout.election, snapshot } : null;
  const lead = layout.nowcast && live && hundred ? { nowcast: live, hundred, record: await loadLastForecastRecord() } : null;

  const liga = homeLiga(history, upcoming, locale);
  const recipes = populationMeta ? Object.fromEntries(CLUE_ORDER.flat().map(r => [r, populationMeta.recipes[r]])) : null;
  const districts = live ? districtSentences(districtRows(live.districtForecast, live.contestedSeats), lang) : {};

  const economyArticle = getArticlesBySection('economics', locale)[0] ?? null;
  const latestArticle = getMDXArticlesByLocale(locale)[0] ?? null;

  return (
    <RouteMessages route="/" locale={locale}>
    <div className="min-h-screen bg-paper">
      <Header />
      {/* The shared container (UXD2-14): the rules, the blocks and the
          header's logo start at the same x. */}
      <main id="main-content" tabIndex={-1} className={`${CONTAINER_CLASS} pt-4 outline-none min-[900px]:pt-6`}>
        {layout.night ? <NightHero locale={lang} /> : lead ? (
          <NowcastHero locale={locale} {...lead} />
        ) : (
          // Without the estimate's finding the page is named by what the site is, with the
          // three marks its figures use.
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <h1 className="font-sans tracking-normal text-sm font-semibold leading-5">{brandLine(locale)}</h1>
            <p className="text-sm leading-5 text-graphite"><ReadingRule locale={locale} /></p>
          </div>
        )}

        {current && (
          <div className="mt-6">
            <ElectionsPanel locale={locale} variant="lead" elections={ALL_ELECTIONS} current={current} />
          </div>
        )}

        {/* One column with a rule over each block on a phone, two with the game across the
            page from 900px, three from 1200px. Blocks side by side share five rows
            (HOME_BLOCK), so they end on one line; the drawings' row takes the slack. */}
        <div className="mt-5 grid border-ink min-[900px]:mt-7 min-[900px]:grid-cols-2 min-[900px]:gap-x-10 min-[900px]:grid-rows-[auto_auto_1fr_auto_auto] min-[900px]:border-t min-[1200px]:grid-cols-3 [&>*]:border-ink [&>*]:pb-5 [&>*]:pt-4 max-[899.98px]:[&>*]:border-t min-[900px]:[&>*]:pt-5 min-[900px]:max-[1199.98px]:[&>*:last-child]:col-span-2 min-[900px]:max-[1199.98px]:[&>*:last-child]:border-t">
          {parish?.place && populationMeta && (
            <ParishBlock
              locale={lang}
              initial={{ code: parish.code, name: parish.place.name, municipality: parish.place.municipality_name, region: parish.place.region_name, facts: parishFacts(parish, lang) }}
              districts={districts}
              parishCount={formatCount(populationMeta.counts.parishes, lang)}
            />
          )}
          {liga ? <LigaBlock locale={locale} liga={liga} /> : (
            <section aria-labelledby="home-liga">
              <h2 id="home-liga" className="text-xl">Liga Portugal</h2>
              <p className="mt-2 text-base text-graphite">{t('footballUnavailable')}</p>
            </section>
          )}
          {recipes && <MysteryBlock locale={lang} recipes={recipes} />}
        </div>

        {!lead && !current && !layout.night && (
          <div className="mt-10">
            <ElectionsPanel locale={locale} variant="support" elections={ALL_ELECTIONS} current={null} nowcast={nowcast} />
          </div>
        )}

        {ECONOMY_PUBLISHED && (
          <div className="mt-10">
            <EconomyPanel locale={locale} economy={economy} state={economyNow} article={economyArticle} />
          </div>
        )}

        <nav aria-label={pt ? 'Mais no site' : 'More on the site'} className="mt-2 border-t border-ink pt-2">
          <ul className="flex flex-wrap gap-x-6">
            {MORE.map(link => <li key={link.href}><TextLink href={link.href} locale={locale} className="text-base">{link[lang]}</TextLink></li>)}
            {latestArticle && <li><TextLink href={`/artigos/${latestArticle.slug}`} locale={locale} className="text-base">{latestArticle.title}</TextLink></li>}
          </ul>
        </nav>
      </main>
      <SiteFooter locale={locale} />
    </div>
    </RouteMessages>
  );
}
