import { describe, expect, it } from 'vitest';
import { copyProblem, copyRequest, holes } from '../../scripts/lib/gemini-copy.mjs';

const SOURCE = "title: pt ? 'Em 2025 o partido teve 30 deputados' : `In ${year} it won ${n(seats)} seats of 230`,";
const change = (old: string, text: string) => copyProblem({ old, new: text }, SOURCE);

describe('a change of text sent back by Gemini', () => {
  it('goes in when it keeps the figures and the parts the code fills in, wherever they stand', () => {
    expect(change('Em 2025 o partido teve 30 deputados', 'O partido elegeu 30 deputados em 2025')).toBeNull();
    expect(change('In ${year} it won ${n(seats)} seats of 230', 'It took ${n(seats)} of 230 seats in ${year}')).toBeNull();
  });
  it('is refused when it does not', () => {
    expect(change('Em 2024 o partido', 'O partido')).toMatch(/not in the file/);
    expect(change('Em 2025 o partido teve 30 deputados', 'O partido elegeu 31 deputados em 2025')).toMatch(/figures/);
    expect(change('In ${year} it won ${n(seats)} seats of 230', 'It took ${seats} of 230 seats in ${year}')).toMatch(/parts/);
    expect(change('Em 2025 o partido teve 30 deputados', "Em 2025, 30 deputados d'esse partido")).toMatch(/inside a text/);
    expect(change('Em 2025 o partido teve 30 deputados', '30 deputados em 2025 — um recorde')).toMatch(/dash/);
    expect(change('Em 2025 o partido teve 30 deputados', '')).toMatch(/not a change/);
  });
  it('is refused when the file holds the same words twice, unless each is a text of its own', () => {
    const twice = "['Votos', 'Votos por partido', 'Ver', 'Ver']";
    expect(copyProblem({ old: 'Votos', new: 'Percentagem' }, twice)).toMatch(/more than once/);
    expect(copyProblem({ old: 'Ver', new: 'Abrir' }, twice)).toBeNull();
  });
  it('reads a part with braces of its own whole', () => {
    expect(holes('a ${x ? `${y}` : { z: 1 }} b ${w}')).toEqual(['${w}', '${x ? `${y}` : { z: 1 }}']);
  });
});

describe('the request', () => {
  it('sends back what was refused, with the reason', () => {
    const ask = (refused: object[]) => copyRequest({ about: 'a page', voice: 'short', files: ['### a.ts'], refused });
    expect(ask([])).not.toContain('refused');
    expect(ask([{ why: 'the figures are not the same', file: 'a.ts', old: '1', new: '2' }])).toContain('the figures are not the same');
  });
});
