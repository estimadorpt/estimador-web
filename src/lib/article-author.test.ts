import { describe, expect, it } from 'vitest';
import { articleAuthor, ORGANIZATION_ID } from './structured-data';
import { SITE_LOCALES } from '@/lib/metadata';
import { getMDXArticlesByLocale } from '@/lib/mdx-articles';

describe('article byline as schema.org', () => {
  it('marks the publication as the Organization, not a Person named after it', () => {
    expect(articleAuthor('estimador.pt')).toMatchObject({ '@type': 'Organization', '@id': ORGANIZATION_ID });
  });

  it('keeps a person a Person', () => {
    expect(articleAuthor('Ana Silva')).toEqual({ '@type': 'Person', name: 'Ana Silva' });
  });

  // Drafts included: every piece is signed before it is published, and the
  // check must not go quiet while nothing is published.
  it('gives every piece an Organization author', () => {
    const pieces = SITE_LOCALES.flatMap(locale => getMDXArticlesByLocale(locale, { includeDrafts: true }));
    expect(pieces.length).toBeGreaterThan(0);
    for (const locale of SITE_LOCALES) {
      for (const article of getMDXArticlesByLocale(locale, { includeDrafts: true })) {
        expect(articleAuthor(article.author)['@type'], `${locale}/${article.slug}`).toBe('Organization');
      }
    }
  });
});
