import { describe, expect, it } from 'vitest';
import { OPENING, openingPost, openingPosted, type OpeningText } from './opening';
import { fitTo, postHash } from './post';
import { checkRewrite } from './rewrite';

const sample: OpeningText = {
  id: 'opening-test',
  paragraphs: ['O estimador.pt publica dados e modelos sobre Portugal.', 'Daqui em diante, um post quando um modelo muda.'],
  link: 'https://estimador.pt/pt/',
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
