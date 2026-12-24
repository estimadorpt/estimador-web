import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import { MunicipalityPage } from '@/components/municipality/MunicipalityPage';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { setRequestLocale } from '@/i18n/request-locale';
import { feedAlternates, getOgImageAlt, getOgImageSize, getOgImageUrl, siteTitle, SITE_URL } from '@/lib/metadata';
import { MUNICIPALITIES_HUB } from '@/lib/municipalities/routes';
import { municipalityShellScript } from '@/lib/municipalities/shell-script';
import { loadMunicipalityIndex } from '@/lib/utils/municipality-loader';

/**
 * A municipality's page: one exported shell for all 308. Azure rewrites
 * /{locale}/eleicoes/concelho/{slug}/ to this file (staticwebapp.config.json) and the client reads
 * the slug from the address, as the parish shell does (populacao/freguesia/[code]): 616 pages of
 * their own would take the export past its budget, and would be rebuilt with every poll.
 */
export function generateStaticParams() {
  return [{ slug: '_' }];
}

/**
 * Static metadata that names no place. Not createPageMetadata: a canonical in this shell would apply
 * to all 308 at once. The early script and MunicipalityPage (watchHead) write each page's own.
 */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  const title = siteTitle(pt ? 'Próximas legislativas por concelho' : 'Next parliamentary election by municipality');
  const description = pt
    ? 'Quem ficaria em primeiro em cada um dos 308 concelhos se as legislativas fossem hoje, e como cada um vota desde 2009.'
    : 'Who would come first in each of the 308 municipalities if the election were held today, and how each has voted since 2009.';
  const image = getOgImageUrl(locale, MUNICIPALITIES_HUB);
  const imageAlt = getOgImageAlt(locale, MUNICIPALITIES_HUB, title);
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { types: feedAlternates(locale) },
    openGraph: { title, description, siteName: 'estimador.pt', locale: pt ? 'pt_PT' : 'en_GB', type: 'website', images: [{ url: image, ...getOgImageSize(), alt: imageAlt }] },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: image, alt: imageAlt }] },
  };
}

export default async function MunicipalityRoute({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const language = locale === 'en' ? 'en' : 'pt';
  const { elections, lists, country, first } = await loadMunicipalityIndex();
  return (
    <div className="min-h-screen bg-paper">
      {/* Starts the place's files and writes its canonical before the page's JavaScript has loaded: an async module, so it does not wait for the CSS. */}
      <script type="module" async dangerouslySetInnerHTML={{ __html: municipalityShellScript(language) }} />
      <Header />
      <MunicipalityPage locale={language} facts={{ elections, lists, country, first }} nav={<NowcastNav current="concelhos" locale={language} />} />
      <SiteFooter locale={locale} />
    </div>
  );
}
