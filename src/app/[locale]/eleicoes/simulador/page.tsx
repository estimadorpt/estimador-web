import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { PARLIAMENTARY_2025 } from '@/lib/config/elections';
import { loadSimulatorData } from '@/lib/utils/data-loader';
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
 * which the reader changes, party by party or group by group, and the parliament that follows.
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
    title: pt ? 'Simulador de mandatos: muda o voto de 2025' : 'Seat simulator: change the 2025 vote',
    description: pt
      ? 'Muda a percentagem de cada partido, ou o voto de um grupo de eleitores, e vê os 230 deputados que daria, círculo a círculo, sobre o resultado de 2025.'
      : 'Change each party’s share, or the vote of a group of voters, and see the 230 seats it would give, circle by circle, on the 2025 result.',
  });
}

export default async function SimulatorPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const simulator = await loadSimulatorData();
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
          title={pt ? 'Muda o voto de 2025 e vê o parlamento que daria' : 'Change the 2025 vote and see the parliament it would give'}
          lede={pt
            ? `Muda a percentagem de cada partido, ou o voto de um grupo de eleitores (abstenção incluída), e o parlamento segue, círculo a círculo, pelo método de Hondt. Parte do resultado oficial de ${electionDate}, não de uma previsão, e não tem margem.`
            : `Change each party’s share, or the vote of a group of voters (abstention included), and the parliament follows, circle by circle, by the D’Hondt method. It starts from the official result of ${electionDate}, not from a forecast, and has no margin.`}
          meta={<span>{pt ? `Eleição de ${electionDate}, mapa de mandatos de 2025` : `Election of ${electionDate}, 2025 seat map`}</span>}
        />
        <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-2">
          <DataCard
            title={pt ? 'Mandatos com os votos que escolheres, sobre o mapa de 2025' : 'Seats with the votes you choose, on the 2025 map'}
            badge={pt ? 'Cenário, não previsão' : 'A scenario, not a forecast'}
            source={pt
              ? 'Fonte: resultados oficiais (SGMAI, por freguesia; Mapa Oficial n.º 2-A/2025 para a emigração); por grupos, também INE, Censos 2021, e Estudo Eleitoral Português 2024 (ICS); contas estimador.pt'
              : 'Source: official results (SGMAI, by parish; Mapa Oficial n.º 2-A/2025 for the emigration circles); by group, also INE, Censos 2021, and the Portuguese Election Study 2024 (ICS); estimador.pt calculations'}
            updated={pt ? `Eleição de ${electionDate}, mapa de mandatos de 2025` : `Election of ${electionDate}, 2025 seat map`}
            methodologyHref={electionMethodHref('simulator', locale)}
            methodologyLabel={t('common.methodology')}
            locale={locale}
          >
            <MoveVotes
              data={simulator}
              locale={pt ? 'pt' : 'en'}
              groupsMethodHref={electionMethodHref('simulatorGroups', locale)}
            />
          </DataCard>

          <ul className="max-w-3xl border-t border-rule pt-3">
            <li>
              <TextLink href="/eleicoes/legislativas#ultimos-mandatos" locale={locale}>
                {pt ? 'Os últimos mandatos de 2025 e os votos que faltavam' : 'The last seats of 2025 and the votes they came down to'}
              </TextLink>
            </li>
            <li>
              <TextLink href="/eleicoes/proximas-legislativas" locale={locale}>
                {pt ? 'A estimativa para as próximas legislativas' : 'The estimate for the next parliamentary election'}
              </TextLink>
            </li>
          </ul>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
