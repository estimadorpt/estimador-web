import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadVoteTransfers } from '@/lib/utils/data-loader';
import { formatElectionShortDate } from '@/lib/election-display';
import { transfersCopy, transfersLede, transfersTitle } from '@/lib/vote-transfers-copy';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { TextLink } from '@/components/brand/TextLink';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { NowcastNav } from '@/components/nowcast/NowcastNav';
import { WhoSwitched } from '@/components/nowcast/WhoSwitched';

const BASE = '/eleicoes/proximas-legislativas';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = transfersCopy(locale);
  return createPageMetadata({ locale, path: `${BASE}/quem-mudou`, title: t.metaTitle, description: t.metaDescription, index: (await loadVoteTransfers()) !== null });
}

export default async function WhoSwitchedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const file = await loadVoteTransfers();
  const copy = transfersCopy(locale);
  const pt = locale === 'pt';

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <NowcastNav current="quem-mudou" locale={locale} />
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
          eyebrow={pt ? 'Próximas legislativas' : 'Next parliamentary election'}
          title={file ? transfersTitle(file, pt ? 'pt' : 'en') : copy.emptyTitle}
          lede={file ? transfersLede(file, pt ? 'pt' : 'en') : undefined}
          meta={file ? <span>{copy.reading(formatElectionShortDate(file.run.as_of, locale), formatElectionShortDate(file.run.last_poll, locale))}</span> : undefined}
        />
        {file ? <WhoSwitched file={file} locale={locale} /> : (
          <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-6 px-4 py-10">
            <EmptyStateMark />
            <p className="max-w-2xl text-graphite">{copy.empty}</p>
            <TextLink href={BASE} locale={locale}>{copy.emptyNext}</TextLink>
          </div>
        )}
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
