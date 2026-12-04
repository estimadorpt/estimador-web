import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadLegislativeNowcast } from '@/lib/utils/data-loader';
import { formatElectionLongDate, formatElectionShortDate } from '@/lib/election-display';
import { Art, art, partyName } from '@/lib/nowcast-copy';
import { districtRows, districtsTitle } from '@/lib/nowcast-districts';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { DistrictTable } from '@/components/nowcast/DistrictTable';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { NowcastSource } from '@/components/nowcast/parts';

const PATH = '/eleicoes/proximas-legislativas/circulos';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Próximas legislativas: círculo a círculo' : 'Next parliamentary election: district by district',
    description: pt
      ? 'Quem vai à frente em cada um dos 20 círculos do território, o que muda desde as últimas eleições e onde há deputados em aberto.'
      : 'Who is ahead in each of the 20 home districts, what changes since the last election and where seats are open.',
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
  const { file, districtForecast, contestedSeats } = nowcast;
  const { run, previous } = file;
  const longDate = (iso: string) => formatElectionLongDate(iso, locale);
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);
  const prevYear = previous.date.slice(0, 4);
  const firstPoll = [...file.polls].sort((a, b) => a.fieldwork_end.localeCompare(b.fieldwork_end))[0];
  const rows = districtRows(districtForecast, contestedSeats);
  const inPlay = rows.filter(r => r.inPlay).length;

  // The standfirst: in how many districts each party has the most votes, then where a seat is open.
  const ahead = new Map<string, number>();
  for (const r of rows) if (r.lead[0]) ahead.set(r.lead[0].party, (ahead.get(r.lead[0].party) ?? 0) + 1);
  const ranked = [...ahead.entries()].sort((a, b) => b[1] - a[1]);
  const list = (items: string[], and: string) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`);
  const aheadLine = pt
    ? `${list(ranked.map(([p, n], i) => (i === 0 ? `${Art(p)} vai à frente nos votos em ${n} ${n === 1 ? 'círculo' : 'círculos'}` : `${art(p)} em ${n}`)), 'e')}.`
    : `${list(ranked.map(([p, n], i) => (i === 0 ? `${partyName(p)} is ahead in votes in ${n} ${n === 1 ? 'district' : 'districts'}` : `${partyName(p)} in ${n}`)), 'and')}.`;
  const openLine = pt
    ? `Em ${inPlay} dos ${rows.length} há pelo menos um deputado em aberto.`
    : `In ${inPlay} of the ${rows.length} at least one seat is open.`;

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="circulos" locale={locale} />
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
          eyebrow={pt ? 'Próximas legislativas' : 'Next parliamentary election'}
          title={districtsTitle(rows, loc)}
          lede={`${aheadLine} ${openLine}`}
          meta={<span>{pt ? `Estimativa de ${shortDate(run.as_of)}, com sondagens até ${shortDate(run.last_poll)}` : `Estimate of ${shortDate(run.as_of)}, with polls up to ${shortDate(run.last_poll)}`}</span>}
        />
        <div className="mx-auto max-w-7xl px-4 py-6">
          <section aria-label={pt ? 'Círculo a círculo' : 'District by district'} className="max-w-5xl">
            <DistrictTable rows={rows} locale={locale} sinceYear={prevYear} />
            <p className="mt-3 max-w-[78ch] text-[13.5px] leading-5 text-graphite">
              {pt
                ? `O mais provável é o resultado mais frequente em cada círculo, comparado com ${prevYear}; nos maiores há outros quase tão frequentes, por isso a soma dos círculos não dá a estimativa nacional. Em aberto: as hipóteses de cada partido eleger pelo menos mais um deputado, ou menos um, do que o seu número mais provável.`
                : `Most likely is the most frequent result in each district, against ${prevYear}; in the largest ones others are almost as frequent, so the districts do not add up to the national estimate. Open: each party's chance of winning at least one seat more, or one fewer, than its own most likely number.`}
            </p>
            <NowcastSource polls={file.polls.length} from={longDate(firstPoll?.fieldwork_end ?? previous.date)} to={longDate(run.last_poll)} locale={locale} note={pt ? 'Sem os 4 deputados da emigração.' : 'Without the 4 emigration seats.'} />
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
