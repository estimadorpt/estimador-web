import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadLegislativeNowcast, loadSimulatorData, TWO_THIRDS } from '@/lib/utils/data-loader';
import { formatElectionLongDate, formatElectionShortDate, formatElectionNumber } from '@/lib/election-display';
import { emigrationTitle, firstTitle, leadTitle, majoritiesTitle, partyName } from '@/lib/nowcast-copy';
import { groupLabel } from '@/lib/nowcast-overview';
import { seatTotal } from '@/lib/nowcast-summary';
import { majorityGap, majorityGapLine } from '@/lib/nowcast-moves';
import { listName, listRows, listsTitle, missesInWords, missTitle, wholeSeats } from '@/lib/nowcast-context';
import { formatElectionProbability } from '@/lib/election-display';
import { formatSignedNumber } from '@/lib/typography';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { Disclosure } from '@/components/viz/Disclosure';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { NowcastSource, ProbRow, Swatch } from '@/components/nowcast/parts';
import { MissBands } from '@/components/nowcast/MissBands';
import { LeadHistogram } from '@/components/nowcast/LeadHistogram';
import { ChartTable } from '@/components/viz/ChartTable';
import { TextLink } from '@/components/brand/TextLink';

const PATH = '/eleicoes/proximas-legislativas/deputados';
const SMALL = ['IL', 'L', 'CDU', 'BE', 'PAN'];
/** The emigration seats each pattern gives (estimador-elections `seat_prediction.py`, the diaspora scenarios). */
const PATTERN_SEATS: Record<string, string> = { '2025': 'Chega 2, AD 2', '2024': 'PS 1, Chega 2, AD 1', '2022': 'PS 3, AD 1', '2019': 'PS 2, AD 2' };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Deputados e maiorias nas próximas legislativas' : 'Seats and majorities in the next election',
    description: pt
      ? 'Hipóteses de cada partido ficar em 1.º, de maioria absoluta, de dois terços e o peso dos 4 deputados da emigração.'
      : 'Chances of each party finishing first, of an absolute majority, of two-thirds and what the 4 emigration seats decide.',
  });
}

function Block({ note, title, children }: { note: string; title: string; children: React.ReactNode }) {
  return (
    <section className="max-w-2xl border-t border-ink pt-3">
      <h2 className="text-xl text-ink">{title}</h2>
      <p className="mt-1 text-sm text-graphite">{note}</p>
      {children}
    </section>
  );
}

