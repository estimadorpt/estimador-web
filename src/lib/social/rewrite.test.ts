import { describe, expect, it } from 'vitest';
import type { SocialPost } from './post';
import { checkRewrite, jsonIn, rewriteBudget, rewriteRequest, withWords } from './rewrite';
import { markerLine, readMarker } from './plan';

const post: SocialPost = {
  id: 'liga-2026-27-j16-benfica-sporting',
  kind: 'liga-duel',
  paragraphs: [
    { text: 'O Benfica tem 39% de hipóteses de título se ganhar, 27% se empatar e 21% se perder. O Sporting tem 8,2% se ganhar, 3,7% se empatar e 1,7% se perder.', drop: null },
    { text: 'O Benfica recebe o Sporting hoje às 20:45.', drop: null },
    { text: 'O modelo dá 39% ao Benfica, 25% ao empate e 37% ao Sporting.', drop: 1 },
  ],
  link: 'https://estimador.pt/pt/desporto/liga/jogo/benfica-sporting/',
  alt: '',
  card: null,
  notBefore: '2026-12-29T09:00:00Z',
  expiresAt: '2026-12-29T19:15:00Z',
  keys: [],
  why: '',
};
const clubs = ['Benfica', 'Sporting', 'Porto', 'SC Braga'];

describe('a rewrite', () => {
  it('passes when it keeps to the template’s figures and names', () => {
    const words = ['Hoje às 20:45 o Benfica recebe o Sporting.', 'Se ganhar, o Benfica fica com 39% de hipóteses de título. Empate, 27%. Derrota, 21%. O Sporting tem 8,2%, 3,7% ou 1,7%.'];
    expect(checkRewrite(post, words, clubs)).toEqual([]);
  });

  it('fails on a figure, a number word or a name the template does not give', () => {
    expect(checkRewrite(post, ['O Benfica tem 40% de hipóteses de título se ganhar.'], clubs).join()).toMatch(/figures the template does not give: 40%/);
    expect(checkRewrite(post, ['O Benfica é campeão em sete de cada dez cenários.'], clubs).join()).toMatch(/number words .*sete/);
    expect(checkRewrite(post, ['Porto atento: o Benfica tem 39% se ganhar.'], clubs).join()).toMatch(/names the template does not give: Porto/);
    expect(checkRewrite(post, ['O Benfica tem 39% se ganhar, diz o Público.'], clubs).join()).toMatch(/capitalised words .*Público/);
  });

  it('fails on the voice rules and on length', () => {
    expect(checkRewrite(post, ['O Benfica tem 39% se ganhar!'], clubs).join()).toMatch(/dash, middle dot/);
    expect(checkRewrite(post, ['Ganha o Benfica? 39%.'], clubs).join()).toMatch(/dash, middle dot/);
    expect(checkRewrite(post, ['O Benfica — 39% se ganhar.'], clubs).join()).toMatch(/dash, middle dot/);
    expect(checkRewrite(post, ['Veja em https://estimador.pt/ o Benfica 39%.'], clubs).join()).toMatch(/link/);
    expect(checkRewrite({ ...post, kind: 'nowcast' }, ['O Benfica tem 39% nas simulações.'], clubs).join()).toMatch(/simulações/);
    expect(checkRewrite(post, [post.paragraphs.map(p => p.text).join(' ').repeat(2)], clubs).join()).toMatch(/longer than/);
    expect(checkRewrite(post, [], clubs)).toHaveLength(1);
  });

  it('keeps no paragraph droppable and leaves the link and the card alone', () => {
    const rewritten = withWords(post, [' Um texto. ']);
    expect(rewritten.paragraphs).toEqual([{ text: 'Um texto.', drop: null }]);
    expect(rewritten.link).toBe(post.link);
  });

  it('asks for the length both networks allow and shows the recent posts', () => {
    expect(rewriteBudget(post)).toBe(Math.min(280 - 23, 300 - post.link.length) - 2);
    const { system, user } = rewriteRequest(post, ['Um post anterior.'], ['figures the template does not give: 40%']);
    expect(system).toContain(`${rewriteBudget(post)} caracteres`);
    expect(user).toContain('- Um post anterior.');
    expect(user).toContain('40%');
  });
});

