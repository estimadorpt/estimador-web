import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { ChannelHead } from '@/components/instrument';
import { FirstsTable } from '@/components/municipality/FirstsTable';
import { ListSquare } from '@/components/municipality/marks';
import { MunicipalityMap } from '@/components/municipality/MunicipalityMap';
import { MunicipalitySearch } from '@/components/municipality/MunicipalitySearch';
import { MunicipalityTable } from '@/components/municipality/MunicipalityTable';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { Disclosure } from '@/components/viz/Disclosure';
import { setRequestLocale } from '@/i18n/request-locale';
import { formatElectionShortDate } from '@/lib/election-display';
import { createPageMetadata } from '@/lib/metadata';
import { bellwetherText, hubLede, hubRows, hubTitle, wonBefore } from '@/lib/municipalities/hub';
import { cameFirst } from '@/lib/municipalities/lists';
import { MUNICIPALITIES_ESTIMATE, MUNICIPALITIES_HUB, municipalitiesMethodHref, municipalityHref } from '@/lib/municipalities/routes';
import { loadMunicipalitiesEstimate, loadMunicipality, loadMunicipalityIndex } from '@/lib/utils/municipality-loader';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: MUNICIPALITIES_HUB,
    title: pt ? 'Próximas legislativas por concelho' : 'Next parliamentary election by municipality',
    description: pt
      ? 'Quem ficaria à frente em cada um dos 308 concelhos se as legislativas fossem hoje, e quem ganhou em 2025.'
      : 'Who would lead in each of the 308 municipalities if the election were held today, and who won in 2025.',
  });
}

export default async function NowcastMunicipalitiesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const lang = pt ? 'pt' : 'en';
  const [index, estimate] = await Promise.all([loadMunicipalityIndex(), loadMunicipalitiesEstimate()]);
  const rows = hubRows(index, await Promise.all(index.places.map(p => loadMunicipality(p[2]))), estimate, lang);
  const years = Object.keys(index.elections).sort();
  const year = years.at(-1)!;
  const always = bellwetherText(rows, years[0], lang);
  const date = (iso: string) => formatElectionShortDate(iso, locale);
  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="concelhos" locale={locale} />
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
          eyebrow={pt ? 'Próximas legislativas' : 'Next parliamentary election'}
          title={hubTitle(rows, year, lang)}
          lede={hubLede(rows, lang)}
          meta={estimate ? <span>{pt ? `Estimativa de ${date(estimate.run.as_of)}, com sondagens até ${date(estimate.run.last_poll)}. Sem eleições marcadas.` : `Model estimate from ${date(estimate.run.as_of)}, with polls up to ${date(estimate.run.last_poll)}. No election called.`}</span> : undefined}
        />
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-2">
          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr]">
            <div className="flex min-w-0 flex-col gap-8 lg:col-start-2 lg:row-start-1">
              <MunicipalitySearch locale={lang} label={pt ? 'Procurar o teu concelho ou freguesia' : 'Find your municipality or parish'} />
              {estimate && (
                <section aria-label={pt ? 'Concelhos por partido' : 'Municipalities by party'}>
                  <FirstsTable firsts={estimate.firsts} before={new Map(wonBefore(rows).map(r => [r.party, r.places]))} places={rows.length} year={year} locale={locale} />
                </section>
              )}
            </div>
            <section aria-label={pt ? 'Mapa dos concelhos' : 'Map of the municipalities'} className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
              <MunicipalityMap rows={rows} year={year} locale={locale} />
            </section>
            {always && (
              <section aria-labelledby="barometros" className="min-w-0 lg:col-start-2 lg:row-start-2">
                <ChannelHead id="barometros" title={always.title} />
                <p className="mt-2 text-base leading-6 text-ink">{always.text}</p>
                <Disclosure summary={pt ? 'Ver quais são' : 'See which ones'}>
                  <ul className="grid grid-cols-2 gap-x-6">
                    {rows.filter(r => r.bellwether).sort((a, b) => a.name.localeCompare(b.name, 'pt')).map(r => (
                      <li key={r.code} className="flex items-center gap-2 border-b border-grid text-sm">
                        <ListSquare party={r.now?.party ?? cameFirst(r.before.party)[0]} />
                        <a href={municipalityHref(r.slug, lang)} className="inline-flex min-h-11 items-center leading-[18px] text-ink underline decoration-scale underline-offset-4 hover:decoration-ink">{r.name}</a>
                      </li>
                    ))}
                  </ul>
                </Disclosure>
              </section>
            )}
          </div>
          <section aria-labelledby="todos" className="mt-12 max-w-5xl">
            <ChannelHead id="todos" title={pt ? `Os ${rows.length} concelhos por número de votos` : `All ${rows.length} municipalities by votes cast`} />
            <div className="mt-3"><MunicipalityTable rows={rows} year={year} locale={locale} /></div>
          </section>
          <p className="mt-8 max-w-[84ch] text-xs leading-[19px] text-graphite">
            {pt
              ? `Modelo estimador.pt e resultados oficiais (SGMAI). As percentagens incluem votos em branco e nulos e excluem os círculos da emigração. PSD e CDS aparecem somados como AD.`
              : `estimador.pt model and official results (SGMAI). Vote shares include blank and spoilt votes and exclude the emigration constituencies. PSD and CDS are combined as AD.`}
            <span className="mt-1 flex flex-wrap gap-x-5">
              <a href={municipalitiesMethodHref(locale)} className="tap-target text-ink underline underline-offset-2">{pt ? 'Como fazemos' : 'How we do it'}</a>
              {estimate && <a href={MUNICIPALITIES_ESTIMATE} className="tap-target text-ink underline underline-offset-2">{pt ? 'Descarregar JSON' : 'Download JSON'}</a>}
            </span>
          </p>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
