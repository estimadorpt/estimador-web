import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadLegislativeNowcast, TWO_THIRDS } from '@/lib/utils/data-loader';
import { formatElectionLongDate, formatElectionShortDate, formatElectionNumber } from '@/lib/election-display';
import { emigrationTitle, firstTitle, leadTitle, majoritiesTitle, partyName } from '@/lib/nowcast-copy';
import { groupLabel } from '@/lib/nowcast-overview';
import { seatTotal } from '@/lib/nowcast-summary';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { Disclosure } from '@/components/viz/Disclosure';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { NowcastSource, ProbRow } from '@/components/nowcast/parts';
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
    title: pt ? 'Próximas legislativas: quem elege mais deputados' : 'Next parliamentary election: who wins the most seats',
    description: pt
      ? 'As hipóteses de cada partido ficar em primeiro, de cada maioria e dos dois terços, e o que decidem os deputados da emigração.'
      : 'The chances of each party coming first, of each majority and of two-thirds, and what the emigration seats decide.',
  });
}

function Block({ kicker, title, children }: { kicker: string; title: string; children: React.ReactNode }) {
  return (
    <section className="max-w-2xl border-t border-ink pt-3">
      <p className="text-[12.5px] text-graphite">{kicker}</p>
      <h2 className="mt-0.5 text-[21px] leading-[27px] text-ink">{title}</h2>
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
  const { file, seats, majorities, otherSums, twoThirds, patterns, leaderChange, patternYears, votes, leadHistogram: leadHist } = nowcast;
  const histOutcomes = leadHist ? [...Object.entries(seats.first).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]).map(([p]) => p), ...(seats.tie > 0 ? ['tie'] : [])] : [];
  const { run, previous } = file;
  const longDate = (iso: string) => formatElectionLongDate(iso, locale);
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);
  const dec = (v: number) => formatElectionNumber(v, locale, 1);
  const firstPoll = [...file.polls].sort((a, b) => a.fieldwork_end.localeCompare(b.fieldwork_end))[0];
  const source = { polls: file.polls.length, from: longDate(firstPoll?.fieldwork_end ?? previous.date), to: longDate(run.last_poll), locale };
  const emigrationNote = pt ? `Os 4 deputados da emigração repartidos como em ${patternYears.join(' e ')}.` : `The 4 emigration seats shared out as in ${patternYears.join(' and ')}.`;
  const ranked = Object.entries(seats.first).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]);
  const label = (parties: readonly string[]) => (parties.length > 3 ? (pt ? 'Esquerda' : 'The left') : groupLabel(parties, locale));
  const smallSeats = seatTotal(seats.seats, SMALL);
  const smallVotes = SMALL.reduce((sum, p) => sum + (votes[p] ?? 0), 0);
  const proportional = Math.round((smallVotes / 100) * 230);
  /** A bar's edge in the histogram's twin: "+3", "−2", and a plain "0". */
  const edge = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
  // The emigration table's two columns: the two parties most often first, read from the figures.
  const [firstA, firstB] = ranked.map(([p]) => p);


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
          meta={<span>{pt ? `Estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}` : `Estimate of ${shortDate(run.as_of)}, with polls up to ${shortDate(run.last_poll)}`}</span>}
        />
        <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
          <section aria-labelledby="primeiro-titulo" className="max-w-3xl">
            {leadHist ? (
              <>
                <h2 id="primeiro-titulo" className="text-[21px] leading-[27px] text-ink">{leadTitle(leadHist, loc)}</h2>
                <div className="mt-3">
                  <LeadHistogram h={leadHist} first={seats.first} tie={seats.tie} locale={locale} />
                </div>
                <ChartTable
                  caption={pt ? 'Cenários por vantagem nos votos e quem elege mais deputados' : 'Scenarios by lead in votes and who wins most seats'}
                  summaryLabel={pt ? 'Ver como tabela' : 'Show as a table'}
                  columns={[pt ? 'Vantagem, pontos' : 'Lead, points', ...histOutcomes.map(o => (o === 'tie' ? (pt ? 'Empate' : 'Tie') : partyName(o))), pt ? 'Cenários' : 'Scenarios']}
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

          <Block kicker={pt ? 'Maioria absoluta, 116 deputados' : 'Absolute majority, 116 seats'} title={majoritiesTitle(majorities, loc)}>
            <table className="mt-3 w-full border-collapse border-t border-ink">
              <caption className="sr-only">{pt ? 'Hipóteses de cada soma de partidos chegar aos 116 e aos dois terços.' : 'The chance of each group of parties reaching 116 seats and two-thirds.'}</caption>
              <tbody>
                {[...majorities].reverse().map(m => <ProbRow key={m.parties.join('+')} label={label(m.parties)} parties={m.parties} p={m.reach} locale={locale} />)}
              </tbody>
            </table>
            <p className="mt-4 border-b border-ink pb-1 text-[12.5px] font-semibold text-ink">{pt ? `Dois terços, ${TWO_THIRDS} deputados` : `Two-thirds, ${TWO_THIRDS} seats`}</p>
            <table className="w-full border-collapse">
              <caption className="sr-only">{pt ? 'Hipóteses dos dois terços e de o Chega, sozinho, os travar.' : 'The chance of two-thirds, and of Chega blocking them on its own.'}</caption>
              <tbody>
                <ProbRow label={pt ? 'PS e AD' : 'PS and AD'} parties={['PS', 'AD']} p={twoThirds.centre.reach} locale={locale} />
                <ProbRow label={pt ? `Chega com ${230 - TWO_THIRDS + 1} ou mais: trava sozinho uma revisão da Constituição` : `Chega with ${230 - TWO_THIRDS + 1} or more: blocks a constitutional revision on its own`} parties={['CH']} p={twoThirds.blocking.reach} locale={locale} />
              </tbody>
            </table>
            <Disclosure summary={pt ? 'E com o Chega?' : 'And with Chega?'} className="mt-1">
              <table className="w-full border-collapse">
                <caption className="sr-only">{pt ? 'Hipóteses das somas com o Chega.' : 'The chances of the sums with Chega.'}</caption>
                <tbody>
                  {otherSums.map(m => <ProbRow key={m.parties.join('+')} label={pt ? `${label(m.parties)}, maioria` : `${label(m.parties)}, majority`} parties={m.parties} p={m.reach} locale={locale} />)}
                  <ProbRow label={pt ? `${label(['AD', 'IL', 'CH'])}, dois terços` : `${label(['AD', 'IL', 'CH'])}, two-thirds`} parties={['AD', 'IL', 'CH']} p={twoThirds.right.reach} locale={locale} />
                </tbody>
              </table>
            </Disclosure>
          </Block>

          <Block kicker={pt ? 'Emigração, 4 deputados' : 'Emigration, 4 seats'} title={emigrationTitle(leaderChange, patternYears, loc)}>
            <table className="mt-3 w-full border-collapse border-t border-ink text-[14.5px]">
              <caption className="sr-only">{firstB
                ? (pt ? 'Hipóteses de os dois partidos mais vezes à frente ficarem em primeiro, conforme a forma como se repartem os deputados da emigração.' : 'The chances of the two parties most often ahead coming first, depending on how the emigration seats are shared out.')
                : (pt ? 'Hipóteses de o partido mais vezes à frente ficar em primeiro, conforme a forma como se repartem os deputados da emigração.' : 'The chances of the party most often ahead coming first, depending on how the emigration seats are shared out.')}</caption>
              <thead>
                <tr className="border-b border-grid text-[12.5px] text-graphite">
                  <th scope="col" className="py-1.5 text-left font-normal">{pt ? 'Se os 4 deputados se repartirem como em' : 'If the 4 seats are shared out as in'}</th>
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
            <p className="mt-2 text-[14px] leading-5 text-graphite">{pt ? `As contas da página usam ${patternYears.join(' e ')}, as eleições mais recentes.` : `The page’s figures use ${patternYears.join(' and ')}, the most recent elections.`}</p>
          </Block>

          <Block kicker={pt ? 'Votos e deputados' : 'Votes and seats'} title={pt ? `IL, Livre, CDU, BE e PAN elegeriam ${smallSeats} deputados; se os lugares fossem proporcionais aos votos, seriam ${proportional}` : `IL, Livre, CDU, BE and PAN would win ${smallSeats} seats; in proportion to their votes, they would have ${proportional}`}>
            <p className="mt-2 text-[15.5px] leading-6 text-ink">{pt ? `Os cinco somam ${dec(smallVotes)}% dos votos dos oito maiores partidos.` : `Together they have ${dec(smallVotes)}% of the votes of the eight largest parties.`}</p>
            <NowcastSource {...source} note={emigrationNote} />
          </Block>

          {/* The seat simulator works on the 2025 result, not on this estimate: the line says so,
              so the reader does not expect today's seats when the page opens. */}
          <section className="max-w-2xl border-t border-rule pt-3">
            <TextLink href="/eleicoes/simulador" locale={locale} className="text-[15.5px]">
              {pt ? 'Muda os votos e vê os deputados que dariam' : 'Change the votes and see the seats they would give'}
              <span aria-hidden="true">&nbsp;→</span>
            </TextLink>
            <p className="text-[14px] leading-5 text-graphite">
              {pt ? 'O simulador de mandatos parte do resultado oficial de 2025, não desta estimativa.' : 'The seat simulator starts from the official 2025 result, not from this estimate.'}
            </p>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
