import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadLegislativeNowcast } from '@/lib/utils/data-loader';
import { formatElectionLongDate, formatElectionShortDate } from '@/lib/election-display';
import { Art, art, partyName } from '@/lib/nowcast-copy';
import { outsideLine } from '@/lib/nowcast-context';
import { circleLines, districtRows, districtsTitle, openTitle, safeLine } from '@/lib/nowcast-districts';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { openSeats, seatCount } from '@/lib/nowcast-seats';
import { circleName } from '@/lib/simulator/circle-names';
import { DistrictSeats } from '@/components/nowcast/DistrictSeats';
import { DistrictTable } from '@/components/nowcast/DistrictTable';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { NowcastSource } from '@/components/nowcast/parts';
import { ChartTable } from '@/components/viz/ChartTable';

const PATH = '/eleicoes/proximas-legislativas/circulos';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Próximas legislativas por círculo' : 'Next parliamentary election by district',
    description: pt
      ? 'O que muda nos 20 círculos do país face a 2025, que lugares estão em aberto e quem os disputa.'
      : 'How the 20 districts in Portugal compare with 2025, which seats are open and who could win them.',
  });
}

export default async function NowcastDistrictsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const loc = pt ? 'pt' : 'en';
  const nowcast = await loadLegislativeNowcast();
  if (!nowcast.available) notFound();
  const { file, districtForecast, contestedSeats, circles } = nowcast;
  const { run, previous } = file;
  const longDate = (iso: string) => formatElectionLongDate(iso, locale);
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);
  const prevYear = previous.date.slice(0, 4);
  const firstPoll = [...file.polls].sort((a, b) => a.fieldwork_end.localeCompare(b.fieldwork_end))[0];
  const rows = districtRows(districtForecast, contestedSeats);
  const inPlay = rows.filter(r => r.inPlay).length;
  // The map's table twin: every party's seats in every circle, and how many are open.
  const parties = nowcast.parliament.filter(s => s.seats > 0).sort((a, b) => b.seats - a.seats).map(s => s.party);
  const twin = {
    columns: [pt ? 'Círculo' : 'District', ...parties.map(partyName), pt ? 'Em aberto' : 'Open'],
    rows: (circles ?? []).map(c => [circleName(c.name, loc), ...parties.map(p => seatCount(c)[p] ?? 0), openSeats(c).length]),
  };

  // The standfirst: in how many districts each party has the most votes, then where a seat is open.
  const ahead = new Map<string, number>();
  for (const r of rows) if (r.lead[0]) ahead.set(r.lead[0].party, (ahead.get(r.lead[0].party) ?? 0) + 1);
  const ranked = [...ahead.entries()].sort((a, b) => b[1] - a[1]);
  const list = (items: string[], and: string) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`);
  const aheadLine = pt
    ? `${list(ranked.map(([p, n], i) => (i === 0 ? `${Art(p)} lidera nos votos em ${n} ${n === 1 ? 'círculo' : 'círculos'}` : `${art(p)} em ${n}`)), 'e')}.`
    : `${list(ranked.map(([p, n], i) => (i === 0 ? `${partyName(p)} leads in votes in ${n} ${n === 1 ? 'district' : 'districts'}` : `${partyName(p)} in ${n}`)), 'and')}.`;
  const openLine = inPlay === 0
    ? (pt ? 'Nenhum círculo tem deputados em aberto.' : 'No district has an open seat.')
    : inPlay === 1
      ? (pt ? `Em 1 dos ${rows.length} círculos há pelo menos um deputado em aberto.` : `One of the ${rows.length} districts has at least one open seat.`)
      : (pt ? `Em ${inPlay} dos ${rows.length} círculos há pelo menos um deputado em aberto.` : `${inPlay} of the ${rows.length} districts have at least one open seat.`);

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="circulos" locale={locale} />
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
          eyebrow={pt ? 'Próximas legislativas' : 'Next parliamentary election'}
          title={circles ? openTitle(circles, loc) : districtsTitle(rows, loc)}
          lede={circles ? `${safeLine(circles, loc)} ${districtsTitle(circleLines(circles).map(l => ({ change: l.change, inPlay: l.open > 0 })), loc)}.` : `${aheadLine} ${openLine}`}
          meta={<span>{pt ? `Estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}. Sem eleições marcadas.` : `Model estimate of ${shortDate(run.as_of)}, with polls to ${shortDate(run.last_poll)}. No election called.`}</span>}
        />
        <div className="mx-auto max-w-7xl px-4 py-6">
          <section aria-label={pt ? 'Círculo a círculo' : 'District by district'} className={circles ? undefined : 'max-w-5xl'}>
            {circles ? (
              <>
                <DistrictSeats circles={circles} totals={nowcast.parliament} outside={(nowcast.context?.outside ?? []).map(({ party, circle }) => ({ party, circle }))} locale={loc} sinceYear={prevYear} />
                <p className="mt-6 max-w-[78ch] text-sm leading-5 text-graphite">
                  {pt
                    ? 'A soma dos lugares no mapa dá a estimativa nacional. Por isso, num lugar renhido pode aparecer o segundo partido mais provável. A posição do quadrado no círculo não indica de onde vêm os votos.'
                    : 'The seats on the map add up to the national estimate, so a very close seat can show the second most likely party. Where a square sits in a district does not show where votes come from.'}
                </p>
                <ChartTable caption={pt ? 'Deputados de cada partido em cada círculo' : 'Each party’s seats in each district'} columns={twin.columns} rows={twin.rows} />
              </>
            ) : (
              <>
                <DistrictTable rows={rows} locale={locale} sinceYear={prevYear} />
                <p className="mt-3 max-w-[78ch] text-sm leading-5 text-graphite">
                  {pt
                    ? `O resultado mais provável é o mais frequente em cada círculo face a ${prevYear}. Nos maiores há outros quase tão frequentes, pelo que os círculos não somam o total nacional. Em aberto indica a probabilidade de cada partido eleger pelo menos mais um deputado, ou menos um, do que o seu valor mais provável.`
                    : `Most likely is each district’s most frequent outcome against ${prevYear}. In larger districts other outcomes are almost as frequent, so the rows do not add up to the national estimate. Open shows each party’s chance of winning at least one seat more or fewer than its own most likely count.`}
                </p>
              </>
            )}
            {nowcast.context?.outside?.map(party => (
              <p key={party.party} className="mt-3 max-w-[78ch] text-sm leading-5 text-graphite">{outsideLine(party, loc)}</p>
            ))}
            <NowcastSource polls={file.polls.length} from={longDate(firstPoll?.fieldwork_end ?? previous.date)} to={longDate(run.last_poll)} locale={locale} note={circles ? undefined : pt ? 'Sem os 4 deputados da emigração.' : 'Excludes the 4 emigration seats.'} />
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
