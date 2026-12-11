import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { headingSlug } from '@/components/population/quality/anchors';
import { STEP_IDS, WHY_IDS } from './rules';

const root = process.cwd();

describe('the methodology’s step anchors', () => {
  for (const locale of ['pt', 'en']) {
    it(`${locale}: has one "### N." heading per step id, in order`, () => {
      const mdx = readFileSync(path.join(root, 'src/content/population-methodology', `${locale}.mdx`), 'utf8');
      const steps = [...mdx.matchAll(/^### ([1-9])\. /gm)].map(m => Number(m[1]));
      expect(steps).toEqual(STEP_IDS.map((_, i) => i + 1));
      // The headings are plain text: the h3 component reads the step number from a string child.
      expect(mdx.match(/^### [1-9]\. .*$/gm)?.filter(h => /[*_`[]/.test(h)) ?? []).toEqual([]);
    });
    it(`${locale}: has the "## " heading the ruler's "why" links to`, () => {
      const mdx = readFileSync(path.join(root, 'src/content/population-methodology', `${locale}.mdx`), 'utf8');
      const slugs = [...mdx.matchAll(/^## (.+)$/gm)].map(m => headingSlug(m[1]));
      expect(slugs).toContain(WHY_IDS[locale as 'pt' | 'en']);
    });
  }
});
