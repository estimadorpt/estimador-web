/**
 * A post reworded by a language model, so that two posts of a kind do not read
 * the same, and the checks that keep it to the template's facts.
 *
 * The template (liga.ts, nowcast.ts) stays the source of every fact and the
 * fallback: a rewrite goes out only when every figure, number word and name in
 * it is one the template states, it keeps the site's voice and it fits both
 * networks. scripts/lib/social-rewrite.mts makes the calls; a second call
 * checks that no figure moved to another club, party or poll.
 */
import { fitTo, fullText, type SocialPost } from './post';

/** Recent posts of the same kind shown to the model, so it does not repeat them. */
export const RECENT_POSTS = 6;

/** The voice, as the site's copy rules give it (CLAUDE.md, "Communications"). */
export const VOICE = [
  'Português de Portugal. Se te dirigires ao leitor, trata-o por tu.',
  'Frases curtas e simples, cada uma com um facto. O resultado primeiro.',
  'Sem travessões, sem pontos médios (·), sem pontos de exclamação, sem perguntas, sem emojis, sem hashtags.',
  'Sem "não é X, é Y" nem "X, não Y" para dar efeito. Sem dois pontos que revelam. Sem negação cortada no fim da frase.',
  'Sem elogios à nossa honestidade ou transparência, sem aforismos, sem frases sobre o próprio post.',
  'A incerteza é um intervalo ou uma percentagem, não prosa hesitante.',
  'A estimativa das legislativas é uma estimativa, nunca "média das sondagens"; nela não se diz "simulações".',
  'Uma percentagem de ser campeão diz-se sempre "de hipóteses de título" ("tem 39% de hipóteses de título"), nunca "39% no título".',
  'Os dias escrevem-se por extenso e com preposição ("na terça-feira às 20:45"), nunca abreviados.',
  'Os clubes levam artigo ("o Porto", "do Benfica", "ao Sporting").',
];

/** Number words a rewrite could use to slip in a figure the template does not give. */
export const NUMBER_WORDS = [
  'zero', 'dois', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze',
  'catorze', 'quinze', 'dezasseis', 'dezassete', 'dezoito', 'dezanove', 'vinte', 'trinta', 'quarenta', 'cinquenta',
  'sessenta', 'setenta', 'oitenta', 'noventa', 'cem', 'cento', 'mil', 'milhão', 'metade', 'terço', 'terços',
  'quarto', 'quartos', 'dobro', 'triplo', 'maioria', 'primeiro', 'primeira', 'segundo', 'segunda', 'terceiro',
  'terceira', 'último', 'última', 'todos', 'nenhum', 'nenhuma',
];

export const NUMBER = /\d+(?:[.,\u00a0 ]\d+)*%?/g;
const WORD = new RegExp('[\\p{L}][\\p{L}\\p{M}\'’-]*', 'gu');
const PICTOGRAPH = new RegExp('\\p{Extended_Pictographic}', 'u');
const CAPITAL = new RegExp('^\\p{Lu}', 'u');

export const words = (text: string) => text.match(WORD) ?? [];
const numbers = (text: string) => (text.match(NUMBER) ?? []).map(n => n.replace(/[\u00a0 ]/g, ''));

/** The paragraphs a rewrite returns, as a post: none is dropped, the link and card stay. */
export function withWords(post: SocialPost, paragraphs: string[]): SocialPost {
  return { ...post, paragraphs: paragraphs.map(text => ({ text: text.trim(), drop: null })) };
}

/** The template's own words, link left out: the facts a rewrite may use. */
export function templateText(post: SocialPost): string {
  return post.paragraphs.map(p => p.text).join('\n\n');
}

/** How long the rewrite may be, link left out, to fit both networks. */
export function rewriteBudget(post: SocialPost): number {
  // X counts the link as 23, Bluesky as its length; two newlines before it.
  return Math.min(280 - 23, 300 - [...post.link].length) - 2;
}

