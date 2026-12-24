import { describe, expect, it } from 'vitest';
import { capitalised, listColor, listName, withArticle } from './copy';

describe('the simulator\'s names for lists', () => {
  it('names a joint list by its parties, in full', () => {
    expect(listName('AD+IL', 'pt')).toBe('AD e IL');
    expect(listName('L+CDU+BE+PAN', 'pt')).toBe('Livre, CDU, BE e PAN');
    expect(listName('PS+L', 'en')).toBe('PS and Livre');
    expect(listName('CH', 'pt')).toBe('Chega');
    // A small list the national circle seats has no name of its own here: its own initials.
    expect(listName('ADN', 'en')).toBe('ADN');
  });

  it('gives a joint list an article that fits a sentence', () => {
    expect(withArticle('PS')).toBe('o PS');
    expect(withArticle('IL')).toBe('a IL');
    expect(withArticle('AD+IL')).toBe('a lista de AD e IL');
    expect(capitalised(withArticle('AD+IL'))).toBe('A lista de AD e IL');
  });

  it('draws a joint list in its first party\'s colour', () => {
    expect(listColor('PS+L+CDU+BE+PAN')).toBe(listColor('PS'));
    expect(listColor('AD+IL')).toBe(listColor('AD'));
  });
});
