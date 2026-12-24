import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { PARLIAMENTARY_2025 } from '@/lib/config/elections';
import { loadSimulatorData, loadVoterGroups } from '@/lib/utils/data-loader';
import { formatElectionLongDate } from '@/lib/election-display';
import { electionMethodHref } from '@/lib/election-methodology';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { DataCard } from '@/components/viz/DataCard';
import { TextLink } from '@/components/brand/TextLink';
import { MoveVotes } from '@/components/simulator/MoveVotes';

/**
 * The seat simulator ("Mover votos") on a page of its own: the official 2025 result by circle,
 * which the reader changes, party by party or group by group, or counts under other rules (a
 * national circle, joint lists), and the parliament that follows.
 * It is a tool on the 2025 count, not a forecast and not the live estimate: the page says so
 * in its lede, the card's badge and its source line. The last seats stay on the 2025 archive
 * (`/eleicoes/legislativas#ultimos-mandatos`), which forwards old scenario links here.
 */
const PATH = '/eleicoes/simulador';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Simulador de mandatos das legislativas' : 'Parliamentary seat simulator',
    description: pt
      ? 'Muda o voto de cada partido ou grupo de eleitores, junta partidos numa lista ou cria um círculo nacional, e vê os 230 deputados.'
      : 'Move votes between parties or voter groups, join parties in one list or add a national district, and see the 230 seats that follow.',
  });
}

export default async function SimulatorPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const [simulator, voterGroups] = await Promise.all([loadSimulatorData(), loadVoterGroups()]);
  // validate-data requires the file, so this is a broken build, not an empty state.
  if (!simulator) notFound();
  const electionDate = formatElectionLongDate(PARLIAMENTARY_2025.date, locale);

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
          eyebrow={t('elections.navSimulator')}
          title={pt ? 'Muda o voto de 2025 ou as regras e vê os 230 deputados' : 'Change the 2025 vote or the rules and see the 230 seats'}
          lede={pt
            ? `Parte do resultado oficial de ${electionDate} e reparte os deputados pelo método de Hondt, círculo a círculo. Estas contas não têm margem de erro.`
            : `Starts from the official result of ${electionDate} and allocates seats by the D’Hondt method, district by district. These figures carry no margin of error.`}
        />
        <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-2">
          <DataCard
            titleAs="h2"
            title={pt ? 'Parlamento neste cenário' : 'Parliament in this scenario'}
            badge={pt ? 'Apenas cenário' : 'Scenario only'}
            source={pt
              ? 'Resultados oficiais (SGMAI por freguesia, Mapa Oficial n.º 2-A/2025 na emigração), INE (Censos 2021), sondagem à boca das urnas da Universidade Católica para a RTP e Estudo Eleitoral Português 2024 (ICS). Contas do estimador.pt.'
              : 'Official results (SGMAI by parish, Mapa Oficial n.º 2-A/2025 for emigration), INE (2021 Census), exit poll by Universidade Católica for RTP and 2024 Portuguese Election Study (ICS). estimador.pt calculations.'}
            updated={pt ? `Eleição de ${electionDate}, mapa de mandatos de 2025` : `Election of ${electionDate}, 2025 seat map`}
            methodologyHref={electionMethodHref('simulator', locale)}
            methodologyLabel={t('common.methodology')}
            locale={locale}
          >
            <MoveVotes
              data={simulator}
              locale={pt ? 'pt' : 'en'}
              groupsMethodHref={electionMethodHref('simulatorGroups', locale)}
              rulesMethodHref={electionMethodHref('simulatorRules', locale)}
            />
          </DataCard>

          <ul className="max-w-3xl border-t border-rule pt-3">
            <li>
              <TextLink href="/eleicoes/legislativas#ultimos-mandatos" locale={locale}>
                {pt ? 'Os últimos mandatos de 2025 e os votos que faltaram' : 'The last seats of 2025 and the votes they came down to'}
              </TextLink>
            </li>
            {voterGroups && (
              <li>
                <TextLink href="/eleicoes/quem-votou-em-quem" locale={locale}>
                  {pt ? 'Como votou cada idade, sexo e nível de escolaridade em 2025' : 'How each age, sex and level of education voted in 2025'}
                </TextLink>
              </li>
            )}
            <li>
              <TextLink href="/eleicoes/proximas-legislativas" locale={locale}>
                {pt ? 'Estimativa para as próximas legislativas' : 'Estimate for the next parliamentary election'}
              </TextLink>
            </li>
          </ul>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
