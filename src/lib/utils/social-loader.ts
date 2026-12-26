/**
 * What the posts' images and the link previews read: the published estimates and the drawings
 * the nowcast can make from them. Used by the scripts that draw images, never by a page.
 */
import { PARLIAMENTARY_2025_SEATS } from '@/lib/config/elections';
import { onModelBase } from '@/lib/legislative-nowcast';
import { hubRows, hubTitle } from '@/lib/municipalities/hub';
import type { AvailableNowcast } from '@/lib/nowcast-overview';
import { hundredImage, lastEstimate, mapImage, seatsImage, secondImage, trendImage, votesImage, type NowcastFigures, type PostImage } from '@/lib/social/images';
import { loadNowcastHistory } from '@/lib/utils/data-loader';
import { loadNowcastHundred } from '@/lib/utils/home-loader';
import { loadMunicipalitiesEstimate, loadMunicipality, loadMunicipalityIndex } from '@/lib/utils/municipality-loader';

/** An estimate as published (today's, or the one of `date`) beside the one it is compared with. */
export async function loadNowcastFigures(nowcast: AvailableNowcast, date?: string): Promise<NowcastFigures | null> {
  const history = await loadNowcastHistory();
  const today = date ? history?.find(e => e.date === date) : history?.[0];
  if (!history || !today) return null;
  const { previous } = nowcast.file;
  return { today, before: lastEstimate(history, today), year: previous.date.slice(0, 4), seats2025: PARLIAMENTARY_2025_SEATS, votes2025: previous.shares };
}

/** Every poll since the election on the estimate's own base, one row a party. */
export const pollDots = ({ file }: AvailableNowcast) => file.polls.flatMap(poll =>
  Object.entries(onModelBase(poll.shares, file.parties)).filter(([, share]) => share > 0).map(([party, share]) => ({ date: poll.fieldwork_end, party, share })));

/** Who won each municipality and who is ahead now; null while today's estimate has none. */
export async function loadHubRows(locale: 'pt' | 'en' = 'pt') {
  const [index, estimate] = await Promise.all([loadMunicipalityIndex(), loadMunicipalitiesEstimate()]);
  return hubRows(index, await Promise.all(index.places.map(p => loadMunicipality(p[2]))), estimate, locale);
}

/** A nowcast post's two images: the seats, always, and the one whose turn it is. */
export async function loadNowcastImages(nowcast: AvailableNowcast, figures: NowcastFigures, turn: number): Promise<PostImage[]> {
  const rows = await loadHubRows().catch(() => null);
  const hundred = await loadNowcastHundred(nowcast);
  const second = secondImage<PostImage>({
    votes: votesImage(figures),
    trend: trendImage(figures, nowcast.file.trend, pollDots(nowcast)),
    map: rows && mapImage(figures.today, rows, figures.year, hubTitle(rows, figures.year, 'pt')),
    hundred: hundred && hundredImage(figures.today, hundred),
  }, turn);
  return [seatsImage(figures, turn), second];
}
