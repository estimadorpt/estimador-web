'use client';

import { useEffect } from 'react';
import { useLocale } from 'next-intl';
import { Action } from '@/components/brand/Action';
import { CONTAINER_CLASS } from '@/components/brand/Container';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { Header } from '@/components/Header';

/**
 * What a page becomes when one of its parts breaks in the browser. Without it React takes the whole page
 * away and Next leaves a line of English on white. Its copy is inline: messages may be what broke.
 */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const pt = useLocale() === 'pt';
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <div className={`${CONTAINER_CLASS} grid gap-8 py-16 md:grid-cols-[1.2fr_1fr] md:items-center md:gap-10 md:py-24`}>
          <div>
            <h1 className="max-w-xl text-2xl">{pt ? 'Esta página deixou de funcionar' : 'This page stopped working'}</h1>
            <p className="mt-4 max-w-md text-base text-graphite">{pt ? 'Tenta de novo. Se voltar a acontecer, a falha é nossa e as outras páginas continuam a funcionar.' : 'Try again. If it happens again, the problem is at our end and the other pages still work.'}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Action onClick={reset}>{pt ? 'Tentar de novo' : 'Try again'}</Action>
              <Action href={pt ? '/pt/' : '/en/'} external variant="secondary">{pt ? 'Página inicial' : 'Homepage'}</Action>
            </div>
          </div>
          <EmptyStateMark size="lg" className="order-first md:order-none md:justify-self-center" />
        </div>
      </main>
    </div>
  );
}
