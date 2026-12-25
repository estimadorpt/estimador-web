import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadLegislativeNowcast, loadPopularity, loadVoteTransfers } from '@/lib/utils/data-loader';
import { formatElectionLongDate, formatElectionShortDate, formatElectionNumber } from '@/lib/election-display';
import { trendTitle } from '@/lib/nowcast-copy';
import { transfersCopy } from '@/lib/vote-transfers-copy';
import { groupLabel, nowcastOverview } from '@/lib/nowcast-overview';
import { onModelBase } from '@/lib/legislative-nowcast';
import { blockingLine, distanceLine, governmentLines, governmentsTitle, whatFollowed } from '@/lib/nowcast-context';
import { seatTotal } from '@/lib/nowcast-summary';
import { Header } from '@/components/Header';
import { RouteMessages } from '@/components/RouteMessages';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { Disclosure } from '@/components/viz/Disclosure';
import { TextLink } from '@/components/brand/TextLink';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { PollingChart } from '@/components/charts/PollingChart';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { NowcastSource, SeatKey, SeatTable, SumRow } from '@/components/nowcast/parts';
import { GovernBlock } from '@/components/nowcast/GovernBlock';
import { GovernmentsChart } from '@/components/nowcast/GovernmentsChart';
import { ChartTable } from '@/components/viz/ChartTable';
import { formatSignedNumber } from '@/lib/typography';

const PATH = '/eleicoes/proximas-legislativas';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Estimativa para as próximas legislativas' : 'Next parliamentary election estimate',
    description: pt
      ? 'Estimativa de deputados e votos para as próximas legislativas, quem pode governar e as sondagens desde 2025. Atualizado a cada nova sondagem.'
      : 'Model estimate of seats and votes for Portugal’s next parliamentary election, who could govern and the polls since 2025. Updated with each poll.',
  });
}

