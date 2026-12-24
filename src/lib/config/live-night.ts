/**
 * Where an election night's live files are, or null when there is none: the address of the folder that
 * holds `live.json`, `live-map.json` and `live-parishes.json`, written during the night by
 * estimador-elections (`src/election_night/live.py`). The site is a static export, so they live outside it.
 *
 * With an address, /eleicoes/noite-eleitoral opens on the live night and asks for news every half minute;
 * without one it holds the past nights only. For a rehearsal, without editing this file:
 *   NEXT_PUBLIC_NIGHT_URL=http://localhost:8030 npm run dev
 */
export const LIVE_NIGHT_URL: string | null = process.env.NEXT_PUBLIC_NIGHT_URL || null;
