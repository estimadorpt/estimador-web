/**
 * The headlines on a post's images, written by a language model so that two posts of a kind do
 * not say the same thing the same way (the owner, 26 December 2026: "They will get repetitive,
 * that's the issue"). The rules in images.ts stay as the fallback.
 *
 * The model is given what the drawing shows (`imageFacts`), the headlines of the last posts and
 * the rule's own, and offers several for each image. A headline is used only when every figure and
 * name in it is in those facts, it is not built like a recent one (`skeleton`), it fits the image,
 * and a second call finds it true. scripts/lib/social-rewrite.mts makes the calls.
 */
import { formatPercent } from '@/lib/football-format';
import type { PostImage } from './images';
import type { SocialPost } from './post';
import { checkFacts, NUMBER, NUMBER_WORDS, templateText, VOICE } from './rewrite';

/** Headlines asked for each image, the best first. */
export const HEADLINES_ASKED = 4;
/** Posts back, of any kind, whose headlines a new one may not repeat. */
export const RECENT_HEADLINES = 8;
/** What fits an image in four lines, at a size a phone can read. */
export const HEADLINE_MAX = 64;
const HEADLINE_MIN = 12;
const MAJORITY = 116;

/** "+3" → "mais 3 deputados", "=" → "sem mudança": the model reads words better than signs. */
function moved(change: string, unit: string): string {
  if (change === '=') return 'sem mudança';
  const size = change.slice(1);
  return `${change.startsWith('+') ? 'mais' : 'menos'} ${size} ${size === '1' ? unit.slice(0, -1) : unit}`;
}

/** What an image shows, one fact a line: all a headline may say. */
export function imageFacts(image: PostImage): string[] {
  const lines = (() => {
    switch (image.kind) {
      case 'seats': {
        const { since, election } = image.columns;
        const [a, b] = image.rows;
        return [
          ...image.rows.map(r => [
            `${r.name}: ${r.seats} deputados, margem de 90% de ${r.lo} a ${r.hi}`,
            r.change !== null && since ? `${moved(r.change, 'deputados')} desde a estimativa de ${since}` : '',
            r.sinceElection ? `${moved(r.sinceElection, 'deputados')} do que nas eleições de ${election}` : '',
          ].filter(Boolean).join('; ')),
          a.seats === b.seats ? `${a.name} e ${b.name} estão empatados em primeiro.` : `${a.name} está em primeiro, com mais ${a.seats - b.seats} deputados do que ${b.name}.`,
          a.lo <= b.hi ? `As margens de ${a.name} e ${b.name} sobrepõem-se: qualquer um pode ficar à frente.` : '',
          a.seats < MAJORITY ? `A maioria são ${MAJORITY} deputados e nenhum partido lá chega sozinho.` : `A maioria são ${MAJORITY} deputados e ${a.name} chega lá sozinho.`,
        ];
      }
      case 'votes': {
        const { since, election } = image.columns;
        const share = (v: number) => `${v.toFixed(1).replace('.', ',')}%`;
        const [a, b] = image.rows;
        const gap = Math.abs(Math.round(10 * a.votes) - Math.round(10 * b.votes)) / 10;
        return [
          ...image.rows.map(r => [
            `${r.name}: ${share(r.votes)} dos votos`,
            r.change !== null && since ? `${moved(r.change, 'pontos')} desde a estimativa de ${since}` : '',
            r.sinceElection ? `${moved(r.sinceElection, 'pontos')} do que nas eleições de ${election}` : '',
          ].filter(Boolean).join('; ')),
          gap === 0 ? `${a.name} e ${b.name} estão empatados em votos.` : `${a.name} está em primeiro em votos, ${gap.toFixed(1).replace('.', ',')} pontos à frente de ${b.name}.`,
        ];
      }
      case 'trend': return image.lines.map(l => `${l.name}: ${l.end} dos votos hoje, ${moved(l.change, 'pontos')} do que nas últimas eleições`);
      case 'hundred': return ['Em 100 resultados possíveis das legislativas, por quem elege mais deputados:', ...image.groups.map(g => `${g.name}: ${g.count}`)];
      case 'map': return [
        ...image.before.counts.map(c => `${image.before.label}: ${c.name} ganhou em ${c.count} concelhos`),
        ...image.now.counts.map(c => `Se as eleições fossem hoje: ${c.name} à frente em ${c.count} concelhos`),
      ];
      case 'round': {
        const least = image.games.filter(g => g.gave !== null).sort((a, b) => parseFloat(a.gave!.replace(',', '.')) - parseFloat(b.gave!.replace(',', '.')))[0];
        const game = (g: (typeof image.games)[number]) => `${g.home} ${g.homeGoals}–${g.awayGoals} ${g.away}`;
        return [
          ...image.clubs.map(c => `Título: ${c.name} tem ${c.now} de hipóteses${c.change ? ` (${moved(c.change, 'pontos')} desde a jornada anterior)` : ''}`),
          ...image.games.map(g => `Resultado: ${game(g)}. ${g.homeGoals === g.awayGoals ? 'Empate' : `Ganhou ${g.homeGoals > g.awayGoals ? g.home : g.away}`}${g.gave ? `, a que dávamos ${g.gave}` : ''}`),
          least ? `O resultado menos esperado da jornada foi ${game(least)}, com ${least.gave}.` : '',
        ];
      }
      case 'chances': return image.clubs.map(c => `${c.name}: ${c.now}${c.change ? ` (${moved(c.change, 'pontos')} desde a jornada anterior)` : ''}${c.game ? `; na jornada, ${c.game}` : ''}`);
      case 'table': return image.rows.map((r, i) => `${i + 1}.º ${r.name}: tem ${r.points} pontos e deve acabar com ${r.end}${r.change ? ` (${moved(r.change, 'pontos')} desde a jornada anterior)` : ''}`);
      case 'fixtures': return [
        ...image.games.map(g => `${g.label} (${g.when}): vitória em casa ${formatPercent(g.p[0], 'pt')}, empate ${formatPercent(g.p[1], 'pt')}, vitória fora ${formatPercent(g.p[2], 'pt')}${g.featured ? '. É o jogo que mais pesa na jornada' : ''}`),
        ...image.stake,
      ];
      case 'duel': return image.outcomes.map(o => `${o.label}: ${o.shares.map(s => `${s.name} fica com ${s.value} de hipóteses de ser campeão`).join(', ')}`);
    }
  })();
  return [...lines, image.note, image.source].filter(Boolean);
}

