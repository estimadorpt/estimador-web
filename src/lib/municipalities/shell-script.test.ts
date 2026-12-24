import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARISH_HEAD_ATTR } from '@/components/population/parish/head';
import { headingSlug } from '@/lib/election-methodology';
import { MUNICIPALITIES_DATA, MUNICIPALITIES_ESTIMATE, municipalitiesMethodHref, municipalityHref, slugFromPath } from './routes';
import { MUNICIPALITY_PREFETCH_KEY, municipalityShellScript } from './shell-script';

/** Runs the shell's script against a fake address, document and fetch. */
function run(pathname: string, locale = pathname.startsWith('/en/') ? 'en' : 'pt') {
  const links: Array<Record<string, string>> = [];
  const requested: string[] = [];
  const window: Record<string, unknown> = {};
  const document = {
    head: { appendChild: (e: { attrs: Record<string, string> }) => links.push(e.attrs) },
    createElement: () => {
      const attrs: Record<string, string> = {};
      return { attrs, setAttribute: (name: string, value: string) => { attrs[name] = value; } };
    },
  };
  const fetch = (url: string) => { requested.push(url); return Promise.resolve(url); };
  new Function('window', 'location', 'document', 'fetch', `'use strict';${municipalityShellScript(locale)}`)(window, { pathname }, document, fetch);
  return { requested, links, prefetch: window[MUNICIPALITY_PREFETCH_KEY] as Record<string, unknown> | undefined };
}

describe('the municipality shell script', () => {
  it('starts the place’s file and the estimate from the address, in lower case', () => {
    const { requested, prefetch } = run('/pt/eleicoes/concelho/Viana-do-Castelo/');
    expect(requested).toEqual([`${MUNICIPALITIES_DATA}/viana-do-castelo.json`, MUNICIPALITIES_ESTIMATE]);
    expect(Object.keys(prefetch ?? {})).toEqual(requested);
  });

  it('writes the canonical and the alternates, owned by head.ts', () => {
    const owned = { [PARISH_HEAD_ATTR]: '' };
    expect(run('/en/eleicoes/concelho/corvo').links).toEqual([
      { rel: 'canonical', href: 'https://estimador.pt/en/eleicoes/concelho/corvo/', ...owned },
      { rel: 'alternate', hreflang: 'pt', href: 'https://estimador.pt/pt/eleicoes/concelho/corvo/', ...owned },
      { rel: 'alternate', hreflang: 'en', href: 'https://estimador.pt/en/eleicoes/concelho/corvo/', ...owned },
      { rel: 'alternate', hreflang: 'x-default', href: 'https://estimador.pt/pt/eleicoes/concelho/corvo/', ...owned },
    ]);
  });

  it('does nothing on other pages, in the other locale or without a valid address', () => {
    for (const pathname of ['/pt/', '/pt/eleicoes/concelho/', '/pt/eleicoes/concelho/_/', '/pt/eleicoes/concelho/%E0%A4%A/', '/pt/eleicoes/concelho/a/b/', '/eleicoes/concelho/corvo/']) {
      expect([...run(pathname).requested, ...run(pathname).links], pathname).toEqual([]);
      expect(run(pathname).prefetch, pathname).toBeUndefined();
    }
    expect(run('/en/eleicoes/concelho/corvo/', 'pt').requested).toEqual([]);
  });

  it('emits no backslash and no closing script tag into the HTML', () => {
    for (const locale of ['pt', 'en']) expect(municipalityShellScript(locale)).not.toMatch(/\\|<\/script/i);
  });
});

describe('a municipality’s address', () => {
  it('links to a row the method page has', () => {
    for (const locale of ['pt', 'en']) {
      const headings = fs.readFileSync(`src/content/nowcast-methodology/${locale}.mdx`, 'utf8').split('\n').filter(line => line.startsWith('## '));
      expect(headings.map(line => headingSlug(line.slice(3)))).toContain(municipalitiesMethodHref(locale).split('#')[1]);
    }
  });
  it('reads back what it writes, and nothing else', () => {
    expect(slugFromPath(municipalityHref('vila-nova-de-gaia', 'pt'))).toBe('vila-nova-de-gaia');
    expect(municipalityHref('corvo', 'en')).toBe('/en/eleicoes/concelho/corvo/');
    for (const pathname of ['/pt/eleicoes/concelho/_/', '/pt/eleicoes/concelho/', '/pt/eleicoes/concelho/../x/', '/pt/populacao/']) expect(slugFromPath(pathname), pathname).toBeNull();
  });
});
