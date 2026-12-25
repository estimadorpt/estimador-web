import { createPageMetadata } from '@/lib/metadata';
import { leftBlocParties, rightBlocParties, majorityThreshold } from "@/lib/config/blocs";
import { partyColors } from "@/lib/config/colors";
import { OFFICIAL_RESULTS, PARLIAMENTARY_2025, PARLIAMENTARY_2025_FORECAST_CUTOFF } from "@/lib/config/elections";
import { loadParliamentaryArchive, loadSimulatorData, loadVoterGroups } from "@/lib/utils/data-loader";
import { closeLastSeats } from "@/lib/simulator/last-seats";
import { circleName } from "@/lib/simulator/circle-names";
import { formatElectionLongDate, formatElectionNumber, formatElectionPercent, formatElectionProbabilityText, pollsterDisplayName, sortByPartyOrder } from "@/lib/election-display";
import { closeLeads } from "@/lib/election-aggregates";
import { electionMethodHref } from "@/lib/election-methodology";
import { ProbabilityFigure } from "@/components/charts/ProbabilityFigure";
import { PollingChart } from "@/components/charts/PollingChart";
import { SeatChart } from "@/components/charts/SeatChart";
import { DistrictSummary } from "@/components/charts/DistrictSummary";
import { HouseEffects } from "@/components/charts/HouseEffects";
import { CoalitionDotPlot } from "@/components/charts/CoalitionDotPlot";
import { Header } from "@/components/Header";
import { RouteMessages } from "@/components/RouteMessages";
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { SectionNotes } from "@/components/articles/SectionNotes";
import { DataCard } from "@/components/viz/DataCard";
import { Disclosure } from "@/components/viz/Disclosure";
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import type { Metadata } from 'next';
import { ElectionSummaryStats } from '@/components/ElectionSummaryStats';
import { LastSeatsTable } from '@/components/simulator/LastSeatsTable';
import { ScenarioForward } from '@/components/simulator/ScenarioForward';
import { TextLink } from '@/components/brand/TextLink';
import { listName, toList, withArticle } from '@/components/simulator/copy';
import { setRequestLocale } from '@/i18n/request-locale';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';

  return createPageMetadata({
    locale,
    path: `/eleicoes/legislativas`,
    title: pt ? 'Arquivo das legislativas de 2025' : '2025 parliamentary forecast archive',
    description: pt
      ? 'Previsão de 16 de maio de 2025 para as legislativas de 18 de maio, com votos, deputados por partido, blocos e último mandato de cada círculo.'
      : 'Forecast of 16 May 2025 for Portugal’s 18 May parliamentary election, with vote shares, seat projections, blocs and each district’s last seat.',
  });
}

const linkClass = 'text-ink underline underline-offset-4 hover:text-ink-muted';
/**
 * A link on a line of its own: a 44px target at the text's own size (UXM2-09).
 * The gap stands in for the space before an arrow, which a flex box collapses.
 */
const standaloneLinkClass = `inline-flex min-h-11 items-center gap-1 ${linkClass}`;
/** A section's heading over its chart frame, as on the Liga hub. */
const sectionTitleClass = 'section-head text-xl text-ink mb-3';
/** The last seats under this many votes make the section's finding. */
const CLOSE_LAST_SEAT = 2500;

