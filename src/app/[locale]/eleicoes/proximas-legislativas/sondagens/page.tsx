import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadLegislativeNowcast, NOWCAST_GAP_PARTIES } from '@/lib/utils/data-loader';
import { formatElectionDate, formatElectionLongDate, formatElectionShortDate, formatElectionNumber, pollsterDisplayName } from '@/lib/election-display';
import { onModelBase } from '@/lib/legislative-nowcast';
import { Art, art, gapTitle, partyName, pollsterArt, trendTitle } from '@/lib/nowcast-copy';
import { firmsTitle, pollLogTitle } from '@/lib/nowcast-context';
import { clearMoves, movesTitle, recentLine } from '@/lib/nowcast-moves';
import { formatElectionProbability } from '@/lib/election-display';
import { formatSignedNumber } from '@/lib/typography';
import { Header } from '@/components/Header';
import { RouteMessages } from '@/components/RouteMessages';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { DataCard } from '@/components/viz/DataCard';
import { ChartTable } from '@/components/viz/ChartTable';
import { PollingChart } from '@/components/charts/PollingChart';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { NowcastSource } from '@/components/nowcast/parts';

const PATH = '/eleicoes/proximas-legislativas/sondagens';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Sondagens para as próximas legislativas' : 'Polls for the next parliamentary election',
    description: pt
      ? 'Todas as sondagens desde as legislativas de 2025, a evolução dos partidos e quanto cada empresa se afasta da estimativa.'
      : 'Every poll since the 2025 parliamentary election, how each party moved and how far each pollster sits from the model estimate.',
  });
}

