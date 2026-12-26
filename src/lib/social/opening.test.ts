import { describe, expect, it } from 'vitest';
import { gateOnOpening, OPENING, openingPost, openingPosted, type OpeningText } from './opening';
import type { SocialPost } from './post';
import { fitTo, postHash } from './post';
import { checkRewrite } from './rewrite';

const sample: OpeningText = {
  id: 'opening-test',
  paragraphs: ['O estimador.pt publica dados e modelos sobre Portugal.', 'Daqui em diante, um post quando um modelo muda.'],
  link: 'https://estimador.pt/pt/',
  estimate: '2026-12-22',
};

describe('the opening post', () => {
  it('counts as posted only once its issue went out', () => {
    expect(openingPosted([], sample)).toBe(false);
    expect(openingPosted([{ id: 'opening-test', outcome: 'stopped' }], sample)).toBe(false);
    expect(openingPosted([{ id: 'opening-test', outcome: 'posted' }], sample)).toBe(true);
    expect(openingPosted([{ id: 'opening-test', outcome: 'posted' }], null)).toBe(false);
  });
  it('keeps every word: nothing is dropped to fit', () => {
    const post = openingPost(sample, Date.parse('2026-12-24T10:00:00Z'));
    expect(post.paragraphs.every(p => p.drop === null)).toBe(true);
    for (const net of ['x', 'bluesky'] as const) expect(fitTo(net, post)).toContain(sample.paragraphs[1]);
    expect(() => postHash(post)).not.toThrow();
  });
  it('the approved text, when there is one, fits both networks and keeps the voice rules', () => {
    if (!OPENING) return;
    const post = openingPost(OPENING, Date.now());
    expect(() => postHash(post)).not.toThrow();
    expect(checkRewrite(post, OPENING.paragraphs)).toEqual([]);
    expect(OPENING.paragraphs.join(' ')).not.toMatch(/popula|censo|freguesia|misteriosa/i);
  });
});

describe('the gate before the opening post', () => {
  const now = Date.parse('2026-12-24T10:00:00Z');
  const liga = { id: 'liga-2026-27-j16', kind: 'liga-round' } as SocialPost;
  const found = { posts: [liga], evaluated: new Set(['liga-round', 'nowcast']) };

  it('with no text, plans nothing and evaluates no kind', () => {
    const gated = gateOnOpening(found, [], null, now);
    expect(gated.posts).toEqual([]);
    expect([...gated.evaluated]).toEqual([]);
  });
  it('with a text not yet out, plans the opening post alone', () => {
    const gated = gateOnOpening(found, [], sample, now);
    expect(gated.posts.map(p => p.id)).toEqual(['opening-test']);
    expect([...gated.evaluated]).toEqual(['opening']);
  });
  it('says so when the opening post was closed without going out', () => {
    expect(gateOnOpening(found, [{ id: 'opening-test', outcome: 'stopped' }], sample, now).note).toMatch(/new id/);
  });
  it('once it went out, leaves the plan as it was', () => {
    const gated = gateOnOpening(found, [{ id: 'opening-test', outcome: 'posted' }], sample, now);
    expect(gated.posts).toEqual([liga]);
    expect(gated.evaluated).toBe(found.evaluated);
    expect(gated.note).toBeNull();
  });
  it('the sample passes the voice checks the real text must pass', () => {
    const post = openingPost(sample, now);
    expect(checkRewrite(post, sample.paragraphs)).toEqual([]);
  });
});
