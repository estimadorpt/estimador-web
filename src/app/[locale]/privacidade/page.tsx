import { createPageMetadata } from '@/lib/metadata';
import { Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import { PageHero } from '@/components/PageHero';
import { RevisedDate } from '@/components/brand/RevisedDate';
import { getTranslations } from 'next-intl/server';
import { setRequestLocale } from '@/i18n/request-locale';
import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { readFileSync, existsSync } from 'fs';
import path from 'path';
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import { getMDXComponents } from '@/mdx-components';

/** When this page was last checked against what the site does (move it with the text). */
const PRIVACY_REVISED = '2026-12-22';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });

  return createPageMetadata({
    locale,
    path: '/privacidade',
    title: t('meta.privacyTitle'),
    description: t('meta.privacyDescription'),
  });
}

function contentPath(locale: string): string {
  return path.join(process.cwd(), 'src/content/privacy', `${locale}.mdx`);
}

function getContent(locale: string): { content: string; actualLocale: string } {
  for (const candidate of [locale, 'pt', 'en']) {
    const file = contentPath(candidate);
    if (existsSync(file)) {
      return { content: readFileSync(file, 'utf8'), actualLocale: candidate };
    }
  }
  throw new Error('No privacy content found');
}

/**
 * Whether email delivery is switched on in this build, read from the same
 * variable the subscribe card reads, so the page cannot describe a form the
 * site does not show (or hide one it does).
 */
const NEWSLETTER_ACTIVE = Boolean(process.env.NEXT_PUBLIC_NEWSLETTER_ENDPOINT);

function NewsletterStatus({ locale }: { locale: string }) {
  const pt = locale !== 'en';
  return (
    <p>
      {NEWSLETTER_ACTIVE
        ? (pt ? 'Podes receber um e-mail quando sai um texto novo.' : 'You can get an email whenever a new piece comes out.')
        : (pt
            ? 'O envio por e-mail está desligado. Não há formulário de subscrição nem qualquer envio para o Buttondown, o serviço previsto. Esta página será atualizada antes de o ligar.'
            : 'Email delivery is switched off. There is no subscription form and nothing is sent to Buttondown, the service it would use. This page will be updated before switching it on.')}
    </p>
  );
}

/** How the list works: only in a build where the site shows the form. */
function NewsletterDetails({ children }: { children?: ReactNode }) {
  return NEWSLETTER_ACTIVE ? <>{children}</> : null;
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== 'en';
  const { content, actualLocale } = getContent(locale);
  const components = getMDXComponents({
    NewsletterStatus: () => <NewsletterStatus locale={actualLocale} />,
    NewsletterDetails,
  });

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main id="main-content" tabIndex={-1}>
        <PageHero
          measure="reading"
          compact
          title={pt ? 'Privacidade' : 'Privacy'}
          lede={pt
            ? 'Sem cookies, sem perfis de visitante e sem gravação de sessões.'
            : 'No cookies, no visitor profiles and no session recordings.'}
          meta={<RevisedDate date={PRIVACY_REVISED} locale={locale} />}
        />

        <div className="mx-auto w-full max-w-7xl px-4 py-10 md:py-12"><div className="max-w-3xl">
          {actualLocale !== locale && (
            <p className="mb-6 border-t border-rule pt-3 text-sm text-amber-800">
              <strong className="font-semibold">{locale === 'en' ? 'Note.' : 'Nota.'}</strong>{' '}
              {locale === 'en'
                ? 'This page is only available in Portuguese. Showing the Portuguese version.'
                : 'Esta página está disponível apenas em português.'}
            </p>
          )}

          <article className="article-body max-w-none [&>:first-child]:!mt-0" lang={actualLocale}>
            <MDXRemote source={content} components={components} options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }} />
          </article>
        </div></div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