export default async function NowcastSeatsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const loc = pt ? 'pt' : 'en';
  const nowcast = await loadLegislativeNowcast();
  if (!nowcast.available) notFound();
  const { file, seats, majorities, singleMajority, otherSums, twoThirds, patterns, leaderChange, patternYears, votes, leadHistogram: leadHist, context } = nowcast;
  const histOutcomes = leadHist ? [...Object.entries(seats.first).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]).map(([p]) => p), ...(seats.tie > 0 ? ['tie'] : [])] : [];
  const { run, previous } = file;
  const longDate = (iso: string) => formatElectionLongDate(iso, locale);
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);
  const dec = (v: number) => formatElectionNumber(v, locale, 1);
  const firstPoll = [...file.polls].sort((a, b) => a.fieldwork_end.localeCompare(b.fieldwork_end))[0];
  const source = { polls: file.polls.length, from: longDate(firstPoll?.fieldwork_end ?? previous.date), to: longDate(run.last_poll), locale };
  const emigrationNote = pt ? `Os 4 deputados da emigração são repartidos como em ${patternYears.join(' e ')}.` : `The 4 emigration seats are shared out as in ${patternYears.join(' and ')}.`;
  const ranked = Object.entries(seats.first).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]);
  const label = (parties: readonly string[]) => (parties.length > 3 ? (pt ? 'Esquerda' : 'The left') : groupLabel(parties, locale));
  const smallSeats = seatTotal(seats.seats, SMALL);
  const smallVotes = SMALL.reduce((sum, p) => sum + (votes[p] ?? 0), 0);
  const proportional = Math.round((smallVotes / 100) * 230);
  /** A bar's edge in the histogram's twin: "+3", "−2", and a plain "0". */
  const edge = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
  // The emigration table's two columns: the two parties most often first, read from the figures.
  const [firstA, firstB] = ranked.map(([p]) => p);
  // Today's seats had the polls missed by as much as in past elections, and with joint lists.
  const misses = (context?.misses ?? []).map(m => ({ year: m.year, miss: m.miss, seats: wholeSeats(m.seats) }));
  const bySeats = [...seats.seats].sort((a, b) => b.seats - a.seats);
  const lists = context ? listRows(context, seats.seats) : [];
  // How far the party with the most seats is from a majority of its own, while none has a real chance of one.
  const simulator = singleMajority.reach < 0.05 ? await loadSimulatorData() : null;
  const gap = simulator && majorityGap(simulator, votes, bySeats[0].party, bySeats[0].seats, 116);
  const signed = (v: number) => formatSignedNumber(v, locale, 1);

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="deputados" locale={locale} />
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
          eyebrow={pt ? 'Próximas legislativas' : 'Next parliamentary election'}
          title={firstTitle(seats.first, loc)}
          meta={<span>{pt ? `Estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}. Sem eleições marcadas.` : `Model estimate of ${shortDate(run.as_of)}, with polls to ${shortDate(run.last_poll)}. No election called.`}</span>}
        />
        <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
          <section aria-labelledby="primeiro-titulo" className="max-w-3xl border-t border-ink pt-3">
            {leadHist ? (
              <>
                <h2 id="primeiro-titulo" className="text-xl text-ink">{leadTitle(leadHist, loc)}</h2>
                <div className="mt-3">
                  <LeadHistogram h={leadHist} first={seats.first} tie={seats.tie} locale={locale} />
                </div>
                <ChartTable
                  caption={pt ? 'Vantagem nos votos e quem elege mais deputados' : 'Vote lead and who wins the most seats'}
                  summaryLabel={pt ? 'Ver tabela' : 'View table'}
                  columns={[pt ? 'Vantagem (pts)' : 'Lead (pts)', ...histOutcomes.map(o => (o === 'tie' ? (pt ? 'Empate' : 'Tie') : partyName(o))), pt ? 'Resultados possíveis' : 'Possible results']}
                  align={['left', ...histOutcomes.map(() => 'right' as const), 'right']}
                  rows={leadHist.bins.map(b => {
                    const n = Object.values(b.counts).reduce((x, y) => x + y, 0);
                    return [`${edge(b.x)} ${pt ? 'a' : 'to'} ${edge(b.x + 1)}`, ...histOutcomes.map(o => (n ? `${Math.round((100 * (b.counts[o] ?? 0)) / n)}%` : '—')), String(n)];
                  })}
                />
              </>
            ) : (
              <table className="w-full border-collapse border-t border-ink">
                <caption className="sr-only">{pt ? 'Hipóteses de cada partido eleger mais deputados do que qualquer outro.' : 'Each party’s chance of winning more seats than any other.'}</caption>
                <tbody>
                  {ranked.map(([p, v]) => <ProbRow key={p} label={partyName(p)} parties={[p]} p={v} locale={locale} />)}
                  {seats.tie > 0 && <ProbRow label={pt ? 'Empate' : 'Tie'} p={seats.tie} locale={locale} />}
                </tbody>
              </table>
            )}
          </section>

          <Block note={pt ? 'Maioria absoluta (116 deputados)' : 'Absolute majority (116 seats)'} title={majoritiesTitle(majorities, loc)}>
            <table className="mt-3 w-full border-collapse border-t border-ink">
              <caption className="sr-only">{pt ? 'Hipóteses de cada soma chegar aos 116 deputados.' : 'Chance of each group reaching 116 seats.'}</caption>
              <tbody>
                {[...majorities].reverse().map(m => <ProbRow key={m.parties.join('+')} label={label(m.parties)} parties={m.parties} p={m.reach} locale={locale} />)}
              </tbody>
            </table>
            {gap && <p className="mt-3 text-base leading-6 text-ink">{majorityGapLine(bySeats[0].party, gap, loc)}</p>}
            <p className="mt-4 border-b border-ink pb-1 text-xs font-semibold text-ink">{pt ? `Dois terços (${TWO_THIRDS} deputados)` : `Two-thirds (${TWO_THIRDS} seats)`}</p>
            <table className="w-full border-collapse">
              <caption className="sr-only">{pt ? 'Hipóteses de dois terços e de o Chega os travar sozinho.' : 'Chance of two-thirds, and of Chega blocking it alone.'}</caption>
              <tbody>
                <ProbRow label={pt ? 'PS e AD' : 'PS and AD'} parties={['PS', 'AD']} p={twoThirds.centre.reach} locale={locale} />
                <ProbRow label={pt ? `O Chega elege ${230 - TWO_THIRDS + 1} ou mais deputados e pode travar sozinho uma revisão constitucional` : `Chega wins ${230 - TWO_THIRDS + 1} or more seats and can block a constitutional revision on its own`} parties={['CH']} p={twoThirds.blocking.reach} locale={locale} />
              </tbody>
            </table>
            <Disclosure summary={pt ? 'E com o Chega?' : 'And with Chega?'} className="mt-1">
              <table className="w-full border-collapse">
                <caption className="sr-only">{pt ? 'Hipóteses das somas com o Chega.' : 'Chances of seat sums with Chega.'}</caption>
                <tbody>
                  {otherSums.map(m => <ProbRow key={m.parties.join('+')} label={pt ? `${label(m.parties)} com maioria` : `${label(m.parties)} with a majority`} parties={m.parties} p={m.reach} locale={locale} />)}
                  <ProbRow label={pt ? `${label(['AD', 'IL', 'CH'])} com dois terços` : `${label(['AD', 'IL', 'CH'])} with two-thirds`} parties={['AD', 'IL', 'CH']} p={twoThirds.right.reach} locale={locale} />
                </tbody>
              </table>
            </Disclosure>
          </Block>

          {misses.length > 0 && (
            <Block note={pt ? 'Erros das sondagens em eleições passadas' : 'Past polling errors'} title={missTitle(misses, loc)}>
              <MissBands
                rows={bySeats.slice(0, 3).map(s => ({ party: s.party, seats: s.seats, lo: seats.range[s.party].lo, hi: seats.range[s.party].hi, misses: misses.map(m => ({ year: m.year, seats: m.seats[s.party] ?? 0 })) }))}
                locale={locale}
              />
              <p className="mt-3 text-sm leading-5 text-graphite">
                {pt ? 'O erro de cada ano é a diferença entre o que este modelo estimaria dois dias antes da eleição e o resultado.' : 'Each year’s miss is the gap between what this model would have estimated two days before the vote and the result.'}{' '}
                {missesInWords(misses, loc)}
              </p>
              <ChartTable
                caption={pt ? 'Estimativa atual de deputados com o erro das sondagens de eleições passadas' : 'Today’s seat estimate with the polling errors of past elections'}
                summaryLabel={pt ? 'Ver todos os partidos' : 'See every party'}
                columns={[pt ? 'Partido' : 'Party', pt ? 'Hoje' : 'Today', ...misses.flatMap(m => (pt ? [`Erro de ${m.year} (pts)`, `Deputados (${m.year})`] : [`${m.year} miss (pts)`, `Seats (${m.year})`]))]}
                align={['left', ...Array.from({ length: 1 + 2 * misses.length }, () => 'right' as const)]}
                rows={bySeats.map(s => [partyName(s.party), String(s.seats), ...misses.flatMap(m => [signed(m.miss[s.party] ?? 0), String(m.seats[s.party] ?? 0)])])}
              />
            </Block>
          )}

          {lists.length > 0 && (
            <Block note={pt ? 'Listas conjuntas' : 'Joint lists'} title={listsTitle(lists, loc)}>
              <table className="mt-3 w-full border-collapse border-t border-ink text-sm">
                <caption className="sr-only">{pt ? 'Deputados de cada grupo em listas separadas ou numa só lista e hipótese de ficar em primeiro.' : 'Each group’s seats on separate lists or a single list, and its chance of finishing first.'}</caption>
                <thead>
                  <tr className="border-b border-grid align-bottom text-xs text-graphite">
                    <th scope="col" className="py-1.5 text-left font-normal"><span className="sr-only">{pt ? 'Partidos' : 'Parties'}</span></th>
                    <th scope="col" className="pl-3 text-right font-normal">{pt ? 'Separados' : 'Apart'}</th>
                    <th scope="col" className="pl-3 text-right font-normal">{pt ? 'Juntos' : 'Together'}</th>
                    <th scope="col" className="pl-3 text-right font-normal">{pt ? 'Em 1.º juntos' : 'First if together'}</th>
                  </tr>
                </thead>
                <tbody>
                  {lists.map(l => (
                    <tr key={l.parties.join('+')} className="border-b border-grid">
                      <th scope="row" className="py-2 text-left font-normal text-ink">
                        <span className="flex flex-wrap items-center gap-x-1.5">{l.parties.map(p => <Swatch key={p} party={p} />)}<span>{listName(l.parties, loc).replace(/^./, c => c.toUpperCase())}</span></span>
                      </th>
                      <td className="pl-3 text-right tabular-nums text-graphite">{l.apart}</td>
                      <td className="pl-3 text-right font-display text-base font-bold tabular-nums text-ink">{l.together}</td>
                      <td className="whitespace-nowrap pl-3 text-right tabular-nums text-ink">{formatElectionProbability(l.firstTogether, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-sm leading-5 text-graphite">{pt ? 'O cálculo soma os votos que cada partido teria hoje. Uma lista conjunta pode ganhar ou perder eleitores.' : 'This adds up the votes each party would win today. A joint list could gain or lose voters.'}</p>
            </Block>
          )}

          <Block note={pt ? 'Emigração (4 deputados)' : 'Emigration (4 seats)'} title={emigrationTitle(leaderChange, patternYears, loc)}>
            <table className="mt-3 w-full border-collapse border-t border-ink text-sm">
              <caption className="sr-only">{firstB
                ? (pt ? 'Hipóteses de os dois partidos mais vezes à frente ficarem em primeiro, conforme a repartição da emigração.' : 'Chances of the top two parties finishing first, by how emigration seats are shared out.')
                : (pt ? 'Hipóteses de o partido mais vezes à frente ficar em primeiro, conforme a repartição da emigração.' : 'Chances of the leading party finishing first, by how emigration seats are shared out.')}</caption>
              <thead>
                <tr className="border-b border-grid text-xs text-graphite">
                  <th scope="col" className="py-1.5 text-left font-normal">{pt ? 'Repartição como em' : 'Shared out as in'}</th>
                  {[firstA, firstB].filter(Boolean).map((party, i) => (
                    <th key={party} scope="col" className={`${i ? 'pl-3 ' : ''}text-right font-normal`}>{pt ? `${partyName(party)} em 1.º` : `${partyName(party)} first`}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {patterns.map(p => (
                  <tr key={p.pattern} className="border-b border-grid">
                    <th scope="row" className="py-1.5 text-left font-normal text-ink">{p.year} <span className="text-graphite">({PATTERN_SEATS[p.year] ?? ''})</span></th>
                    {[firstA, firstB].filter(Boolean).map((party, i) => (
                      <td key={party} className={`${i ? 'pl-3 ' : ''}text-right tabular-nums text-ink`}>{Math.round(100 * (p.outright[party] ?? 0))}%</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-sm leading-5 text-graphite">{pt ? `A estimativa usa ${patternYears.join(' e ')}, as eleições mais recentes.` : `The estimate uses ${patternYears.join(' and ')}, the most recent elections.`}</p>
          </Block>

          <Block note={pt ? 'Votos e deputados' : 'Votes and seats'} title={pt ? `IL, Livre, CDU, BE e PAN elegeriam ${smallSeats} deputados, mas teriam ${proportional} na proporção dos seus votos` : `IL, Livre, CDU, BE and PAN would win ${smallSeats} seats, compared with ${proportional} in proportion to their votes`}>
            <p className="mt-2 text-base leading-6 text-ink">{pt ? `Os cinco somam ${dec(smallVotes)}% dos votos entre os oito maiores partidos.` : `Together they hold ${dec(smallVotes)}% of the vote among the eight largest parties.`}</p>
            <NowcastSource {...source} note={emigrationNote} />
          </Block>

          {/* The seat simulator works on the 2025 result, not on this estimate: the line says so,
              so the reader does not expect today's seats when the page opens. */}
          <section className="max-w-2xl border-t border-rule pt-3">
            <TextLink href="/eleicoes/simulador" locale={locale} className="text-base">
              {pt ? 'Simular deputados a partir dos votos de 2025' : 'Simulate seats from the 2025 vote'}
              <span aria-hidden="true">&nbsp;→</span>
            </TextLink>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
