import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { partyColors } from '@/lib/config/colors';
import { BRAND } from '@/lib/brand';
import { loadLegislativeNowcast, loadPopularity } from '@/lib/utils/data-loader';
import { formatElectionLongDate, formatElectionNumber, formatElectionShortDate } from '@/lib/election-display';
import { formatSignedNumber } from '@/lib/typography';
import { inOffice, lastLevel, type Office } from '@/lib/popularity';
import {
  firmName, governmentLede, governmentTitle, leaderParty, leadersLede, leadersMissing, leadersTitle, presidentsTitle, shortName, votesLede,
  votesTitle, whole,
} from '@/lib/popularity-copy';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { TextLink } from '@/components/brand/TextLink';
import { ChannelHead } from '@/components/instrument';
import { RatingLines } from '@/components/popularity/RatingLines';
import { RatingRows, type RatingRow } from '@/components/popularity/RatingRows';
import { ChartTable } from '@/components/viz/ChartTable';
import { Disclosure } from '@/components/viz/Disclosure';

/**
 * How governments, Presidents and party leaders have been rated since 2009 (src/lib/popularity.ts).
 * While the file is not published the page says so, is noindex and is linked from nowhere.
 */
const PATH = '/eleicoes/popularidade';
/** A cell without a figure. The sentence read out for its row leaves it out. */
const NONE = '—';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Popularidade dos governos e dos líderes desde 2009' : 'Portuguese government and leader ratings since 2009',
    description: pt
      ? 'Avaliação do governo, do Presidente e dos líderes partidários a partir das sondagens depositadas na ERC desde 2009.'
      : 'Ratings of Portugal’s government, President and party leaders from polls filed with the regulator since 2009.',
    index: (await loadPopularity()) !== null,
  });
}

/** "2026-11": "nov. 2026" / "Nov 2026". */
const monthName = (month: string, locale: string) => formatElectionShortDate(`${month}-15`, locale).replace(/^15 /, '');

/** Every month of an office, the newest first. */
const monthRows = (office: Office, locale: string) =>
  [...office.holders].reverse().flatMap(h => [...h.line].reverse().map(l => [monthName(l.month, locale), shortName(h.person), whole(l.good), `${whole(l.lo)}–${whole(l.hi)}`]));