export default async function LegislativeNowcastPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const loc = pt ? 'pt' : 'en';
  const [nowcast, transfers] = await Promise.all([loadLegislativeNowcast(), loadVoteTransfers()]);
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
                ? 'Esta estimativa não está disponível de momento. Os arquivos das presidenciais de 2026 e das legislativas de 2025 continuam disponíveis.'
                : 'This estimate is not available at the moment. The 2026 presidential and 2025 parliamentary archives remain available.'}
            </p>
            <TextLink href="/eleicoes/arquivo" locale={locale}>{t('nav.elections')}</TextLink>
          </div>
        </main>
        <SiteFooter locale={locale} />
      </div>
    );
  }

  const { file, seats, otherSums, votes, anyTwo, context } = nowcast;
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

  // The party in office since the vote that put it there, beside the governments before it.
  const governing = context?.governments.find(g => g.end == null)?.party ?? '';
  const governments = context ? governmentLines(context.governments, changes.find(c => c.party === governing)?.change ?? 0) : [];
  const age = Math.floor(governments.find(g => g.now)?.months ?? 0);
  const signed = (v: number | null) => (v == null ? '—' : formatSignedNumber(v, locale, 1));
  const followed = whatFollowed(governments, loc);
  const rated = (await loadPopularity()) !== null;

  return (
    <RouteMessages route="eleicoes/proximas-legislativas" locale={locale}>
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
          meta={<span>{pt ? `Estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}. Sem eleições marcadas.` : `Model estimate of ${shortDate(run.as_of)}, with polls to ${shortDate(run.last_poll)}. No election called.`}</span>}
        />

        <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
          <section aria-label={pt ? 'Deputados e votos' : 'Seats and votes'} className="max-w-2xl">
            <SeatTable rows={rows} locale={locale} sinceYear={prevYear} />
            <SeatKey locale={locale} />
            {context && <p className="mt-3 text-sm leading-5 text-graphite">{distanceLine(context.distance, loc)}</p>}
            <NowcastSource {...source} note={emigrationNote} />
          </section>

          <section aria-labelledby="sondagens-titulo" className="max-w-3xl border-t border-ink pt-3">
            <h2 id="sondagens-titulo" className="text-xl text-ink">{trendTitle(changes, prevYear, loc)}</h2>
            <p className="mt-1 text-sm text-graphite">{pt ? 'Cada quadrado é uma sondagem e a linha é a estimativa, semana a semana.' : 'Each square is a poll and the line is the weekly estimate.'}</p>
            <div className="mt-3">
              <PollingChart series={{ dates: file.trend.dates, parties: file.trend.parties }} voteShareLabel={pt ? '% dos votos' : '% of the vote'} band={{ percent: Math.round(file.trend.interval * 100), hdi: false }} showNote={false} polls={dots} endLabels="party" endValues={votes} />
            </div>
            <p className="mt-3 flex flex-wrap gap-x-6">
              <TextLink href={`${PATH}/sondagens`} locale={locale}>{pt ? `Ver as ${count(file.polls.length)} sondagens e cada empresa` : `See all ${count(file.polls.length)} polls and pollsters`}</TextLink>
              {transfers && <TextLink href={`${PATH}/quem-mudou`} locale={locale}>{transfersCopy(locale).resumoLink(prevYear)}</TextLink>}
            </p>
          </section>

          <section aria-labelledby="governar-titulo" className="max-w-2xl border-t border-ink pt-3">
            <GovernBlock nowcast={nowcast} locale={locale} heading="h2" headingId="governar-titulo" headingClassName="text-lg leading-[27px] text-ink">
              <p className="mt-3 text-base leading-6 text-ink">{blockingLine(anyTwo, loc)}</p>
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

          {governments.length > 0 && (
            <section aria-labelledby="governos-titulo" className="max-w-3xl border-t border-ink pt-3">
              <h2 id="governos-titulo" className="text-xl text-ink">{governmentsTitle(governments, loc)}</h2>
              <p className="mb-4 mt-1 text-sm text-graphite">
                {pt
                  ? 'Pontos nas sondagens acima ou abaixo do resultado com que o partido do primeiro-ministro chegou ao governo. O quadrado preto marca o resultado na eleição seguinte.'
                  : 'How many points the prime minister’s party polled above or below the result that put it in office. The black square shows its result at the next election.'}
              </p>
              <GovernmentsChart lines={governments} locale={locale} />
              {followed && <p className="mt-3 text-base leading-6 text-ink">{followed}</p>}
              <ChartTable
                caption={pt ? 'O partido de cada governo nas sondagens face ao resultado com que chegou ao governo' : 'Each governing party in the polls relative to the result that put it in office'}
                summaryLabel={pt ? 'Ver tabela' : 'View table'}
                columns={pt ? ['Governo', 'Partido', 'Meses', `Ao fim de ${age} meses`, 'Eleição seguinte'] : ['Government', 'Party', 'Months', `After ${age} months`, 'Next election']}
                align={['left', 'left', 'right', 'right', 'right']}
                rows={governments.map(g => [g.label, g.party, count(Math.floor(g.months)), signed(g.same), g.now ? '—' : signed(g.end)])}
              />
              <p className="mt-3 text-xs leading-[19px] text-graphite">
                {pt
                  ? 'Média das empresas de sondagens por trimestre, repartindo os votos pelos oito maiores partidos. O PSD e o CDS entram somados como AD.'
                  : 'Quarterly average across pollsters, with vote shares split among the eight largest parties. PSD and CDS are combined as AD.'}
              </p>
              {rated && <TextLink href="/eleicoes/popularidade" locale={locale}>{pt ? 'Como foi avaliado cada governo desde 2009' : 'How each government has been rated since 2009'}</TextLink>}
            </section>
          )}

          <section id="metodo" aria-labelledby="metodo-titulo" className="max-w-2xl border-t border-ink pt-3">
            <h2 id="metodo-titulo" className="text-xl text-ink">{pt ? 'Das sondagens aos deputados' : 'From polls to seats'}</h2>
            <p className="mt-2 text-base leading-[25px] text-ink">
              {pt
                ? 'O modelo desconta o desvio habitual de cada empresa, inclui o erro comum às sondagens e reparte os 230 deputados pelos 22 círculos, milhares de vezes.'
                : 'The model strips out each pollster’s usual lean, allows for an error common to all polls and allocates the 230 seats across the 22 districts, thousands of times.'}
            </p>
            <p className="mt-2 flex flex-wrap gap-x-6">
              <TextLink href={`${PATH}/metodologia`} locale={locale}>{pt ? 'Ver a metodologia passo a passo' : 'Read the method step by step'}</TextLink>
              <TextLink href="/eleicoes/legislativas" locale={locale}>{pt ? 'Previsão de 2025 (arquivo)' : '2025 forecast (archive)'}</TextLink>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
    </RouteMessages>
  );
}