export default async function ParliamentaryArchivePage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const [archive, simulator, voterGroups] = await Promise.all([loadParliamentaryArchive(), loadSimulatorData(), loadVoterGroups()]);
  const { probabilities, adChArithmetic, blocs, seats, trends, trendDates, districtForecast, contestedSeats, houseEffects } = archive;

  const pt = locale === 'pt';
  const forecastDate = formatElectionLongDate(PARLIAMENTARY_2025_FORECAST_CUTOFF, locale);
  const electionDate = formatElectionLongDate(PARLIAMENTARY_2025.date, locale);
  const pct = (v: number) => formatElectionPercent(v, locale);

  // The chart frame's footer (CLAUDE.md, "Chart frame"): an archived forecast
  // names its run. The seat charts summarise the simulations; the trend is the
  // model's estimate fitted to the polls, so it cites those instead.
  const frame = {
    updated: pt ? `Previsão de ${forecastDate}` : `Forecast of ${forecastDate}`,
    methodologyHref: '/eleicoes/metodologia#legislativas',
    methodologyLabel: t('common.methodology'),
    locale,
  };
  const simulationsSource = pt
    ? `Modelo estimador.pt, ${formatElectionNumber(archive.simulations, locale)} simulações`
    : `estimador.pt model, ${formatElectionNumber(archive.simulations, locale)} simulations`;
  const trendSource = pt ? 'Modelo estimador.pt, ajustado às sondagens' : 'estimador.pt model, fitted to polls';
  // The house effects come from the polls the model read: the last of them is
  // the last trend date before election day (15 May 2025, a day before the run).
  const lastPollDate = trends.dates.filter(d => d < PARLIAMENTARY_2025.date).at(-1);
  const pollsSource = lastPollDate
    ? (pt
      ? `Modelo estimador.pt, sondagens até ${formatElectionLongDate(lastPollDate, locale)}`
      : `estimador.pt model, polls to ${formatElectionLongDate(lastPollDate, locale)}`)
    : trendSource;

  // Election-day projection per party: mean and the 94% HDI band, read from
  // the last date of the trend window (the election day itself).
  const last = trends.dates.length - 1;
  // The share, then its interval kept on one line: on a narrow card the
  // interval drops below the share instead of breaking inside the range.
  const projection = (party: string) => {
    const p = trends.parties[party];
    const mean = p?.mean[last];
    if (mean == null) return <span className="font-bold">—</span>;
    const low = p.low[last];
    const high = p.high[last];
    return (
      <>
        <span className="font-bold">{pct(mean)}</span>
        {low != null && high != null && <> <span className="whitespace-nowrap font-normal text-graphite">({pct(low)}–{pct(high)})</span></>}
      </>
    );
  };
  // Every party list on the page in the archive's one order (AEE3-06): the
  // left bloc reads PS + L + CDU + BE here as in the chips and the tables.
  const rightParties = sortByPartyOrder(rightBlocParties);
  const leftParties = sortByPartyOrder(leftBlocParties);
  const rightName = rightParties.join(' + ');
  const leftName = leftParties.join(' + ');
  const otherParties = sortByPartyOrder(['CH', 'PAN']);
  const officialResults = OFFICIAL_RESULTS['parliamentary-2025'][0];
  // Districts the map and the count give to a party that led by under a point.
  const close = closeLeads(districtForecast);
  const closeLeadNote = close.length > 0
    ? t('forecast.closeLeadNote', {
      list: close.map(c => `${c.district} (${c.first.party} ${pct(c.first.share)}, ${c.second.party} ${pct(c.second.share)})`).join('; '),
    })
    : undefined;
  // The 2025 result's last seats (the official count, not the forecast): the
  // finding counts the circles decided by under CLOSE_LAST_SEAT votes.
  const closeSeats = simulator ? closeLastSeats(simulator.circles, CLOSE_LAST_SEAT) : null;
  const closest = closeSeats?.closest;
  const closestRunner = closest?.lastSeat.runnerUp;
  const num = (v: number) => formatElectionNumber(v, locale);
  const lastSeatStandfirst = closest && closestRunner && closeSeats
    ? (pt
      ? `Em ${closest.name}, ${withArticle(closestRunner.list)} precisava de mais ${num(closestRunner.votes)} votos para tirar ${toList(closest.lastSeat.list)} o último dos ${num(closest.seats)} mandatos. As margens destes ${num(closeSeats.count)} círculos somam ${num(closeSeats.votes)} votos.`
      : `In ${circleName(closest.name, 'en')}, ${listName(closestRunner.list, 'en')} needed ${num(closestRunner.votes)} more votes to take the last of ${num(closest.seats)} seats from ${listName(closest.lastSeat.list, 'en')}. These ${num(closeSeats.count)} margins total ${num(closeSeats.votes)} votes.`)
    : '';
  const districtLeaders = districtForecast.reduce<Record<string, number>>((acc, d) => {
    acc[d.winning_party] = (acc[d.winning_party] ?? 0) + 1;
    return acc;
  }, {});
  const topDistrictLeader = Object.entries(districtLeaders).sort(([, a], [, b]) => b - a)[0];
  const districtCardTitle = topDistrictLeader
    ? (pt
      ? `${withArticle(topDistrictLeader[0]).replace(/^./, c => c.toUpperCase())} liderava em ${num(topDistrictLeader[1])} dos ${num(districtForecast.length)} distritos e regiões`
      : `${listName(topDistrictLeader[0], 'en')} led in ${num(topDistrictLeader[1])} of the ${num(districtForecast.length)} districts and regions`)
    : (pt ? 'Continente e regiões autónomas' : 'Mainland and autonomous regions');
  const resultsSource = pt
    ? 'Resultados oficiais (SGMAI, por freguesia; Mapa Oficial n.º 2-A/2025 para a emigração), contas estimador.pt'
    : 'Official results (SGMAI, by parish; Mapa Oficial n.º 2-A/2025 for the emigration districts), estimador.pt calculations';
  const resultsFrame = {
    updated: pt ? `Eleição de ${electionDate}, mapa de mandatos de 2025` : `Election of ${electionDate}, 2025 seat map`,
    methodologyLabel: t('common.methodology'),
    locale,
  };
  const external = <span aria-hidden="true"> ↗</span>;
  const arrow = <span aria-hidden="true"> →</span>;

  // One column per group of parties: the two blocs with their majority odds,
  // and the parties in neither bloc (CH, PAN), so every modelled party's
  // projected share is on the page. Columns under one ink rule, no card:
  // each reads top-down at its own length.
  const blocColumn = (title: string, parties: string[], majority: number | null) => (
    <div className="border-b border-rule py-4 lg:border-b-0">
      <h3 className="text-lg text-ink mb-3">{title}</h3>
      <div className="space-y-3">
        {parties.map(party => (
          <div key={party} className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 pt-0.5">
              <div aria-hidden="true" className="w-3 h-3 shrink-0" style={{ backgroundColor: partyColors[party as keyof typeof partyColors] }} />
              <span className="text-sm font-semibold text-ink">{t(`parties.${party}`)}</span>
            </div>
            <span className="text-right text-sm text-ink tabular-nums">{projection(party)}</span>
          </div>
        ))}
        {majority != null && (
          <div className="border-t border-rule pt-3 mt-3">
            <div className="flex items-center justify-between font-semibold">
              <span className="text-sm text-ink">{t('forecast.majorityChance')}</span>
              <ProbabilityFigure probability={majority} locale={locale} className="text-lg text-ink tabular-nums" />
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <RouteMessages route="eleicoes/legislativas" locale={locale}>
    <div className="min-h-screen bg-paper">
      <Header />

      <main id="main-content" tabIndex={-1}>
      {/* The way back to the archive guide, which says how to read this page
          (CL3-V01); the kicker then names the archive's year, not the section. */}
      <PageHero
        compact
        back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
        eyebrow={t('forecast.archiveEyebrow')}
        lede={t('forecast.archiveLede')}
        title={t('forecast.subtitle')}
        meta={
          <>
            <span>{t('forecast.forecastDateLine', { forecast: forecastDate, election: electionDate })}</span>
            <a href={officialResults.href} className={standaloneLinkClass} rel="noopener noreferrer">{t('forecast.officialResults')}{external}</a>
          </>
        }
      />

      <nav aria-label={t('presidential.inThisArchive')} className="border-b border-rule">
        <div className="mx-auto flex max-w-7xl flex-wrap gap-x-5 gap-y-2 px-4 py-3 text-sm">
          <a href="#overview" className={`tap-target ${linkClass}`}>{t('presidential.navForecast')}</a>
          <a href="#polling" className={`tap-target ${linkClass}`}>{t('presidential.navUncertainty')}</a>
          {simulator && (
            <>
              <a href="#ultimos-mandatos" className={`tap-target ${linkClass}`}>{pt ? 'Últimos mandatos' : 'Last seats'}</a>
            </>
          )}
          <a href="#evidence" className={`tap-target ${linkClass}`}>{t('presidential.navEvidence')}</a>
        </div>
      </nav>

      {!archive.available ? (
        <section id="overview">
          <div className="max-w-7xl mx-auto px-4 py-10">
            <p className="max-w-2xl text-graphite">{t('forecast.unavailable')}</p>
          </div>
        </section>
      ) : (
      <>
      <section id="overview">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <ElectionSummaryStats
            probAdMostSeats={probabilities.adMostSeats}
            probPsMostSeats={probabilities.psMostSeats}
            probRightMajority={probabilities.rightMajority}
            probLeftMajority={probabilities.leftMajority}
            translations={{
              mostSeats: t('forecast.mostSeats'),
              rightMajority: t('forecast.blocMajority', { parties: rightName }),
              leftMajority: t('forecast.blocMajority', { parties: leftName }),
              notes: [
                t('forecast.noBlocMajorityNote', {
                  probability: formatElectionProbabilityText(probabilities.noBlocMajority, locale),
                  median: formatElectionNumber(adChArithmetic.median, locale),
                  reach: formatElectionProbabilityText(adChArithmetic.reach, locale),
                }),
                t('forecast.coalitionArithmeticNote'),
              ],
            }}
          />
        </div>
      </section>

      <section className="py-8">
        <div className="max-w-7xl mx-auto px-4 space-y-12">

          {/* Each chart under its heading and in the one chart frame
              (DataCard: title, plot, source, forecast date, method). */}
          <div id="polling">
            <DataCard
              titleAs="h2"
              title={t('forecast.pollingTrends')}
              subtitle={t('forecast.pollingTrendsDescription', { count: formatElectionNumber(trendDates, locale) })}
              source={trendSource}
              {...frame}
              methodologyHref={electionMethodHref('trend', locale)}
            >
              <PollingChart series={trends} voteShareLabel={t('forecast.voteShareLabel')} />
            </DataCard>
          </div>

          <div>
            <DataCard
              titleAs="h2"
              title={t('forecast.coalitionSeats')}
              subtitle={t('forecast.coalitionDescription')}
              source={simulationsSource}
              {...frame}
              methodologyHref={electionMethodHref('pageShows', locale)}
            >
              <CoalitionDotPlot
                simulations={blocs}
                leftCoalitionLabel={leftName}
                rightCoalitionLabel={rightName}
                projectedSeatsLabel={t('forecast.projectedSeats')}
                majorityLabel={t('forecast.majorityThresholdLabel', { seats: majorityThreshold, total: 230 })}
                showingOutcomesLabel={t.raw('forecast.drawnSimulations') as string}
                tableCaption={t('forecast.projectedSeatsByBloc')}
              />
            </DataCard>
          </div>

          <div>
            <DataCard
              titleAs="h2"
              title={t('forecast.individualParties')}
              subtitle={t('forecast.simulationDescription', { count: formatElectionNumber(archive.simulations, locale) })}
              source={simulationsSource}
              {...frame}
              methodologyHref={electionMethodHref('seats', locale)}
            >
              <SeatChart stats={seats} tableCaption={t('forecast.projectedSeatsByParty')} />
            </DataCard>
          </div>

          <div id="district-analysis">
            <div className="section-head flex flex-wrap items-center justify-between gap-x-3 mb-3">
              <h2 className="text-xl text-ink">{t('forecast.districtAnalysis')}</h2>
              <Link href="/eleicoes/legislativas/mapa" locale={locale} className={`text-sm font-semibold ${standaloneLinkClass}`}>
                {t('map.title')}{arrow}
              </Link>
            </div>
            <DataCard
              title={districtCardTitle}
              source={simulationsSource}
              {...frame}
              methodologyHref={electionMethodHref('pageShows', locale)}
            >
              <DistrictSummary districtData={districtForecast} contestedData={contestedSeats} closeLeadNote={closeLeadNote} headingLevel={4} />
            </DataCard>
          </div>

          {/* One caption for the three cards: it was repeated in each. */}
          <div>
            <p className="mb-4 max-w-3xl text-sm text-graphite">{t('forecast.blocProjectionCaption', { election: electionDate, date: forecastDate })}</p>
            <div className="grid border-t border-ink lg:grid-cols-3 lg:gap-x-10">
              {blocColumn(leftName, leftParties, probabilities.leftMajority)}
              {blocColumn(rightName, rightParties, probabilities.rightMajority)}
              {blocColumn(t('forecast.otherParties'), otherParties, null)}
            </div>
          </div>

          {/* Polling analysis: a specialist method/evidence view, not a
              main-path answer, so the matrix sits behind the one show/hide
              control inside its chart frame. The heading stays outside. */}
          <div>
            <DataCard
              titleAs="h2"
              title={t('forecast.pollingHouseEffects')}
              source={pollsSource}
              {...frame}
              methodologyHref={electionMethodHref('houseEffects', locale)}
            >
              {/* The toggle names what it opens: a lone "Mostrar" made the
                  card look unfinished (UXD3-12). */}
              <Disclosure summary={t('forecast.showHouseEffects', {
                pollsters: formatElectionNumber(new Set(houseEffects.map(h => pollsterDisplayName(h.pollster))).size, locale),
                parties: formatElectionNumber(new Set(houseEffects.map(h => h.party).filter(p => p in partyColors)).size, locale),
              })}>
                <div className="mt-3">
                  <HouseEffects data={houseEffects} />
                </div>
              </Disclosure>
            </DataCard>
          </div>
        </div>
      </section>
      </>
      )}

      {/* After the forecast, the result: the last seats, from the official 2025
          count (not the forecast's run), then the way to the seat simulator,
          which has a page of its own (/eleicoes/simulador). */}
      {simulator && closeSeats && (
        <section className="pb-12">
          <div className="max-w-7xl mx-auto px-4 space-y-12">
            <div id="ultimos-mandatos" className="pt-4">
              <DataCard
                titleAs="h2"
                title={pt
                  ? `Em 2025, ${num(closeSeats.count)} dos ${num(closeSeats.total)} círculos decidiram o último mandato por menos de ${num(CLOSE_LAST_SEAT)} votos`
                  : `In 2025, ${num(closeSeats.count)} of ${num(closeSeats.total)} districts decided their last seat by under ${num(CLOSE_LAST_SEAT)} votes`}
                subtitle={`${pt
                  ? 'Resultados oficiais, do círculo mais renhido para o menos renhido, mantendo iguais os votos das outras listas.'
                  : 'Official count, closest first, holding every other list’s votes constant.'} ${lastSeatStandfirst}`}
                source={resultsSource}
                {...resultsFrame}
                methodologyHref={electionMethodHref('lastSeats', locale)}
              >
                <LastSeatsTable
                  rows={simulator.circles.map(c => ({ circle: c.name, seats: c.seats, list: c.lastSeat.list, runnerUp: c.lastSeat.runnerUp }))}
                  locale={pt ? 'pt' : 'en'}
                  shown={Math.max(closeSeats.count, 1)}
                  caption={pt ? 'Último mandato por círculo em 2025 e votos em falta para a lista seguinte' : 'Each district’s last seat in 2025 and the votes the runner-up needed'}
                  votesHeading={pt ? 'Votos em falta' : 'Votes needed'}
                  restLabel={pt
                    ? `Ver os outros ${num(closeSeats.total - closeSeats.count)} círculos`
                    : `Show the other ${num(closeSeats.total - closeSeats.count)} districts`}
                />
              </DataCard>
            </div>

            {/* The simulator's old place: a scenario link made here goes on to the
                simulator page (ScenarioForward), and the anchor keeps a way there. */}
            <div id="mover-votos" className="max-w-3xl border-t border-rule pt-6">
              <ScenarioForward href={`/${locale}/eleicoes/simulador/`} />
              <h2 className={sectionTitleClass}>
                {pt ? 'Simular outros resultados a partir de 2025' : 'Simulate different votes from 2025'}
              </h2>
              <p className="text-base leading-6 text-ink">
                {pt
                  ? 'Altera a percentagem de cada partido ou o voto de um grupo de eleitores e vê a distribuição de deputados.'
                  : 'Adjust party vote shares or voter groups and see the resulting parliament.'}
              </p>
              <TextLink href="/eleicoes/simulador" locale={locale}>
                {pt ? 'Abrir o simulador de mandatos' : 'Open the seat simulator'}<span aria-hidden="true">&nbsp;→</span>
              </TextLink>
              {voterGroups && (
                <p>
                  <TextLink href="/eleicoes/quem-votou-em-quem" locale={locale}>
                    {pt ? 'Quem votou em quem por sexo, idade e escolaridade' : 'Who voted for whom by sex, age and education'}<span aria-hidden="true">&nbsp;→</span>
                  </TextLink>
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="pb-8">
        <div className="max-w-7xl mx-auto px-4 space-y-8">
          <div id="evidence">
            <h2 className="section-head text-xl text-ink mb-4">{t('forecast.aboutModel')}</h2>
            <div className="grid md:grid-cols-3 gap-6 text-sm text-graphite">
              <div>
                <h3 className="mb-2 text-base font-semibold text-ink">{t('forecast.dataSources')}</h3>
                <p>{t('forecast.dataSourcesDescription')}</p>
              </div>
              <div>
                <h3 className="mb-2 text-base font-semibold text-ink">{t('forecast.methodology')}</h3>
                <p>{t('forecast.methodologyDescription')}</p>
                <Link href="/eleicoes/metodologia#legislativas" locale={locale} className={`mt-1 ${standaloneLinkClass}`}>{t('common.methodology')}{arrow}</Link>
              </div>
              <div>
                <h3 className="mb-2 text-base font-semibold text-ink">{t('forecast.updates')}</h3>
                <p>{t('forecast.updatesDescription', { date: forecastDate })}</p>
                <a href={officialResults.href} className={`mt-1 ${standaloneLinkClass}`} rel="noopener noreferrer">{t('forecast.officialResults')}{external}</a>
              </div>
            </div>
          </div>

          {/* Written analysis, last in the stack: a hairline rule rather than
              another card, since the notes are not part of the archive. */}
          <SectionNotes
            section="elections"
            locale={locale}
            containerClassName="border-t border-rule pt-8"
          />
        </div>
      </section>
      </main>
      <SiteFooter locale={locale} />
    </div>
    </RouteMessages>
  );
}
