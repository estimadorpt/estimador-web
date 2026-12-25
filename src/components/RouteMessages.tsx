import type { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { CLIENT_MESSAGE_KEYS, pickMessages, ROUTE_MESSAGE_KEYS, type MessageRoute } from '@/lib/i18n/client-messages';

/**
 * A page whose client components read more messages than the header's wraps itself in this, with its
 * route's list (ROUTE_MESSAGE_KEYS). The site-wide keys are repeated because a provider replaces the
 * messages of the one above it.
 */
export async function RouteMessages({ route, locale, children }: { route: MessageRoute; locale: string; children: ReactNode }) {
  const messages = pickMessages(await getMessages({ locale }), [...CLIENT_MESSAGE_KEYS, ...ROUTE_MESSAGE_KEYS[route]]);
  return <NextIntlClientProvider locale={locale} messages={messages}>{children}</NextIntlClientProvider>;
}