export default async function NowcastPollsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const loc = pt ? 'pt' : 'en';
  const nowcast = await loadLegislativeNowcast();
  if (!nowcast.available) notFound();
  const { file, votes, gaps, context } = nowcast;
  const { run, previous, trend } = file;
  const longDate = (iso: string) => formatElectionLongDate(iso, locale);
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);
  const count = (n: number) => formatElectionNumber(n, locale);
  const dec = (v: number) => formatElectionNumber(v, locale, 1);
  const prevYear = previous.date.slice(0, 4);
  const firstPoll = [...file.polls].sort((a, b) => a.fieldwork_end.localeCompare(b.fieldwork_end))[0];

  // Since the last election: each party's estimate against its 2025 share, both among the eight parties.
  const changes = file.national.map(r => ({ party: r.party, change: (votes[r.party] ?? 0) - 100 * (previous.shares[r.party] ?? 0) }));
  const big3 = file.national.slice(0, 3).map(r => r.party);
  const listOf = (items: string[], and: string) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`);
  const lede = pt
    ? `${listOf(big3.map((p, i) => `${i === 0 ? `${Art(p)} passou` : art(p)} de ${dec(100 * (previous.shares[p] ?? 0))}% para ${dec(votes[p] ?? 0)}%`), 'e')}, contando apenas os oito maiores partidos e, em ${prevYear}, sem o voto da emigração.`
    : `${listOf(big3.map(p => `${partyName(p)} ${p === big3[0] ? 'moved ' : ''}from ${dec(100 * (previous.shares[p] ?? 0))}% to ${dec(votes[p] ?? 0)}%`), 'and')}, counting only the eight largest parties and, in ${prevYear}, excluding the emigration vote.`;

  // What changed lately by more than its margin; null while the trend is shorter than six months.
  const halfYear = clearMoves(trend, 26);
  const recent = halfYear ? `${recentLine(clearMoves(trend, 13) ?? [], halfYear, loc)} ` : '';

  const dots = file.polls.flatMap(poll =>
    Object.entries(onModelBase(poll.shares, file.parties)).filter(([, share]) => share > 0).map(([party, share]) => ({ date: poll.fieldwork_end, party, share })),
  );
  const gapRows = gaps.map(g => ({ name: pollsterDisplayName(g.pollster), polls: g.polls, gap: g.gap, above: g.above, tracking: g.tracking }));
  const signed = (v: number) => (!Number.isFinite(v) ? '—' : `${v > 0.05 ? '+' : v < -0.05 ? '−' : ''}${dec(Math.abs(v))}`);
  const source = { polls: file.polls.length, from: longDate(firstPoll?.fieldwork_end ?? previous.date), to: longDate(run.last_poll), locale };
  const listParties = ['AD', 'PS', 'CH', 'IL', 'L', 'CDU', 'BE', 'PAN'];

  // What each poll changed when it came in, and the estimate without each firm.
  const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(pt ? 'pt-PT' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const log = (context?.polls ?? []).map(p => ({ name: pollsterDisplayName(p.pollster), day: day(p.date), date: p.date, change: p.change }));
  const without = (context?.firms.without ?? []).map(f => ({ name: pollsterDisplayName(f.pollster), polls: f.polls, first: f.first }));

  return (
    <RouteMessages route="eleicoes/proximas-legislativas/sondagens" locale={locale}>
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="sondagens" locale={locale} />
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
          eyebrow={pt ? 'Próximas legislativas' : 'Next parliamentary election'}
          title={trendTitle(changes, prevYear, loc)}
          lede={lede}
          meta={<span>{pt ? `Estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}. Sem eleições marcadas.` : `Model estimate of ${shortDate(run.as_of)}, with polls to ${shortDate(run.last_poll)}. No election called.`}</span>}
        />
        <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
          <section aria-label={pt ? 'Evolução dos partidos' : 'Party trends'} className="max-w-3xl">
            <DataCard titleAs="h2" title={movesTitle(halfYear ?? [], loc) || (pt ? `Votos desde ${prevYear}` : `Vote share since ${prevYear}`)} subtitle={`${recent}${pt ? 'Cada quadrado é uma sondagem, a linha é a estimativa e a faixa mostra onde cada partido fica 9 em cada 10 vezes, sem o erro comum às sondagens.' : 'Each square is a poll, the line is the estimate and the band shows where each party stands 9 times out of 10, without shared polling error.'}`}>
              <PollingChart series={{ dates: trend.dates, parties: trend.parties }} voteShareLabel={pt ? '% dos votos' : '% of the vote'} band={{ percent: Math.round(trend.interval * 100), hdi: false }} showNote={false} polls={dots} endLabels="party" endValues={votes} />
            </DataCard>
          </section>

          <section aria-labelledby="empresas-titulo" className="max-w-3xl border-t border-ink pt-3">
            <h2 id="empresas-titulo" className="text-xl text-ink">{gapTitle(gapRows, loc)}</h2>
            <table className="mt-3 w-full border-collapse text-sm">
              <caption className="sr-only">{pt ? 'Diferença média, em pontos, entre cada empresa e a estimativa da mesma semana.' : 'Mean gap, in points, between each pollster and the same week’s estimate.'}</caption>
              <thead>
                <tr className="border-b border-grid text-xs text-graphite">
                  <th scope="col" className="py-1.5 text-left font-normal">{pt ? 'Empresa (sondagens)' : 'Pollster (polls)'}</th>
                  {NOWCAST_GAP_PARTIES.map(p => <th key={p} scope="col" className="pl-3 text-right font-normal">{partyName(p)}</th>)}
                </tr>
              </thead>
              <tbody>
                {gapRows.map(g => (
                  <tr key={`${g.name}-${g.tracking}`} className="border-b border-grid">
                    <th scope="row" className="py-1.5 text-left font-normal text-ink">{g.name}{!g.tracking && gapRows.some(o => o.name === g.name && o.tracking) ? (pt ? ', avulsas' : ', one-off') : ''} <span className="text-graphite">({g.tracking ? (pt ? `tracking, ${count(g.polls)} vagas` : `tracker, ${count(g.polls)} waves`) : count(g.polls)})</span></th>
                    {NOWCAST_GAP_PARTIES.map(p => <td key={p} className="py-1.5 pl-3 text-right tabular-nums text-ink">{signed(g.gap[p])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-sm leading-5 text-graphite">{pt ? 'Diferença média em pontos face à estimativa da mesma semana, entre os oito maiores partidos. Um valor positivo significa que a empresa dá mais ao partido do que a estimativa.' : 'Mean gap in points against the same week’s estimate, among the eight largest parties. A positive value means the pollster gives the party more than the estimate.'}</p>
            <div className="mt-3">
              <ChartTable
                caption={pt ? 'Sondagens desde as últimas legislativas' : 'Polls since the last parliamentary election'}
                summaryLabel={pt ? `Ver as ${count(file.polls.length)} sondagens como foram publicadas` : `Show the ${count(file.polls.length)} polls as published`}
                columns={[pt ? 'Empresa' : 'Pollster', pt ? 'Último dia de entrevistas' : 'Last interview day', pt ? 'Amostra' : 'Sample', ...listParties.map(partyName)]}
                align={['left', 'left', 'right', ...listParties.map(() => 'right' as const)]}
                rows={[...file.polls].sort((a, b) => b.fieldwork_end.localeCompare(a.fieldwork_end)).map(poll => [
                  pollsterDisplayName(poll.pollster),
                  formatElectionDate(poll.fieldwork_end, locale),
                  poll.sample_size != null ? count(poll.sample_size) : '—',
                  ...listParties.map(p => (poll.shares[p] ? dec(poll.shares[p] * 100) : '—')),
                ])}
              />
            </div>
            {!context && <NowcastSource {...source} />}
          </section>

          {context && (
            <section aria-labelledby="mudancas-titulo" className="max-w-3xl border-t border-ink pt-3">
              <h2 id="mudancas-titulo" className="text-xl text-ink">{pollLogTitle(log, big3, loc)}</h2>
              <table className="mt-3 w-full border-collapse text-sm">
                <caption className="sr-only">{pt ? 'Variação em pontos da estimativa de cada partido com cada sondagem, da mais recente para a mais antiga.' : 'How many points each party’s estimate moved with each poll, latest first.'}</caption>
                <thead>
                  <tr className="border-b border-grid text-xs text-graphite">
                    <th scope="col" className="py-1.5 text-left font-normal">{pt ? 'Sondagem (último dia de entrevistas)' : 'Poll (last day of interviews)'}</th>
                    {big3.map(p => <th key={p} scope="col" className="w-16 pl-3 text-right font-normal">{partyName(p)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {log.map(p => (
                    <tr key={`${p.name}-${p.date}`} className="border-b border-grid">
                      <th scope="row" className="py-1.5 text-left font-normal text-ink">{p.name} <span className="text-graphite">({shortDate(p.date).replace(/ \d{4}$/, '')})</span></th>
                      {big3.map(party => <td key={party} className="py-1.5 pl-3 text-right tabular-nums text-ink">{formatSignedNumber(p.change[party] ?? 0, locale, 1)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-sm leading-5 text-graphite">{pt ? 'Quantos pontos a estimativa mudou à entrada de cada sondagem. Uma sondagem tem pouco efeito quando repete o que a mesma empresa já mostrava.' : 'How many points the estimate moved when each poll was added. A poll makes little difference when it repeats what the same pollster was already finding.'}</p>
            </section>
          )}

          {context && (
            <section aria-labelledby="sem-titulo" className="max-w-3xl border-t border-ink pt-3">
              <h2 id="sem-titulo" className="text-xl text-ink">{firmsTitle({ all: context.firms.all, without }, loc)}</h2>
              <table className="mt-3 w-full border-collapse text-sm">
                <caption className="sr-only">{pt ? 'Hipótese de cada partido eleger mais deputados com todas as empresas e retirando uma de cada vez.' : 'Each party’s chance of winning the most seats with all pollsters and leaving out one at a time.'}</caption>
                <thead>
                  <tr className="border-b border-grid text-xs text-graphite">
                    <th scope="col" className="py-1.5 text-left font-normal">{pt ? 'Hipótese de ficar em 1.º' : 'Chance of finishing first'}</th>
                    {big3.map(p => <th key={p} scope="col" className="w-16 pl-3 text-right font-normal">{partyName(p)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {[{ label: pt ? 'Com todas as empresas' : 'With all pollsters', first: context.firms.all.first, bold: true },
                    ...without.map(f => ({ label: pt ? `Sem ${pollsterArt(f.name)}` : `Without ${f.name}`, first: f.first, bold: false }))].map(row => (
                    <tr key={row.label} className="border-b border-grid">
                      <th scope="row" className={`py-1.5 text-left text-ink ${row.bold ? 'font-semibold' : 'font-normal'}`}>{row.label}</th>
                      {big3.map(p => <td key={p} className={`py-1.5 pl-3 text-right tabular-nums text-ink ${row.bold ? 'font-semibold' : ''}`}>{formatElectionProbability(row.first[p] ?? 0, locale)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
              <NowcastSource {...source} />
            </section>
          )}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
    </RouteMessages>
  );
}
