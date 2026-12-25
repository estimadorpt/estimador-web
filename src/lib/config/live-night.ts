/**
 * Where an election night's live files are, or null when there is none: the address of the folder that
 * holds `live.json`, `live-map.json` and `live-parishes.json`, written during the night by
 * estimador-elections (`src/election_night/live.py`). The site is a static export, so they live outside it.
 *
 * With an address, /eleicoes/noite-eleitoral opens on the live night and asks for news every half minute;
 * without one it holds the past nights only. The address is built into the page: setting it or taking it out
 * is a deploy, so set it in the days before and let the file's own opening time do the rest. The reader's
 * browser asks that host directly, so the privacy page names it in the same change (`live-night.test.ts`
 * checks). For a rehearsal, without editing this file:
 *   NEXT_PUBLIC_NIGHT_URL=http://localhost:8030 npm run dev
 */
const ADDRESS: string | null = null;
/** The day of the vote, set with the address: a file about another day, left there by a rehearsal, is not shown. */
const ELECTION: string | null = null;

export const LIVE_NIGHT_URL: string | null = process.env.NEXT_PUBLIC_NIGHT_URL?.replace(/\/+$/, '') || ADDRESS;

// A rehearsal's address, or any plain http one, never reaches the readers.
if (process.env.NODE_ENV === 'production' && LIVE_NIGHT_URL && !LIVE_NIGHT_URL.startsWith('https://')) {
  throw new Error(`the live night's address must be https: ${LIVE_NIGHT_URL}`);
}

/** The vote the live files must be about; null when any will do, as in a rehearsal, which may replay a past one. */
export const LIVE_NIGHT_ELECTION: string | null = process.env.NEXT_PUBLIC_NIGHT_URL ? null : ELECTION;