export default async function PopularityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: param } = await params;
  setRequestLocale(param);
  const locale = param === 'en' ? 'en' : 'pt';
  const pt = locale === 'pt';
  const p = await loadPopularity();
  const hero = { compact: true, back: { href: '/eleicoes/proximas-legislativas', label: pt ? 'Próximas legislativas' : 'Next election', locale }, eyebrow: pt ? 'Popularidade' : 'Ratings' };

  if (!p) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <main id="main-content" tabIndex={-1}>
          <PageHero {...hero} title={pt ? 'Os dados de popularidade ainda não foram publicados' : 'Popularity ratings have not been published yet'} />
          <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-6 px-4 py-10">
            <EmptyStateMark />
            <TextLink href="/eleicoes/proximas-legislativas" locale={locale}>{pt ? 'Próximas legislativas' : 'Next election'}</TextLink>
          </div>
        </main>
        <SiteFooter locale={locale} />
      </div>
    );
  }

  const nowcast = await loadLegislativeNowcast();
  const { now } = inOffice(p.governments);
  const today = lastLevel(now);
  const signed = (v: number) => formatSignedNumber(v, locale, 1);
  // What the vote polls say of the party in office today, on the same count of votes as the elections.
  const vote = nowcast.available && now.party
    ? (nowcast.votes[now.party] ?? 0) - 100 * (nowcast.file.previous.shares[now.party] ?? 0)
    : null;
  const votes: RatingRow[] = [
    ...p.votes.map(v => ({ ...v, key: v.date, name: shortName(v.person), note: v.date.slice(0, 4), last: signed(v.change) })),
    { ...today, key: 'today', party: now.party ?? '', name: shortName(now.person), note: monthName(today.month, locale), last: vote === null ? NONE : signed(vote), strong: true },
  ].sort((a, b) => b.good - a.good);
  const leaders: RatingRow[] = p.leaders.map(l => ({ ...l, key: l.person, name: l.person, note: leaderParty(l.party), last: l.before === null ? NONE : whole(l.before) }));
  // The leaders share one month: the last in which they were asked about.
  const asked = p.leaders[0].month;
  const yearAgo = `${Number(asked.slice(0, 4)) - 1}${asked.slice(4)}`;
  const range = (r: RatingRow) => (pt ? `${whole(r.good)} em 100, entre ${whole(r.lo)} e ${whole(r.hi)}` : `${whole(r.good)} in 100, between ${whole(r.lo)} and ${whole(r.hi)}`);
  const source = pt
    ? `Sondagens depositadas na ERC, com entrevistas feitas até ${formatElectionLongDate(p.to, locale)}. Cálculos do estimador.pt.`
    : `Polls filed with the regulator (ERC), with fieldwork up to ${formatElectionLongDate(p.to, locale)}. Calculations by estimador.pt.`;
  // Both charts read the same way: the base is the people who judge, and each pale square is a poll.
  const caption = (of: string) => (pt
    ? `Em cada 100 pessoas que fazem uma avaliação positiva ou negativa ${of}, quantas o avaliam positivamente, mês a mês, com margem de 90%.`
    : `Of every 100 people who rate the ${of} positively or negatively, how many do so positively each month, with a 90% margin.`);
  const months = pt ? ['Mês', 'Quem', 'Avaliam bem', 'Margem de 90%'] : ['Month', 'Who', 'Rate positively', '90% margin'];
  const count = (n: number) => formatElectionNumber(n, locale);
  const [governments, presidents] = [p.governments, p.presidents];

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <PageHero {...hero} title={governmentTitle(p, locale)} lede={governmentLede(p, locale)} />
        <div className="mx-auto max-w-7xl space-y-12 px-4 pb-14 pt-2">
          <section aria-label={pt ? 'Os governos desde 2009' : 'Governments since 2009'}>
            <RatingLines office={governments} elections={p.votes.map(v => v.date)} colour={h => partyColors[h.party as keyof typeof partyColors] ?? BRAND.ink} />
            <p className="mt-2 text-xs leading-[19px] text-graphite">
              {caption(pt ? 'do governo' : 'government')}{' '}
              {pt ? 'Cada quadrado claro é uma sondagem e cada linha vertical marca uma eleição.' : 'Each pale square is a poll and each vertical line marks an election.'} {source}
            </p>
            <ChartTable caption={pt ? 'Avaliação mensal dos governos' : 'Monthly government ratings'} columns={months} rows={monthRows(governments, locale)} align={['left', 'left', 'right', 'right']} />
          </section>

          <div className="grid gap-12 lg:grid-cols-2 lg:gap-10">
            <section aria-labelledby="votos">
              <ChannelHead id="votos" title={votesTitle(p, locale)} />
              <p className="mt-1 text-sm text-graphite">{votesLede(p, locale)}</p>
              <RatingRows
                rows={votes}
                max={80}
                heads={pt ? ['Governo', 'Em 100', 'Votos (pp)'] : ['Government', 'In 100', 'Votes (pp)']}
                readout={r => (r.last === NONE ? `${range(r)}.` : pt ? `${range(r)}. Votos: ${r.last} pontos${r.strong ? ', nas sondagens' : ''}.` : `${range(r)}. Votes: ${r.last} points${r.strong ? ', in the polls' : ''}.`)}
              />
              <p className="mt-2 text-xs leading-[19px] text-graphite">
                {pt
                  ? 'A variação de votos face à eleição anterior é calculada entre os oito partidos da nossa estimativa. O governo atual aparece a negrito e a sua variação vem da estimativa mais recente. O PSD e o CDS contam juntos como AD.'
                  : 'Vote changes from the previous election are calculated among the eight parties in our estimate. The current government is in bold, and its change comes from the latest estimate. PSD and CDS are counted together as AD.'}
              </p>
            </section>
            <section aria-labelledby="lideres">
              <ChannelHead id="lideres" title={leadersTitle(p, locale)} />
              {leadersLede(p, locale) && <p className="mt-1 text-sm text-graphite">{leadersLede(p, locale)}</p>}
              <RatingRows
                rows={leaders}
                max={60}
                heads={[pt ? 'Líder' : 'Leader', monthName(asked, locale), monthName(yearAgo, locale)]}
                readout={r => (r.last === NONE ? `${range(r)}.` : pt ? `${range(r)}. Há um ano: ${r.last}.` : `${range(r)}. A year ago: ${r.last}.`)}
              />
              {leadersMissing(p, locale) && <p className="mt-2 text-xs leading-[19px] text-graphite">{leadersMissing(p, locale)}</p>}
            </section>
          </div>

          <section aria-labelledby="presidentes">
            <ChannelHead id="presidentes" title={presidentsTitle(p, locale)} />
            <div className="mt-4"><RatingLines office={presidents} colour={() => BRAND.muted} /></div>
            <p className="mt-2 text-xs leading-[19px] text-graphite">
              {caption(pt ? 'do Presidente' : 'President')} {pt ? 'Cada quadrado claro é uma sondagem.' : 'Each pale square is a poll.'} {source}
            </p>
            <ChartTable caption={pt ? 'Avaliação mensal dos Presidentes' : 'Monthly presidential ratings'} columns={months} rows={monthRows(presidents, locale)} align={['left', 'left', 'right', 'right']} />
          </section>

          <section id="metodo" aria-label={pt ? 'Método' : 'Method'} className="border-t border-ink pt-2">
            <Disclosure summary={pt ? 'Como combinamos as sondagens' : 'How we combine the polls'}>
              <div className="mt-2 max-w-3xl space-y-3 text-base text-ink">
                {(pt ? [
                  'Cada empresa faz a pergunta à sua maneira. Umas usam escalas de palavras, de muito bom a muito mau, e outras notas de 0 a 10. Contamos apenas quem avalia bem ou mal. Quem dá uma resposta intermédia ou não responde não entra nas contas, porque nem todas as empresas dão essa opção.',
                  'Os resultados também variam consoante a empresa. Umas registam avaliações mais altas do que outras, e algumas apresentam sempre valores mais próximos do meio. O modelo estima essas diferenças nos meses em que várias empresas fazem a mesma pergunta e desconta-as.',
                  'A margem é de 90%. Nos meses sem sondagens, a linha acompanha os meses vizinhos, com uma margem mais larga.',
                ] : [
                  'Each pollster asks the question differently. Some use word scales, from very good to very bad, and others use scores from 0 to 10. We count only positive and negative ratings. People who give a neutral answer or do not answer are left out, because not every pollster offers that option.',
                  'Results also vary by pollster. Some tend to show higher ratings than others, and some consistently sit closer to the middle. The model estimates these differences from months when several pollsters ask the same question, and adjusts for them.',
                  'The margin is 90%. In months without polls, the line follows the surrounding months, with a wider margin.',
                ]).map(text => <p key={text.slice(0, 24)}>{text}</p>)}
              </div>
              <ChartTable
                caption={pt ? 'Sondagens de cada empresa' : 'Polls by pollster'}
                columns={pt ? ['Empresa', 'Governo', 'Presidente'] : ['Pollster', 'Government', 'President']}
                rows={[...new Set([...governments.firms, ...presidents.firms].map(f => f.firm))].map(firm => {
                  const n = (o: Office) => o.firms.find(f => f.firm === firm)?.ratings;
                  return [firmName(firm), ...[governments, presidents].map(o => (n(o) === undefined ? NONE : count(n(o)!)))];
                })}
                align={['left', 'right', 'right']}
              />
            </Disclosure>
            <p className="mt-2 text-xs text-graphite">{source}</p>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
