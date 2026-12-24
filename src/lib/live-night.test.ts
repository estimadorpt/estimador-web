import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LIVE_NIGHT_URL } from './config/live-night';

describe('the live night’s address', () => {
  it('is named on the privacy page, because every reader’s browser asks it directly', () => {
    if (!LIVE_NIGHT_URL || new URL(LIVE_NIGHT_URL).hostname === 'localhost') return;
    for (const locale of ['pt', 'en']) {
      expect(readFileSync(`src/content/privacy/${locale}.mdx`, 'utf8')).toContain(new URL(LIVE_NIGHT_URL).hostname);
    }
  });
});
