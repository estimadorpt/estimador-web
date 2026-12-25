import type { Metadata } from 'next';
import { readFileSync } from 'fs';
import path from 'path';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { RevisedDate } from '@/components/brand/RevisedDate';
import { TextLink } from '@/components/brand/TextLink';
import { Header } from '@/components/Header';
import { NowcastMethod } from '@/components/method/NowcastMethod';
import { MethodDetails } from '@/components/method/parts';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { setRequestLocale } from '@/i18n/request-locale';
import { formatElectionNumber, formatElectionShortDate } from '@/lib/election-display';
import { createPageMetadata } from '@/lib/metadata';
import { loadNowcastMethod } from '@/lib/utils/data-loader';
import { getMDXComponents } from '@/mdx-components';

const PATH = '/eleicoes/proximas-legislativas/metodologia';
/** The last revision of this page's copy (the sitemap dates the page by the estimate itself). */
const REVISED = '2026-12-25';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Das sondagens aos 230 deputados nas legislativas' : 'From polls to 230 parliamentary seats',
    description: pt
      ? 'O caminho entre as sondagens de legislativas e os 230 deputados, descontando os desvios das empresas e contando com o erro que todas podem ter.'
      : 'How the parliamentary model turns polls into 230 seats, adjusting for each pollster’s lean and allowing for errors shared across all polls.',
  });
}

export default async function NowcastMethodPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: param } = await params;
  const locale = param === 'en' ? 'en' : 'pt';
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const method = await loadNowcastMethod();
  if (!method) notFound();
  const { nowcast, parliaments, parliamentVotes, parliamentParties, district } = method;
  const { run, polls } = nowcast.file;
  const number = (v: number, digits = 0) => formatElectionNumber(v, locale, digits);
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="metodologia" locale={locale} />
        <PageHero
          compact
          back={{ href: '/eleicoes/proximas-legislativas', label: t('elections.navNowcast'), locale }}
          eyebrow={pt ? 'O modelo' : 'The model'}
          title={pt ? `Das ${number(polls.length)} sondagens aos 230 deputados` : `Turning ${number(polls.length)} polls into 230 seats`}
          lede={pt
            ? 'Cada sondagem ouve algumas centenas de pessoas durante poucos dias. A partir desses resultados, o modelo estima os votos e os 230 deputados de uma eleição feita hoje.'
            : 'Each poll asks a few hundred people how they would vote, over a few days. From those results, the model estimates the vote shares and the 230 seats an election held today would return.'}
          meta={
            <>
              <span>{pt ? `Estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}` : `Estimate of ${shortDate(run.as_of)}, polls up to ${shortDate(run.last_poll)}`}</span>
              <RevisedDate date={REVISED} locale={locale} />
            </>
          }
        />
        <div className="mx-auto w-full max-w-7xl px-4">
          <NowcastMethod nowcast={nowcast} parliaments={parliaments} parliamentVotes={parliamentVotes} parliamentParties={parliamentParties} district={district} locale={locale} />
          <MethodDetails
            source={readFileSync(path.join(process.cwd(), 'src/content/nowcast-methodology', `${locale}.mdx`), 'utf8')}
            components={getMDXComponents({
              PollingError: () => <>{number(run.polling_error_sd, 2)}</>,
              Chains: () => <>{number(run.chains)}</>,
              Draws: () => <>{number(run.draws)}</>,
              MaxRhat: () => <>{number(run.diagnostics.max_rhat, 3)}</>,
            })}
            title={pt ? 'Em detalhe' : 'In detail'}
            lede={pt ? '' : ''}
          />
          <p className="-mt-6 pb-14"><TextLink href="/eleicoes/metodologia" locale={locale}>{pt ? 'Método das previsões arquivadas' : 'Method for the archived forecasts'}</TextLink></p>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