/** Whether lower-cased text names `name` as a whole word. */
function mentions(lower: string, name: string): boolean {
  const escaped = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${escaped}($|[^\\p{L}])`, 'u').test(lower);
}

/** The paragraphs every version of the post keeps (the template drops the others first when it runs long). */
export function requiredText(post: SocialPost): string {
  return post.paragraphs.filter(p => p.drop === null).map(p => p.text).join('\n\n');
}

/**
 * What a model's text says that `source` does not (a figure, a number word, a name), and where it
 * leaves the site's voice. A post's words and an image's headline are both held to it.
 */
export function checkFacts(source: string, text: string, kind: SocialPost['kind'], entities: Iterable<string>): string[] {
  const problems: string[] = [];
  if (/https?:\/\/|estimador\.pt\//i.test(text)) problems.push('it writes a link (the link is added after it)');
  const known = new Set(numbers(source));
  const strange = numbers(text).filter(n => !known.has(n));
  if (strange.length) problems.push(`figures the template does not give: ${[...new Set(strange)].join(', ')}`);

  const sourceWords = new Set(words(source).map(w => w.toLowerCase()));
  const numberWords = words(text).map(w => w.toLowerCase()).filter(w => NUMBER_WORDS.includes(w) && !sourceWords.has(w));
  if (numberWords.length) problems.push(`number words the template does not use: ${[...new Set(numberWords)].join(', ')}`);

  // Names: every known name it writes must be in the template, and so must every
  // capitalised word inside a sentence (a name the data do not know).
  const lower = text.toLowerCase();
  const sourceLower = source.toLowerCase();
  const names = [...new Set([...entities])].filter(name => name && mentions(lower, name));
  // The same whole-word test on both sides: "BE" is not in "Benfica", nor "AD" in "cidade".
  const newNames = names.filter(name => !mentions(sourceLower, name));
  if (newNames.length) problems.push(`names the template does not give: ${newNames.join(', ')}`);
  const sourceTokens = new Set(words(source));
  const inside = text.split(/(?<=[.:;])\s+|\n+/).flatMap(sentence => words(sentence).slice(1)).filter(w => CAPITAL.test(w) && !sourceTokens.has(w));
  if (inside.length) problems.push(`capitalised words the template does not have: ${[...new Set(inside)].join(', ')}`);

  if (/[—·!?#]/.test(text) || PICTOGRAPH.test(text)) problems.push('a dash, middle dot, exclamation mark, question, hashtag or emoji');
  // The issue prints the words inside code fences; a backtick would break them.
  if (text.includes('`')) problems.push('a backtick');
  if (kind === 'nowcast' && /simula[cç][oõ]es/i.test(text)) problems.push('"simulações" in a nowcast post');
  if (/m[ée]dia das sondagens/i.test(text)) problems.push('"média das sondagens"');
  if (/\bvocê/i.test(text)) problems.push('"você"');
  return problems;
}

/**
 * What is wrong with a rewrite, or nothing. `entities` are the names of every
 * club, party and pollster the data know: a rewrite may name only those the
 * template names.
 */
export function checkRewrite(post: SocialPost, paragraphs: string[], entities: Iterable<string> = []): string[] {
  const problems: string[] = [];
  if (!Array.isArray(paragraphs) || paragraphs.length === 0 || paragraphs.length > 4 || paragraphs.some(p => typeof p !== 'string' || !p.trim())) {
    return ['the rewrite has no text, or more than four paragraphs'];
  }
  const text = paragraphs.join('\n\n');
  problems.push(...checkFacts(templateText(post), text, post.kind, entities));
  // It keeps every figure of the paragraphs the template always prints (a kickoff time, a poll's dates and interviews).
  const written = new Set(numbers(text));
  const missing = numbers(requiredText(post)).filter(n => !written.has(n));
  if (missing.length) problems.push(`figures it leaves out: ${[...new Set(missing)].join(', ')}`);

  try {
    fitTo('x', withWords(post, paragraphs));
    fitTo('bluesky', withWords(post, paragraphs));
  } catch {
    problems.push(`longer than ${rewriteBudget(post)} characters`);
  }
  return problems;
}

