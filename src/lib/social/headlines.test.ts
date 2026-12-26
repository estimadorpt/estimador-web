import { describe, expect, it } from 'vitest';
import type { PastEstimate } from '@/lib/nowcast-history';
import { seatsImage, votesImage, type NowcastFigures } from './images';
import { checkHeadline, chooseHeadlines, HEADLINE_MAX, headlinesRequest, imageFacts, skeleton, withHeadlines } from './headlines';
import { markerLine, readMarker } from './plan';
import type { SocialPost } from './post';

/** An invented estimate: seats with a margin of five, votes in percent. */
const estimate = (date: string, parties: Record<string, [number, number]>) => ({
  date, last_poll: date, polls: 10, run_id: date,
  parties: Object.fromEntries(Object.entries(parties).map(([p, [seats, votes]]) => [p, { seats: [seats, Math.max(0, seats - 5), seats + 5], votes: [votes, votes - 2, votes + 2] }])),
}) as unknown as PastEstimate;
const figures: NowcastFigures = {
  today: estimate('2030-02-20', { PS: [80, 30.4], CH: [77, 29.1], AD: [60, 23] }),
  before: estimate('2030-02-10', { PS: [79, 30], CH: [80, 30.1], AD: [60, 23] }),
  year: '2025',
  seats2025: { PS: 58, CH: 60, AD: 91 },
  votes2025: { PS: 0.23, CH: 0.23, AD: 0.32 },
};
const post: SocialPost = {
  id: 'nowcast-x', kind: 'nowcast', paragraphs: [{ text: 'O PS teria 80 deputados.', drop: null }], link: 'https://estimador.pt/pt/',
  images: [seatsImage(figures), votesImage(figures)], notBefore: '', expiresAt: '', keys: [], why: '',
};
const names = ['PS', 'Chega', 'AD', 'IL', 'Livre', 'Aximage'];
const check = (title: string, others: string[] = [], image = 0) => checkHeadline(post, image, title, others, names).join('; ');

it('lists what an image shows in words, one fact a line', () => {
  const [ps, chega] = imageFacts(post.images[0]);
  expect(ps).toMatch(/^PS: 80 deputados, margem de 90% de 75 a 85; mais 1 deputado desde a estimativa de .*; mais 22 deputados do que nas eleições de 2025$/);
  expect(chega).toMatch(/menos 3 deputados desde/);
  expect(imageFacts(post.images[0]).join('\n')).toMatch(/PS está em primeiro, com mais 3 deputados do que Chega/);
  expect(imageFacts(post.images[1]).join('\n')).toMatch(/PS: 30,4% dos votos; mais 0,4 pontos desde/);
  expect(imageFacts(post.images[1]).join('\n')).toMatch(/1,3 pontos à frente de Chega/);
});

describe('a headline', () => {
  it('passes with the image’s figures and names, small numbers written out or not', () => {
    expect(check('O Chega perde três deputados e deixa fugir o PS')).toBe('');
    expect(check('O Chega perde 3 deputados e deixa fugir o PS')).toBe('');
  });
  it('fails on a figure or a name the image does not show', () => {
    expect(check('O PS chega aos 81 deputados na nova estimativa')).toMatch(/figures/);
    expect(check('O Chega perde quatro deputados numa semana')).toMatch(/number words/);
    expect(check('A IL fica longe dos três maiores partidos')).toMatch(/names/);
  });
  it('fails on the voice, a full stop, a colon or its length', () => {
    expect(check('O PS lidera em todas as simulações')).toMatch(/simulações/);
    expect(check('O PS está na frente com 80 deputados!')).toMatch(/exclamation/);
    expect(check('O PS está na frente com 80 deputados.')).toMatch(/full stop/);
    expect(check('A notícia da semana: o PS na frente')).toMatch(/colon/);
    expect(check(`O PS lidera ${'com calma '.repeat(8)}`)).toMatch(new RegExp(`to ${HEADLINE_MAX}`));
  });
  it('fails when it is built or opens like a recent one, whatever its names and numbers', () => {
    expect(check('O PS fica a 3 deputados do Chega', ['O Chega fica a um deputado do PS'])).toMatch(/repeats "O Chega fica/);
    expect(check('O PS lidera com mais 3 deputados e sobe', ['O Chega lidera com mais 7 deputados do que o PS'])).toMatch(/repeats/);
    expect(check('O Chega perde três deputados e deixa fugir o PS', ['O Chega fica a um deputado do PS'])).toBe('');
  });
});

it('reads two headlines of one build as the same', () => {
  expect(skeleton('O Porto sobe para 66% no título', ['Porto', 'SC Braga'])).toBe(skeleton('O SC Braga sobe para 4,8% no título', ['Porto', 'SC Braga']));
  // A short name is not found inside a word.
  expect(skeleton('A cidade vota', ['AD'])).toBe('cidade vota');
});

it('takes the first true headline for each image, apart from each other, and the rule’s own where there is none', () => {
  const [seats, votes] = post.images.map(i => i.title);
  const a = 'O Chega perde três deputados e deixa fugir o PS';
  expect(chooseHeadlines(post, [{ image: 0, title: a }, { image: 1, title: 'O PS perde 3 deputados e deixa fugir o Chega' }], names)).toEqual([a, votes]);
  expect(chooseHeadlines(post, [], names)).toEqual([seats, votes]);
});

it('goes on the image and opens its alt text; the rest stays', () => {
  const title = 'O Chega perde três deputados';
  const [first, second] = withHeadlines(post, [title, post.images[1].title]).images;
  expect(first.title).toBe(title);
  expect(first.alt).toBe(post.images[0].alt.replace(post.images[0].title, title));
  expect(first.alt.startsWith(`${title}. Deputados`)).toBe(true);
  expect(second).toEqual(post.images[1]);
  // A list that does not match the images is not used.
  expect(withHeadlines(post, [title])).toBe(post);
});

it('is asked for with the facts, the recent ones and what went wrong', () => {
  const { user } = headlinesRequest(post, ['Um título antigo'], ['demasiado longo']);
  expect(user).toContain('Imagem 2.');
  expect(user).toContain('- Um título antigo');
  expect(user).toContain('demasiado longo');
});

it('is kept in the issue’s marker', () => {
  const titles = ['O PS <80> & o Chega', 'Outro -->'];
  expect((readMarker(markerLine({ v: 2, titles })) as { titles: string[] }).titles).toEqual(titles);
});
