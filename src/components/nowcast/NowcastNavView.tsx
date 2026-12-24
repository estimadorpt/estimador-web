'use client';

import { Link } from '@/i18n/routing';
import { nowcastTabs, type NowcastPage } from '@/lib/nowcast-tabs';

/**
 * The nowcast's tab row, under the site header and above the hero: Liga Portugal's look
 * (LigaSectionNav), the current page in semibold ink over a 2px ink rule, 44px targets,
 * wrapping on a phone instead of scrolling sideways. `NowcastNav` (server) knows
 * whether "Quem mudou" has its data.
 */
export function NowcastNavView({ current, locale, hasTransfers }: { current: NowcastPage; locale: string; hasTransfers: boolean }) {
  const pt = locale !== 'en';
  return (
    <nav aria-label={pt ? 'Próximas legislativas' : 'Next parliamentary election'} className="border-b border-rule bg-paper">
      <div className="mx-auto w-full max-w-7xl">
        <ul className="flex flex-wrap gap-x-6 px-4">
          {nowcastTabs(hasTransfers).map(item => (
            <li key={item.key} className="shrink-0">
              <Link
                href={item.href}
                locale={locale}
                aria-current={item.key === current ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 text-base text-ink transition-colors duration-150 ${item.key === current ? 'border-ink font-semibold' : 'border-transparent hover:border-rule'}`}
              >
                {pt ? item.pt : item.en}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
