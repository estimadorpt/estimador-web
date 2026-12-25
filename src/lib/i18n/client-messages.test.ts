import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import pt from '../../../messages/pt.json';
import en from '../../../messages/en.json';
import { CLIENT_MESSAGE_KEYS, pickMessages, ROUTE_MESSAGE_KEYS } from './client-messages';
import { clientMessageKeys, clientModules, messageKeysOf } from './client-messages-analysis';

const APP = path.join(process.cwd(), 'src/app/[locale]');

function routeEntries(): string[] {
  const found: string[] = [];
  const walk = (directory: string) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/^(page|layout|not-found)\.(tsx|ts|jsx|js)$/.test(entry.name)) found.push(full);
    }
  };
  walk(APP);
  return found.sort();
}

/** The route a page file answers, as ROUTE_MESSAGE_KEYS names it: "/" for the homepage. */
const routeOf = (entry: string) => path.relative(APP, path.dirname(entry)) || '/';
const ROUTE_KEYS: Record<string, readonly string[]> = ROUTE_MESSAGE_KEYS;
const covered = (key: string, listedKeys: readonly string[]) => listedKeys.some(listed => key === listed || key.startsWith(`${listed}.`));

describe('client modules', () => {
  // The release build fails on this ("Can't resolve 'fs'"); the checks alone would not see it.
  it('send nothing that reads the disk to the browser', () => {
    const readers = new Set(routeEntries().flatMap(clientModules).filter(file => /from\s*['"](?:node:)?fs(?:\/promises)?['"]/.test(fs.readFileSync(file, 'utf8'))));
    expect([...readers].map(file => path.relative(process.cwd(), file))).toEqual([]);
  });
});

describe('client message payload', () => {
  it('lists every key a client component under any route reads', () => {
    const missing: string[] = [];
    for (const entry of routeEntries()) {
      const listed = [...CLIENT_MESSAGE_KEYS, ...(entry.endsWith('/page.tsx') ? ROUTE_KEYS[routeOf(entry)] ?? [] : [])];
      for (const [key, users] of clientMessageKeys(entry)) {
        if (!covered(key, listed)) missing.push(`${key} (read by ${users.join(', ')}; route ${path.relative(APP, entry)})`);
      }
    }
    // Add the key to its route in ROUTE_MESSAGE_KEYS (src/lib/i18n/client-messages.ts).
    expect(missing).toEqual([]);
  });

  it('sends a route its own keys only through the page that names it, and no key it does not read', () => {
    for (const [route, listed] of Object.entries(ROUTE_KEYS)) {
      const page = path.join(APP, route === '/' ? '' : route, 'page.tsx');
      expect(fs.readFileSync(page, 'utf8'), route).toContain(`<RouteMessages route="${route}" locale={locale}>`);
      const read = [...clientMessageKeys(page).keys()];
      expect(listed.filter(key => !read.includes(key)), route).toEqual([]);
    }
  });

  it('names only keys that exist, in both locales', () => {
    const all = [...CLIENT_MESSAGE_KEYS, ...Object.values(ROUTE_KEYS).flat()];
    for (const catalogue of [pt, en]) {
      const picked = pickMessages(catalogue, all);
      for (const key of all) {
        const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], picked);
        expect(value, key).toBeDefined();
      }
    }
  });

  it('keeps every page to the header\'s labels, and the dormant economy figures out of all', () => {
    expect(JSON.stringify(pickMessages(pt, CLIENT_MESSAGE_KEYS)).length).toBeLessThan(1200);
    const picked = JSON.stringify(pickMessages(pt, [...CLIENT_MESSAGE_KEYS, ...Object.values(ROUTE_KEYS).flat()]));
    expect(picked.length).toBeLessThan(JSON.stringify(pt).length / 5);
    // EC-M1: the July prototype's model figures sit in economics.* strings.
    for (const figure of ['Brier', 'pinball', '0,69', 'recessões']) expect(picked).not.toContain(figure);
    expect(Object.keys(JSON.parse(picked))).not.toContain('football');
  });

  it('picks nested paths without the rest of their namespace', () => {
    const messages = { a: { b: 'x', c: 'y', d: { e: 'z' } }, f: 'w' };
    expect(pickMessages(messages, ['a.b', 'a.d.e', 'missing.key'])).toEqual({ a: { b: 'x', d: { e: 'z' } } });
    expect(pickMessages(messages, ['a'])).toEqual({ a: messages.a });
  });

  it('reads literal, namespaced and computed keys', () => {
    const header = path.join(process.cwd(), 'src/components/Header.tsx');
    expect(messageKeysOf(header)).toEqual(expect.arrayContaining(['nav.home', 'nav.economicsPreparing', 'elections.navPresidential']));
  });
});
