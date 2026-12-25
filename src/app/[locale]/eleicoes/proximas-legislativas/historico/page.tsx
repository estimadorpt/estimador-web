import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadNowcastHistory } from '@/lib/utils/data-loader';
import { PARLIAMENTARY_2025_SEATS } from '@/lib/config/elections';
import { formatElectionLongDate, formatElectionNumber, formatElectionShortDate } from '@/lib/election-display';
import { partyName } from '@/lib/nowcast-copy';
import { bySeats, HISTORY_CSV, HISTORY_PATH, historyTitle, leansChanged } from '@/lib/nowcast-history';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { TextLink } from '@/components/brand/TextLink';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { PastEstimates } from '@/components/nowcast/PastEstimates';
import { Swatch } from '@/components/nowcast/parts';
import { ChartTable } from '@/components/viz/ChartTable';

/** Every estimate published so far: one a date, with a link that keeps its figures, a sentence to quote and the data. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: HISTORY_PATH,
    title: pt ? 'Estimativas publicadas para as legislativas' : 'Published estimates for the next election',
    description: pt
      ? 'Todas as estimativas publicadas de deputados e votos para as próximas legislativas, com link permanente, texto para citar e ficheiro CSV.'
      : 'Every published estimate of seats and votes for Portugal’s next parliamentary election, with a permanent link, a citation and a CSV file.',
  });
}

export default async function PublishedEstimatesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: param } = await params;
  setRequestLocale(param);
  const t = await getTranslations({ locale: param });
  const locale = param === 'en' ? 'en' : 'pt';
  const pt = locale === 'pt';
  const estimates = await loadNowcastHistory();
  const hero = { compact: true, back: { href: '/eleicoes/proximas-legislativas', label: pt ? 'Próximas legislativas' : 'Next parliamentary election', locale } };

  if (!estimates) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <main id="main-content" tabIndex={-1}>
          <PageHero {...hero} title={pt ? 'As estimativas não estão disponíveis' : 'The estimates are not available'} />
          <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-6 px-4 py-10">
            <EmptyStateMark />
            <TextLink href="/eleicoes/arquivo" locale={locale}>{t('nav.elections')}</TextLink>
          </div>
        </main>
        <SiteFooter locale={locale} />
      </div>
    );
  }

  const parties = bySeats(estimates[0]).map(r => r.party);
  const day = (iso: string) => formatElectionShortDate(iso, locale);
  const dec = (v: number) => formatElectionNumber(v, locale, 1);
  const changed = leansChanged(estimates);
  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="resumo" locale={locale} />
        <PageHero
          {...hero}
          title={historyTitle(estimates, locale)}
          lede={pt ? 'Guardamos uma estimativa por data, cada uma com link próprio. Quando há mais do que uma versão para a mesma data, fica a última.' : 'We keep one estimate per date, each with its own link. When there is more than one version for the same date, we keep the last one.'}
        />
        <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
          <PastEstimates estimates={estimates} before={PARLIAMENTARY_2025_SEATS} sinceYear="2025" locale={locale} />

          <section aria-labelledby="todas-titulo" className="border-t border-ink pt-3">
            <h2 id="todas-titulo" className="text-xl text-ink">{pt ? 'Deputados em cada estimativa' : 'Seats in every estimate'}</h2>
            <div className="scroll-cue mt-3 max-w-[60rem] overflow-x-auto" tabIndex={0} role="region" aria-label={pt ? 'Tabela dos deputados em cada estimativa' : 'Table of the seats in every estimate'}>
              <table className="w-full min-w-[46rem] border-separate border-spacing-0 text-sm tabular-nums">
                <caption className="sr-only">{pt ? 'Deputados estimados por partido em cada data, com a margem de 90%.' : 'Estimated seats by party on each date, with the 90% margin.'}</caption>
                <thead>
                  <tr className="text-xs text-graphite">
                    <th scope="col" className="sticky left-0 border-b border-ink bg-paper pb-1 pr-3 text-left font-normal">{pt ? 'Data' : 'Date'}</th>
                    {parties.map(p => <th key={p} scope="col" className="border-b border-ink pb-1 pl-3 text-right font-semibold text-ink"><span className="inline-flex items-center gap-1.5"><Swatch party={p} />{partyName(p)}</span></th>)}
                    <th scope="col" className="border-b border-ink pb-1 pl-3 text-right font-normal">{pt ? 'Sondagens' : 'Polls'}</th>
                  </tr>
                </thead>
                <tbody>
                  {estimates.map(e => (
                    <tr key={e.date}>
                      <th scope="row" className="sticky left-0 whitespace-nowrap border-b border-grid bg-paper pr-3 text-left font-normal"><a href={`#${e.date}`} className="inline-flex min-h-11 items-center text-ink underline underline-offset-4">{day(e.date)}</a></th>
                      {parties.map(p => {
                        const r = e.parties[p];
                        return (
                          <td key={p} className="border-b border-grid py-1 pl-3 text-right">
                            {r ? <><span className="block font-display text-base font-bold leading-5 text-ink">{r.seats[0]}</span><span className="block whitespace-nowrap text-xs text-graphite">{pt ? `${r.seats[1]} a ${r.seats[2]}` : `${r.seats[1]} to ${r.seats[2]}`}</span></> : '—'}
                          </td>
                        );
                      })}
                      <td className="border-b border-grid pl-3 text-right text-ink">{e.polls}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ChartTable
              caption={pt ? 'Percentagem de votos em cada estimativa' : 'Percentage of votes in every estimate'}
              summaryLabel={pt ? 'Ver os votos' : 'View votes'}
              columns={[pt ? 'Data' : 'Date', ...parties.map(partyName)]}
              align={['left', ...parties.map(() => 'right' as const)]}
              rows={estimates.map(e => [day(e.date), ...parties.map(p => (e.parties[p] ? `${dec(e.parties[p].votes[0])} (${dec(e.parties[p].votes[1])}–${dec(e.parties[p].votes[2])})` : '—'))])}
            />
            <p className="mt-4 text-xs leading-[19px] text-graphite">
              {pt
                ? 'Modelo estimador.pt. As margens são de 90% e as percentagens de votos incluem apenas os oito maiores partidos.'
                : 'estimador.pt model. The margins are 90% ranges, and vote shares include only the eight largest parties.'}
            </p>
            {changed && <>
              <p className="mt-2 max-w-[80ch] text-sm leading-[21px] text-ink">
                {pt
                  ? `A partir da estimativa de ${formatElectionLongDate(changed, locale)}, passámos a medir o desvio de cada empresa de sondagens num partido apenas face às que já perguntaram por ele. Com as mesmas sondagens, o Chega perde cerca de 0,7 pontos e o PS ganha cerca de 0,3.`
                  : `From the ${formatElectionLongDate(changed, locale)} estimate onwards, we measure each pollster’s lean on a party only against the firms that have asked about it. With the same polls, Chega loses about 0.7 points and PS gains about 0.3.`}
              </p>
              <TextLink href={`/eleicoes/proximas-legislativas/metodologia#${pt ? 'o-desvio-de-cada-empresa' : 'pollster-leans'}`} locale={locale}>{pt ? 'Como medimos o desvio de cada empresa' : 'How we measure each pollster’s lean'}</TextLink>
            </>}
          </section>

          <section aria-labelledby="dados-titulo" className="max-w-3xl border-t border-ink pt-3">
            <h2 id="dados-titulo" className="text-xl text-ink">{pt ? 'Dados em CSV' : 'Data in CSV'}</h2>
            <p className="mt-2 text-base leading-[25px] text-ink">
              {pt
                ? 'O ficheiro tem uma linha por data e partido, com deputados, votos, margens de 90% e a probabilidade de eleger mais deputados. Atualizamos os dados a cada nova estimativa. Podes usá-lo com atribuição e sem fins comerciais (CC BY-NC 4.0).'
                : 'The file has one row per date and party, with seats, votes, 90% margins and the chance of winning the most seats. We update it with every new estimate. You can use it for non-commercial purposes with attribution (CC BY-NC 4.0).'}
            </p>
            <p className="mt-2 flex flex-wrap gap-x-6">
              <a href={HISTORY_CSV} download="estimador-legislativas.csv" className="inline-flex min-h-11 items-center text-base font-semibold text-ink underline underline-offset-4">{pt ? 'Descarregar CSV' : 'Download CSV'}</a>
              <TextLink href="/sobre#reutilizar" locale={locale}>{pt ? 'Reutilizar e citar' : 'Reuse and cite'}</TextLink>
              <TextLink href="/eleicoes/arquivo#resultados" locale={locale}>{pt ? 'O que previmos e o que aconteceu' : 'What we forecast and what happened'}</TextLink>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
