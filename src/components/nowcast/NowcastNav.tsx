import { loadVoteTransfers } from '@/lib/utils/data-loader';
import { NowcastNavView, type NowcastPage } from './NowcastNavView';

/** The nowcast's tab row: "Quem mudou" joins it once its file is published. */
export async function NowcastNav({ current, locale }: { current: NowcastPage; locale: string }) {
  const transfers = await loadVoteTransfers();
  return <NowcastNavView current={current} locale={locale} hidden={transfers ? [] : ['quem-mudou']} />;
}
