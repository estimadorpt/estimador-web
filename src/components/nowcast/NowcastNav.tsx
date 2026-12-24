import type { NowcastPage } from '@/lib/nowcast-tabs';
import { loadVoteTransfers } from '@/lib/utils/data-loader';
import { NowcastNavView } from './NowcastNavView';

/** The nowcast's tab row: "Quem mudou" joins it once its file is published. */
export async function NowcastNav({ current, locale }: { current: NowcastPage; locale: string }) {
  return <NowcastNavView current={current} locale={locale} hasTransfers={(await loadVoteTransfers()) !== null} />;
}
