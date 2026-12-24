import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LIVE_NIGHT_ELECTION, LIVE_NIGHT_URL } from './config/live-night';

describe('the live night’s address', () => {
  it('is named on the privacy page, because every reader’s browser asks it directly', () => {
    if (!LIVE_NIGHT_URL || new URL(LIVE_NIGHT_URL).hostname === 'localhost') return;
    for (const locale of ['pt', 'en']) {
      expect(readFileSync(`src/content/privacy/${locale}.mdx`, 'utf8')).toContain(new URL(LIVE_NIGHT_URL).hostname);
    }
  });

  it('comes with the day of the vote, so that a rehearsal left there is not shown', () => {
    if (!LIVE_NIGHT_URL || process.env.NEXT_PUBLIC_NIGHT_URL) return;
    expect(LIVE_NIGHT_ELECTION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
