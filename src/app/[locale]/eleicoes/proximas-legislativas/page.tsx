import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadLegislativeNowcast } from '@/lib/utils/data-loader';
import { formatElectionLongDate, formatElectionShortDate, formatElectionNumber } from '@/lib/election-display';
import { trendTitle } from '@/lib/nowcast-copy';
import { groupLabel, nowcastOverview } from '@/lib/nowcast-overview';
import { onModelBase } from '@/lib/legislative-nowcast';
import { seatTotal } from '@/lib/nowcast-summary';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { Disclosure } from '@/components/viz/Disclosure';
import { TextLink } from '@/components/brand/TextLink';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { PollingChart } from '@/components/charts/PollingChart';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { NowcastSource, SeatKey, SeatTable, SumRow } from '@/components/nowcast/parts';
import { GovernBlock } from '@/components/nowcast/GovernBlock';

const PATH = '/eleicoes/proximas-legislativas';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Próximas legislativas: deputados, votos e sondagens' : 'Next parliamentary election: seats, votes and polls',
    description: pt
      ? 'Quantos deputados elegeria cada partido, com a margem de erro, quem pode governar e o que dizem as últimas sondagens. Atualizado a cada sondagem nova.'
      : 'How many seats each party would win, with the margin of error, who could govern and what the latest polls say. Updated with every new poll.',
  });
}

export default async function LegislativeNowcastPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const loc = pt ? 'pt' : 'en';
  const nowcast = await loadLegislativeNowcast();
  const back = { href: '/eleicoes/arquivo', label: t('nav.elections'), locale };
  const eyebrow = pt ? 'Próximas legislativas' : 'Next parliamentary election';

  if (!nowcast.available) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <main id="main-content" tabIndex={-1}>
          <PageHero compact back={back} eyebrow={eyebrow} title={pt ? 'Próximas legislativas' : 'Next parliamentary election'} />
          <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-6 px-4 py-10">
            <EmptyStateMark />
            <p className="max-w-2xl text-graphite">
              {pt
                ? 'A estimativa não está disponível nesta versão do site. Os arquivos das presidenciais de 2026 e das legislativas de 2025 continuam online.'
                : 'The estimate is not available in this version of the site. The 2026 presidential and 2025 parliamentary archives are still online.'}
            </p>
            <TextLink href="/eleicoes/arquivo" locale={locale}>{t('nav.elections')}</TextLink>
          </div>
        </main>
        <SiteFooter locale={locale} />
      </div>
    );
  }

  const { file, seats, otherSums, votes } = nowcast;
  const { run, previous } = file;
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);
  const count = (n: number) => formatElectionNumber(n, locale);
  // The headline, standfirst and seat rows, shared with the homepage hero.
  const { rows, title, lede, prevYear, firstPoll, emigrationNote } = nowcastOverview(nowcast, locale);

  // The polls since the last election: the trend with every poll as a dot, on the estimate's base.
  const changes = file.national.map(r => ({ party: r.party, change: (votes[r.party] ?? 0) - 100 * (previous.shares[r.party] ?? 0) }));
  const dots = file.polls.flatMap(poll =>
    Object.entries(onModelBase(poll.shares, file.parties)).filter(([, share]) => share > 0).map(([party, share]) => ({ date: poll.fieldwork_end, party, share })),
  );

  // Who can govern without Chega is GovernBlock; the sums with it are folded (a coalition with Chega is not on the table).
  const longDate = (iso: string) => formatElectionLongDate(iso, locale);
  const source = { polls: file.polls.length, from: longDate(firstPoll), to: longDate(run.last_poll), locale };

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="resumo" locale={locale} />
        <PageHero
          compact
          back={back}
          eyebrow={eyebrow}
          title={title}
          lede={lede}
          meta={<span>{pt ? `Estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}` : `Estimate of ${shortDate(run.as_of)}, with polls up to ${shortDate(run.last_poll)}`}</span>}
        />

        <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
          <section aria-label={pt ? 'Deputados e votos' : 'Seats and votes'} className="max-w-2xl">
            <SeatTable rows={rows} locale={locale} sinceYear={prevYear} />
            <SeatKey locale={locale} />
            <NowcastSource {...source} note={emigrationNote} />
          </section>

          <section aria-labelledby="sondagens-titulo" className="max-w-3xl border-t border-ink pt-3">
            <h2 id="sondagens-titulo" className="text-[21px] leading-[27px] text-ink">{trendTitle(changes, prevYear, loc)}</h2>
            <p className="mt-1 text-[13.5px] text-graphite">{pt ? 'Cada ponto é uma sondagem; a linha é a estimativa, semana a semana.' : 'Each dot is a poll; the line is the estimate, week by week.'}</p>
            <div className="mt-3">
              <PollingChart series={{ dates: file.trend.dates, parties: file.trend.parties }} voteShareLabel={pt ? '% dos votos' : '% of the vote'} band={{ percent: Math.round(file.trend.interval * 100), hdi: false }} showNote={false} polls={dots} endLabels="party" endValues={votes} />
            </div>
            <p className="mt-3"><TextLink href={`${PATH}/sondagens`} locale={locale}>{pt ? `As ${count(file.polls.length)} sondagens e como cada empresa se compara` : `All ${count(file.polls.length)} polls and how each pollster compares`}</TextLink></p>
          </section>

          <section aria-labelledby="governar-titulo" className="max-w-2xl border-t border-ink pt-3">
            <GovernBlock nowcast={nowcast} locale={locale} heading="h2" headingId="governar-titulo" headingClassName="text-[21px] leading-[27px] text-ink">
              <Disclosure summary={pt ? 'E com o Chega?' : 'And with Chega?'} className="mt-1">
                <table className="w-full border-collapse">
                  <caption className="sr-only">{pt ? 'Somas de deputados com o Chega.' : 'Seat sums with Chega.'}</caption>
                  <tbody>
                    {otherSums.map(m => <SumRow key={m.parties.join('+')} parties={m.parties} label={groupLabel(m.parties, locale)} total={seatTotal(seats.seats, m.parties)} locale={locale} />)}
                  </tbody>
                </table>
              </Disclosure>
            </GovernBlock>
          </section>

          <section id="metodo" aria-labelledby="metodo-titulo" className="max-w-2xl border-t border-ink pt-3">
            <h2 id="metodo-titulo" className="text-[21px] leading-[27px] text-ink">{pt ? 'Das sondagens aos deputados' : 'From polls to seats'}</h2>
            <p className="mt-2 text-[16px] leading-[25px] text-ink">
              {pt
                ? 'O modelo desconta o desvio habitual de cada empresa, conta com o erro que todas as sondagens podem partilhar e distribui os deputados pelos 22 círculos, milhares de vezes.'
                : 'The model removes each pollster’s usual lean, allows for the error all polls can share and shares out the seats across the 22 districts, thousands of times.'}
            </p>
            <p className="mt-2 flex flex-wrap gap-x-6">
              <TextLink href={`${PATH}/metodologia`} locale={locale}>{pt ? 'Ver como se faz, passo a passo' : 'See how it is done, step by step'}</TextLink>
              <TextLink href="/eleicoes/legislativas" locale={locale}>{pt ? 'A previsão de 2025 (arquivo)' : 'The 2025 forecast (archive)'}</TextLink>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