/** The request for the rewrite: the voice, the template and the recent posts to differ from. */
export function rewriteRequest(post: SocialPost, recent: string[], problems: string[] = []): { system: string; user: string } {
  const system = [
    'Reescreves posts automáticos do estimador.pt (dados e modelos sobre Portugal) para o Bluesky e o X.',
    'Recebes o texto base, escrito com os números e os nomes certos. Escreve uma versão nova, com outras palavras e outra ordem quando ajudar, para que posts seguidos do mesmo tipo não soem iguais.',
    '',
    'Regras dos factos:',
    '- Usa só os números, datas e nomes que estão no texto base, escritos da mesma forma (algarismos, vírgula decimal, %).',
    '- Não escrevas números por extenso nem acrescentes nada que o texto base não diga. Não juntes um número a outro clube, partido ou sondagem.',
    '- Mantém todos os factos da parte obrigatória (números, datas, horas, nomes). Da parte opcional podes usar o que quiseres, ou nada.',
    '- Não escrevas a ligação: é acrescentada depois.',
    '',
    'Voz (a do texto base, escrito pelo Gemini Neon):',
    ...VOICE.map(rule => `- ${rule}`),
    '',
    `Comprimento: no máximo ${rewriteBudget(post)} caracteres no total, parágrafos separados por uma linha em branco. Entre 1 e 4 parágrafos.`,
    'Responde só com o JSON pedido.',
  ].join('\n');
  const user = [
    'Texto base, parte obrigatória:',
    '"""',
    requiredText(post),
    '"""',
    ...(requiredText(post) === templateText(post) ? [] : ['', 'Texto base, parte opcional:', '"""', post.paragraphs.filter(p => p.drop !== null).map(p => p.text).join('\n\n'), '"""']),
    '',
    recent.length
      ? ['Posts recentes do mesmo tipo (não repitas as aberturas nem a estrutura):', ...recent.map(r => `- ${r.replace(/\s+/g, ' ')}`)].join('\n')
      : 'Ainda não há posts deste tipo.',
    ...(problems.length ? ['', `A tentativa anterior falhou nestas verificações, corrige: ${problems.join('; ')}.`] : []),
  ].join('\n');
  return { system, user };
}

/** The JSON a rewrite returns. */
export const REWRITE_SCHEMA = {
  type: 'object',
  properties: { paragraphs: { type: 'array', items: { type: 'string' } } },
  required: ['paragraphs'],
  additionalProperties: false,
} as const;

/** The second call: does the rewrite say only what the template says, about the same club, party or poll? */
export function verifyRequest(post: SocialPost, paragraphs: string[]): { system: string; user: string } {
  return {
    system: [
      'Comparas dois textos sobre os mesmos dados. O texto base está certo.',
      'Diz se a reescrita é fiel: cada número, data e resultado tem de estar ligado ao mesmo clube, partido, sondagem ou jogo que no texto base, e a reescrita não pode afirmar nada que o texto base não diga (pode deixar coisas de fora).',
      'Responde só com o JSON pedido; em "problem" escreve o erro numa frase, ou deixa vazio.',
    ].join('\n'),
    user: ['Texto base:', '"""', templateText(post), '"""', '', 'Reescrita:', '"""', paragraphs.join('\n\n'), '"""'].join('\n'),
  };
}

export const VERIFY_SCHEMA = {
  type: 'object',
  properties: { faithful: { type: 'boolean' }, problem: { type: 'string' } },
  required: ['faithful', 'problem'],
  additionalProperties: false,
} as const;

/** The text a recent post went out with, for the next rewrite to differ from. */
export function recentText(post: Pick<SocialPost, 'paragraphs' | 'link'>): string {
  return fullText(post).replace(post.link, '').trim();
}

/**
 * The first JSON object in a model's reply, fenced or not, with prose before or
 * after it: each `{` is tried in turn, read to its matching brace (braces inside
 * strings do not count), and the first span that parses wins. Null when none does.
 */
export function jsonIn(reply: string): unknown {
  for (let start = reply.indexOf('{'); start >= 0; start = reply.indexOf('{', start + 1)) {
    let depth = 0;
    let inString = false;
    for (let i = start; i < reply.length; i++) {
      const c = reply[i];
      if (inString) {
        if (c === '\\') i++;
        else if (c === '"') inString = false;
      } else if (c === '"') inString = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        try { return JSON.parse(reply.slice(start, i + 1)); } catch { break; }
      }
    }
  }
  return null;
}
