import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyticsPath, sanitizeAnalyticsEvent } from './analytics-privacy';
import { PUBLISHED_ARTICLE_SLUGS } from './published-articles.generated';

const CONTENT_DIR = path.join(process.cwd(), 'src/content/articles');

/**
 * The same enumeration the generator does, written independently of it.
 *
 * Drafts are skipped for the same reason the generator skips them — they are
 * never exported, so no reader reaches them — and because content.test.ts
 * writes a draft fixture into this directory while it runs. Vitest runs the two
 * files in parallel workers, so counting drafts here would fail this assertion
 * whenever the two overlapped.
 */
function slugsOnDisk(): string[] {
  const found = new Set<string>();
  for (const locale of ['pt', 'en']) {
    const dir = path.join(CONTENT_DIR, locale);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.mdx') || file.startsWith('fixture-')) continue;
      const source = fs.readFileSync(path.join(dir, file), 'utf8');
      const header = source.match(/^export const metadata = (\{[\s\S]*?\n\});?\s*/);
      if (header && JSON.parse(header[1]).draft === true) continue;
      found.add(file.slice(0, -4));
    }
  }
  return [...found].sort();
}

describe('analytics publication boundary', () => {
  it('removes reversible queries and selected geography from page categories', () => {
    expect(analyticsPath('/pt/populacao/dados/?q=household#income')).toBe('/pt/populacao/dados/');
    expect(analyticsPath('/pt/populacao/v/release/q/secret')).toBe('/pt/populacao/consulta/');
    expect(analyticsPath('/pt/unknown/private-name')).toBe('/pt/other/');
  });

  it('keeps the kind of election page and drops the municipality', () => {
    expect(analyticsPath('/pt/eleicoes/concelho/viana-do-castelo/#freguesias')).toBe('/pt/eleicoes/concelho/');
    expect(analyticsPath('/en/eleicoes/concelho/corvo')).toBe('/en/eleicoes/concelho/');
    expect(analyticsPath('/pt/eleicoes/proximas-legislativas/concelhos/?x=1')).toBe('/pt/eleicoes/proximas-legislativas/concelhos/');
    expect(analyticsPath('/pt/eleicoes/invented/viana')).toBe('/pt/other/');
  });

  it('keeps the kind of population page and drops the place', () => {
    // A parish is public geography, but the one a reader opens is often where
    // they live (or where "use my location" put them): the code never leaves.
    expect(analyticsPath('/pt/populacao/freguesia/010103/')).toBe('/pt/populacao/freguesia/');
    expect(analyticsPath('/en/populacao/freguesia/0302FA/#idade')).toBe('/en/populacao/freguesia/');
    expect(analyticsPath('/pt/populacao/freguesia/_/')).toBe('/pt/populacao/freguesia/');
    expect(analyticsPath('/pt/populacao/regiao/viana-do-castelo/')).toBe('/pt/populacao/regiao/');
    expect(analyticsPath('/populacao/v/1.0.1/q/q1_402e2d1cf720842a2b20')).toBe('/pt/populacao/consulta/');
    const shared = sanitizeAnalyticsEvent({ uuid: 'test', event: '$pageview',
      properties: { $current_url: 'https://estimador.pt/populacao/v/1.0.1/q/q1_402e2d1cf720842a2b20' },
    });
    expect(shared?.properties.$current_url).toBe('https://estimador.pt/pt/populacao/consulta/');
    expect(JSON.stringify(shared)).not.toContain('q1_402e2d1cf720842a2b20');
    expect(analyticsPath('/pt/populacao/v/1.0.1/q/q1_402e2d1cf720842a2b20')).toBe('/pt/populacao/consulta/');
    for (const surface of ['misteriosa', 'qualidade', 'dados', 'metodologia', 'consulta', 'miniatura']) {
      expect(analyticsPath(`/pt/populacao/${surface}/?dia=12`)).toBe(`/pt/populacao/${surface}/`);
    }
    expect(analyticsPath('/pt/populacao/')).toBe('/pt/populacao/');
    // Pages of the retired fictional atlas, and anything invented, fold into the hub.
    expect(analyticsPath('/pt/populacao/retrato/010200/')).toBe('/pt/populacao/');
    expect(analyticsPath('/pt/populacao/0302FA/')).toBe('/pt/populacao/');
  });
  it('filters SDK-enriched automatic properties and person updates too', () => {
    const cleaned = sanitizeAnalyticsEvent({ uuid: 'test', event: '$pageview',
      properties: { $current_url: 'https://estimador.pt/pt/populacao/freguesia/010200/?q=secret',
        $referrer: 'https://example.com/?email=person', $initial_current_url: '?q=secret',
        answers: { income: 3500 }, token: 'public-project-key', distinct_id: '$posthog_cookieless' },
      $set: { email: 'private' }, $set_once: { geography: '010200' },
    });
    const payload = JSON.stringify(cleaned);
    for (const value of ['010200', 'secret', 'income', 'email', '$referrer', '$set']) expect(payload).not.toContain(value);
    expect(cleaned?.properties.$current_url).toBe('https://estimador.pt/pt/populacao/freguesia/');
    expect(cleaned?.properties.$process_person_profile).toBe(false);
  });
  it('rejects replay, automatic interactions and undeclared events', () => {
    for (const event of ['$snapshot', '$autocapture', '$identify', 'population_query_completed']) {
      expect(sanitizeAnalyticsEvent({ uuid: 'test', event, properties: { private: true } })).toBeNull();
    }
    expect(sanitizeAnalyticsEvent(null)).toBeNull();
  });

  // Both halves are asserted separately because an empty archive is a real
  // state — the site can publish nothing and still be correct — and a single
  // assertion over the published list would pass vacuously in it.
  it('keeps the slug of a published article, in both languages', () => {
    for (const slug of PUBLISHED_ARTICLE_SLUGS) {
      expect(analyticsPath(`/pt/artigos/${slug}/`)).toBe(`/pt/artigos/${slug}/`);
      expect(analyticsPath(`/en/artigos/${slug}`)).toBe(`/en/artigos/${slug}/`);
    }
  });

  it('strips the query from an article path, published or not', () => {
    const unpublished = 'nao-existe-neste-arquivo';
    expect(PUBLISHED_ARTICLE_SLUGS).not.toContain(unpublished);
    expect(analyticsPath(`/pt/artigos/${unpublished}/?utm_source=news&email=quem@example.pt#fim`))
      .toBe('/pt/artigos/artigo/');
    expect(sanitizeAnalyticsEvent({ uuid: 'test', event: '$pageview',
      properties: { $current_url: `https://estimador.pt/pt/artigos/${unpublished}/?email=quem@example.pt` },
    })?.properties.$current_url).toBe('https://estimador.pt/pt/artigos/artigo/');

    for (const slug of PUBLISHED_ARTICLE_SLUGS.slice(0, 1)) {
      expect(analyticsPath(`/pt/artigos/${slug}/?email=quem@example.pt`)).toBe(`/pt/artigos/${slug}/`);
    }
  });

  it('collapses any path under /artigos that is not a published slug', () => {
    const published = PUBLISHED_ARTICLE_SLUGS[0];
    for (const crafted of [
      '/pt/artigos/nao-publicado/',
      `/pt/artigos/${published}-tracking-id-9f2c/`,
      `/pt/artigos/${published}/extra/`,
      '/pt/artigos/visitante@example.pt/',
      `/pt/artigos/${'a'.repeat(600)}/`,
    ]) {
      expect(analyticsPath(crafted)).toBe('/pt/artigos/artigo/');
    }
    expect(analyticsPath('/en/artigos/<script>x</script>')).toBe('/en/artigos/artigo/');
    // Traversal resolves before the segments are read, so it cannot smuggle a
    // segment into the article branch — nor carry the geography out of the other.
    expect(analyticsPath('/pt/artigos/../populacao/freguesia/010200/')).toBe('/pt/populacao/freguesia/');
    // The bucket name must not double as a real article, or the two rows merge.
    expect(PUBLISHED_ARTICLE_SLUGS).not.toContain('artigo');
    const cleaned = sanitizeAnalyticsEvent({ uuid: 'test', event: '$pageview',
      properties: { $current_url: 'https://estimador.pt/pt/artigos/crafted-payload-abc123/' },
    });
    expect(JSON.stringify(cleaned)).not.toContain('crafted-payload-abc123');
  });

  it('leaves every other category collapsed exactly as before', () => {
    expect(analyticsPath('/pt/artigos/')).toBe('/pt/artigos/');
    expect(analyticsPath('/pt/desporto/liga/jogador/joao-silva/')).toBe('/pt/desporto/liga/jogador/');
    expect(analyticsPath('/pt/desporto/liga/benfica/')).toBe('/pt/desporto/liga/equipa/');
    expect(analyticsPath('/pt/desporto/liga/jogo/benfica-porto/')).toBe('/pt/desporto/liga/jogo/');
    expect(analyticsPath('/pt/desporto/liga/')).toBe('/pt/desporto/liga/');
    expect(analyticsPath('/pt/')).toBe('/pt/');
    expect(analyticsPath('/fr/artigos/como-ler-sondagens/')).toBe('/other/');
    expect(analyticsPath('::not a url::')).toBe('/other/');
  });

  it('keeps the archive guide, the brand guide and the tag pages as their own routes', () => {
    expect(analyticsPath('/pt/eleicoes/arquivo/')).toBe('/pt/eleicoes/arquivo/');
    expect(analyticsPath('/en/eleicoes/arquivo')).toBe('/en/eleicoes/arquivo/');
    expect(analyticsPath('/en/marca/')).toBe('/en/marca/');
    expect(analyticsPath('/pt/artigos/tema/')).toBe('/pt/artigos/tema/');
    // The tag itself is dropped, and a tag page never counts as an article.
    expect(analyticsPath('/pt/artigos/tema/liga-portugal/')).toBe('/pt/artigos/tema/');
    expect(analyticsPath('/en/artigos/tema/visitante@example.pt/?utm_source=x')).toBe('/en/artigos/tema/');
  });

  it('ships a slug list that matches what is actually published', () => {
    // The browser cannot read src/content, so the list is generated. When this
    // fails, run: node scripts/generate-article-slugs.mjs
    expect([...PUBLISHED_ARTICLE_SLUGS]).toEqual(slugsOnDisk());
  });
});