/** Small numbers a headline may write out, as a newspaper does ("três deputados"). */
const SMALL = [['2', 'dois duas'], ['3', 'três'], ['4', 'quatro'], ['5', 'cinco'], ['6', 'seis'], ['7', 'sete'], ['8', 'oito'], ['9', 'nove'], ['10', 'dez']];

/** Everything a headline of this image may take a figure or a name from. */
function sourceOf(image: PostImage): string {
  const facts = [image.title, image.alt, ...imageFacts(image)].join('\n');
  const given = new Set(facts.match(NUMBER));
  return [facts, ...SMALL.filter(([digit]) => given.has(digit)).map(([, word]) => word)].join('\n');
}

/**
 * How a headline is built, with its names and numbers taken out: "O Chega fica a um deputado do
 * PS" and "O PS fica a 3 deputados do Chega" are the same headline to a reader who sees both.
 */
export function skeleton(title: string, entities: Iterable<string>): string {
  let text = ` ${title.toLowerCase()} `;
  for (const name of [...entities].filter(Boolean).sort((a, b) => b.length - a.length)) {
    text = text.replace(new RegExp(`(?<![\\p{L}\\d])${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'gu'), '@');
  }
  return text
    .replace(NUMBER, '#')
    .replace(new RegExp(`(?<!\\p{L})(${NUMBER_WORDS.filter(w => !/^(primeir|segund|terceir|últim|maioria|todos|nenhum)/.test(w)).join('|')}|um|uma)(?!\\p{L})`, 'gu'), '#')
    .replace(/(?<!\p{L})(deputad|ponto|lugar)(o|os|es|s)?(?!\p{L})/gu, '$1')
    .replace(/(?<!\p{L})(o|a|os|as|do|da|dos|das|ao|à)(?!\p{L})/gu, ' ')
    .replace(/[^\p{L}#@\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

/** Two headlines a reader would call the same: built alike, or opening alike. */
function alike(a: string, b: string, entities: readonly string[]): boolean {
  const [x, y] = [skeleton(a, entities), skeleton(b, entities)];
  const opening = (s: string) => s.split(' ').slice(0, 4).join(' ');
  return x === y || (x.split(' ').length >= 4 && opening(x) === opening(y));
}

/** What is wrong with one headline, or nothing. `others` are the recent ones and those already chosen for the post. */
export function checkHeadline(post: SocialPost, index: number, title: string, others: readonly string[], entities: Iterable<string>): string[] {
  const names = [...entities], length = [...title].length;
  const problems = checkFacts(sourceOf(post.images[index]), title, post.kind, names);
  if (length > HEADLINE_MAX || length < HEADLINE_MIN) problems.push(`${length} characters (${HEADLINE_MIN} to ${HEADLINE_MAX})`);
  if (/[\n:;.]/.test(title)) problems.push('a full stop, a colon or a line break');
  const same = others.find(other => alike(title, other, names));
  if (same) problems.push(`it repeats "${same}"`);
  return problems;
}

/** The post with these headlines on its images; the alt text opens with the headline too. */
export function withHeadlines(post: SocialPost, titles: readonly string[]): SocialPost {
  if (titles.length !== post.images.length) return post;
  return { ...post, images: post.images.map((image, i) => ({ ...image, title: titles[i], alt: image.alt.startsWith(image.title) ? titles[i] + image.alt.slice(image.title.length) : `${titles[i]}. ${image.alt}` })) };
}

/** The request: what each image shows, the recent headlines, and how a good one reads. */
export function headlinesRequest(post: SocialPost, recent: readonly string[], problems: readonly string[] = []): { system: string; user: string } {
  const system = [
    'Escreves os títulos das imagens que o estimador.pt (dados e modelos sobre Portugal) publica no X e no Bluesky.',
    'Cada imagem é um quadro ou um gráfico com um título grande em cima. Quem a vê no telemóvel lê o título e pouco mais, por isso o título diz a notícia sozinho.',
    '',
    `Para cada imagem escreve ${HEADLINES_ASKED} títulos, o melhor primeiro, cada um com um ângulo diferente (quem lidera, a distância, o que mudou, o que surpreendeu, o que está em jogo).`,
    '',
    'Como é um bom título:',
    `- Uma frase inteira com verbo, de ${HEADLINE_MIN} a ${HEADLINE_MAX} caracteres, sem ponto final, sem dois pontos.`,
    '- Diz o facto mais interessante para um leitor comum, como o faria um bom jornal português. Se a diferença é pequena, diz que é pequena.',
    '- Usa só factos da lista da imagem, com os números escritos da mesma forma (de dois a dez podem ir por extenso). Não calcules nem deduzas números novos.',
    '- Os dois títulos de um post falam de coisas diferentes.',
    '- Não repitas a construção nem a abertura dos títulos recentes, mesmo com outros nomes e números.',
    ...VOICE.map(rule => `- ${rule}`),
    '',
    'Responde só com o JSON pedido: "images" tem uma lista de títulos por imagem, pela ordem das imagens.',
  ].join('\n');
  const user = [
    ...post.images.flatMap((image, i) => [`Imagem ${i + 1}. Título automático: ${image.title}`, 'O que a imagem mostra:', ...imageFacts(image).map(f => `- ${f}`), '']),
    'Texto do post que acompanha as imagens (não o copies):', '"""', templateText(post), '"""', '',
    recent.length ? ['Títulos recentes, que não podes repetir:', ...recent.map(t => `- ${t}`)].join('\n') : 'Ainda não há títulos recentes.',
    ...(problems.length ? ['', `A tentativa anterior falhou nestas verificações, corrige: ${problems.join('; ')}.`] : []),
  ].join('\n');
  return { system, user };
}

export const HEADLINES_SCHEMA = {
  type: 'object',
  properties: { images: { type: 'array', items: { type: 'array', items: { type: 'string' } } } },
  required: ['images'],
  additionalProperties: false,
} as const;

export interface HeadlineOption { image: number; title: string }

/** The second call: which of the headlines that passed the checks are true, by their number. */
export function verifyHeadlinesRequest(post: SocialPost, options: readonly HeadlineOption[]): { system: string; user: string } {
  return {
    system: [
      'Verificas títulos de imagens com dados. Os factos de cada imagem estão certos.',
      'Um título passa se tudo o que diz está nos factos da sua imagem: cada número no partido, clube ou jogo certo, o sentido da mudança certo (subir ou descer, mais ou menos, desde quando), e nada que os factos não digam. Não passa se exagera ou se dá como certo o que é uma hipótese ou uma estimativa.',
      'Também não passa se tem um erro de português de Portugal.',
      'Responde só com o JSON pedido: "true" tem os números dos títulos que passam, "problems" diz numa frase o erro de cada um dos outros.',
    ].join('\n'),
    user: [
      ...post.images.flatMap((image, i) => [`Factos da imagem ${i + 1}:`, ...imageFacts(image).map(f => `- ${f}`), '']),
      'Títulos:', ...options.map((o, n) => `${n + 1}. (imagem ${o.image + 1}) ${o.title}`),
    ].join('\n'),
  };
}

export const VERIFY_HEADLINES_SCHEMA = {
  type: 'object',
  properties: { true: { type: 'array', items: { type: 'integer' } }, problems: { type: 'array', items: { type: 'string' } } },
  required: ['true', 'problems'],
  additionalProperties: false,
} as const;

/** The first true headline for each image that is not like the ones chosen before it; the rule's own where there is none. */
export function chooseHeadlines(post: SocialPost, options: readonly HeadlineOption[], entities: Iterable<string>): string[] {
  const names = [...entities], chosen: string[] = [];
  post.images.forEach((image, i) => {
    chosen.push(options.find(o => o.image === i && !chosen.some(c => alike(o.title, c, names)))?.title ?? image.title);
  });
  return chosen;
}