describe('ledger marker', () => {
  it('keeps a model\'s words intact and the comment closed', () => {
    const words = ['O Porto --> lidera <b> & "mais" isto', 'Segunda linha'];
    const line = markerLine({ v: 2, id: 'x', words });
    expect(line.indexOf('-->')).toBe(line.length - 3);
    expect(line).not.toMatch(/<(?!!--)|&/);
    const body = `Texto da issue\n\n${line}\n`;
    expect(readMarker(body)).toEqual({ v: 2, id: 'x', words });
  });

  it('tells a missing marker from a broken one', () => {
    expect(readMarker('sem marcador')).toBeUndefined();
    expect(readMarker('<!-- social-post: {nope} -->')).toBeNull();
  });
});

const base = post;

describe('names as whole words', () => {
  it('does not take a party for part of a club', () => {
    const post: SocialPost = { ...base, paragraphs: [{ text: 'O Benfica recebe o Porto na cidade.', drop: null }] };
    const problems = checkRewrite(post, ['O BE recebe o Porto na cidade.'], ['Benfica', 'Porto', 'BE', 'AD']);
    expect(problems.join(' ')).toMatch(/names the template does not give: BE/);
    expect(checkRewrite(post, ['Na cidade, o Benfica recebe o Porto.'], ['Benfica', 'Porto', 'BE', 'AD'])).toEqual([]);
  });

  it('refuses a backtick', () => {
    const post: SocialPost = { ...base, paragraphs: [{ text: 'O Benfica recebe o Porto.', drop: null }] };
    expect(checkRewrite(post, ['O Benfica recebe o `Porto`.'], ['Benfica', 'Porto']).join(' ')).toMatch(/backtick/);
  });
});

describe('the facts every version keeps', () => {
  it('refuses a rewrite that leaves out the kickoff time', () => {
    const rewrite = [
      'Se o Benfica vencer hoje, tem 39% de hipóteses de título e o Sporting 1,7%. Se empatarem, o Benfica tem 27% e o Sporting 3,7%. Se o Sporting vencer, tem 8,2% e o Benfica 21%.',
      'O modelo dá 39% ao Benfica, 37% ao Sporting e 25% ao empate.',
    ];
    expect(checkRewrite(post, rewrite, clubs).join(' ')).toMatch(/figures it leaves out: 20, 45/);
    expect(checkRewrite(post, [rewrite[0], 'O Benfica recebe o Sporting hoje às 20:45.'], clubs)).toEqual([]);
  });

  it('marks the optional part in the request', () => {
    const { user } = rewriteRequest(post, []);
    expect(user).toMatch(/parte obrigatória:\n"""\nO Benfica tem 39%[\s\S]*20:45\.\n"""/);
    expect(user).toMatch(/parte opcional:\n"""\nO modelo dá 39%/);
  });
});

describe("reading the model's JSON", () => {
  it('reads a bare object, a fenced one and one inside prose', () => {
    expect(jsonIn('{"a":1}')).toEqual({ a: 1 });
    expect(jsonIn('```json\n{"a":{"b":2}}\n```')).toEqual({ a: { b: 2 } });
    expect(jsonIn('Here it is: {"a":1} and that is all {sic}.')).toEqual({ a: 1 });
  });
  it('counts no brace inside a string', () => {
    expect(jsonIn('{"paragraphs":["a } b {"]} trailing }')).toEqual({ paragraphs: ['a } b {'] });
    expect(jsonIn('{"q":"say \\"}\\" now"}')).toEqual({ q: 'say "}" now' });
  });
  it('skips a span that does not parse and gives null when nothing does', () => {
    expect(jsonIn('{not json} then {"ok":true}')).toEqual({ ok: true });
    expect(jsonIn('no object here')).toBeNull();
    expect(jsonIn('{"open": ')).toBeNull();
  });
});
