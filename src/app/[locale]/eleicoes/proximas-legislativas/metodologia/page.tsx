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
const REVISED = '2026-12-22';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Próximas legislativas: das sondagens aos deputados' : 'Next parliamentary election: from polls to seats',
    description: pt
      ? 'Como fazemos a estimativa: o desvio de cada empresa de sondagens, o erro que todas partilham, o método de Hondt e milhares de parlamentos possíveis.'
      : 'How the estimate is made: each pollster’s lean, the error they all share, the D’Hondt method and thousands of possible parliaments.',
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
          eyebrow={pt ? 'Como fazemos a estimativa' : 'How the estimate is made'}
          title={pt ? `De ${number(polls.length)} sondagens a 230 deputados` : `From ${number(polls.length)} polls to 230 seats`}
          lede={pt
            ? 'Cada sondagem tem umas centenas de respostas, recolhidas em poucos dias. Esta página mostra como passamos delas à estimativa dos 230 deputados.'
            : 'Each poll has a few hundred answers, collected over a few days. This page shows how we get from them to the estimate of the 230 seats.'}
          meta={
            <>
              <span>{pt ? `Com os números da estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}` : `With the figures of the estimate of ${shortDate(run.as_of)}, with polls up to ${shortDate(run.last_poll)}`}</span>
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
            lede={pt ? 'O modelo, as sondagens que entram e os cálculos.' : 'The model, the polls that go in and the calculations.'}
          />
          <p className="-mt-6 pb-14"><TextLink href="/eleicoes/metodologia" locale={locale}>{pt ? 'Como foram feitas as previsões arquivadas' : 'How the archived forecasts were made'}</TextLink></p>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
