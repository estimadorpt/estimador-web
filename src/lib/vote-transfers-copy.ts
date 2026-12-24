/**
 * The words of `/eleicoes/proximas-legislativas/quem-mudou`. The headings and the sentences that
 * carry a figure are rules with a fallback, so they still read right when the estimate moves.
 */
import { aArt, art, Art, deArt, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import { ABSTAINED, drawnParties, hundred, OTHERS, partyNet, pastNet, type VoteFlow, type VoteTransfers } from '@/lib/vote-transfers';

/** "no PS", "na AD". */
export const inArt = (p: string) => `n${art(p)}`;
/** "para o PS", "para a AD", "to PS". */
const toParty = (p: string, locale: NowcastLocale) => (locale === 'pt' ? `para ${art(p)}` : `to ${partyName(p)}`);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** The name of a row or a square: a party, the others, or not voting. */
export function groupName(group: string, locale: NowcastLocale): string {
  if (group === OTHERS) return locale === 'pt' ? 'Outros, brancos e nulos' : 'Others, blank and spoilt';
  if (group === ABSTAINED) return locale === 'pt' ? 'Não votaram' : 'Did not vote';
  return partyName(group);
}

/** The h1: the large party that keeps the fewest of its voters, and where most of the others would go. */
export function transfersTitle(file: VoteTransfers, locale: NowcastLocale): string {
  const year = file.run.previous.slice(0, 4);
  const pt = locale === 'pt';
  const [party] = drawnParties(file);
  const parts = hundred(file.to[party], party);
  const stay = parts[0].n;
  const next = parts.find(p => p.party !== party && p.party !== OTHERS);
  if (stay >= 90 || !next || next.n < 3) {
    return pt ? `Quase todos os eleitores de ${year} votariam hoje no mesmo partido` : `Almost all ${year} voters would stay with the same party today`;
  }
  return pt
    ? `Em cada 100 eleitores ${deArt(party)} em ${year}, ${stay} voltariam a votar ${inArt(party)} e ${next.n} escolheriam ${art(next.party)}`
    : `Out of 100 ${partyName(party)} voters in ${year}, ${stay} would vote for ${partyName(party)} again and ${next.n} would switch to ${partyName(next.party)}`;
}

/** The standfirst: what the other large parties keep, then the choice of those who did not vote last time. */
export function transfersLede(file: VoteTransfers, locale: NowcastLocale): string {
  const year = file.run.previous.slice(0, 4);
  const pt = locale === 'pt';
  const [a, b] = drawnParties(file).slice(1).map(party => ({ party, stay: hundred(file.to[party], party)[0].n }));
  const [x, y] = hundred(file.to[ABSTAINED]).filter(p => p.party !== OTHERS);
  return pt
    ? `${Art(a.party)} mantém ${a.stay} em cada 100 dos seus eleitores e ${art(b.party)} mantém ${b.stay}. Entre quem não votou em ${year} mas votaria hoje, ${x.n} em cada 100 escolheriam ${art(x.party)} e ${y.n}, ${art(y.party)}.`
    : `${partyName(a.party)} keeps ${a.stay} in 100 of its voters and ${partyName(b.party)} keeps ${b.stay}. Among those who did not vote in ${year} but would vote today, ${x.n} in 100 would choose ${partyName(x.party)} and ${y.n} would choose ${partyName(y.party)}.`;
}

/** The heading over the balances: the largest one, when its margin does not reach zero. */
export function netTitle(file: VoteTransfers, locale: NowcastLocale): string {
  const year = file.run.previous.slice(0, 4);
  const top = partyNet(file, 1)[0];
  const pt = locale === 'pt';
  if (!top || top.points[1] <= 0) return pt ? `As trocas entre partidos desde ${year}` : `Net exchanges between parties since ${year}`;
  return pt
    ? `A maior perda de votos é ${deArt(top.from)} ${toParty(top.to, 'pt')}`
    : `The largest net loss is from ${partyName(top.from)} to ${partyName(top.to)}`;
}

/** The heading over the past pairs: whether today's largest balance is new, or goes on. */
export function historyTitle(file: VoteTransfers, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const top = partyNet(file, 1)[0];
  const past = (file.history ?? []).map(h => (top ? pastNet(h, top.from, top.to) : null));
  if (top && top.points[1] > 0 && past.length > 0 && past.every(p => p != null)) {
    if (past.every(p => p![2] < 0)) {
      return pt
        ? `${Art(top.from)} ganhava votos ${aArt(top.to)}, mas agora perde-os`
        : `${partyName(top.from)} used to gain votes from ${partyName(top.to)} and now loses them`;
    }
    if (past.every(p => p![1] > 0)) {
      return pt ? `${Art(top.from)} já perdia votos ${toParty(top.to, 'pt')} e continua a perder` : `${partyName(top.from)} was already losing votes to ${partyName(top.to)} and still is`;
    }
  }
  return pt ? 'Quem ficou e quem mudou em cada eleição' : 'Who stayed and who switched at each election';
}

/** "Da AD para o PS", "Ficaram na AD", "Do PS para a abstenção". */
export function flowLabel(from: string, to: string, locale: NowcastLocale): string {
  if (locale === 'pt') {
    if (from === to) return `Ficaram ${inArt(from)}`;
    const a = from === ABSTAINED ? 'da abstenção' : deArt(from);
    return cap(`${a} para ${to === ABSTAINED ? 'a abstenção' : art(to)}`);
  }
  if (from === to) return `Stayed with ${partyName(from)}`;
  return `${from === ABSTAINED ? 'Abstention' : partyName(from)} to ${to === ABSTAINED ? 'abstention' : partyName(to)}`;
}

/** What the largest exchange in a município was, or that none stands out. */
export function placeSentence(flows: readonly VoteFlow[], locale: NowcastLocale, count: (n: number) => string): string {
  const pt = locale === 'pt';
  const top = [...flows].filter(f => f.votes[1] > 0).sort((a, b) => b.votes[0] - a.votes[0])[0];
  if (!top) return pt ? 'Nenhuma troca ultrapassa a margem neste concelho.' : 'No exchange is larger than its margin in this municipality.';
  const n = count(top.votes[0]);
  return pt
    ? `A maior troca foi ${flowLabel(top.from, top.to, 'pt').replace(/^D/, 'd')}, com um saldo de cerca de ${n} votos.`
    : `The largest exchange was ${flowLabel(top.from, top.to, 'en')}, a balance of about ${n} votes.`;
}

const andList = (items: readonly string[], and: string) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}` : items.join(''));

const PT = {
  metaTitle: 'Quem mudou de voto desde 2025',
  metaDescription: 'Em quem votariam hoje os eleitores de cada partido em 2025, de onde vêm os votos de hoje, as eleições anteriores e as trocas no teu concelho.',
  emptyTitle: 'Quem mudou de voto',
  empty: 'Ainda não publicámos em quem votariam hoje os eleitores de cada partido.',
  emptyNext: 'Ver a estimativa de hoje',
  reading: (asOf: string, lastPoll: string) => `Estimativa de ${asOf}, com sondagens até ${lastPoll}. Sem eleições marcadas.`,
  hundredLabel: 'Cem eleitores de cada grupo',
  viewsLabel: 'O que mostrar',
  viewTo: (year: string) => `Para onde foram os votos de ${year}`,
  viewFrom: 'De onde vêm os votos de hoje',
  groupTo: (g: string, year: string) => (g === ABSTAINED ? `100 pessoas que não votaram em ${year}` : `100 eleitores ${deArt(g)} em ${year}`),
  groupFrom: (g: string) => `100 eleitores ${deArt(g)} hoje`,
  today: 'Hoje',
  inYear: (year: string) => `Em ${year}`,
  twinLabel: 'Ver todos os partidos em tabela',
  twinTo: (year: string) => `Em cada 100 eleitores de um partido em ${year}, quantos votariam hoje em cada um`,
  twinFrom: (year: string) => `Em cada 100 eleitores de cada partido hoje, em quem votaram em ${year}`,
  source: (n: number, houses: string[], from: string, to: string) => `estimador.pt, com ${n} sondagens que perguntam o voto anterior (${andList(houses, 'e')}), de ${from} a ${to}. Contamos apenas quem votaria hoje. O resultado fica dentro da margem 9 em cada 10 vezes.`,
  howLink: 'Como fazemos',
  download: 'Descarregar JSON',
  netNote: (year: string) => `Votos perdidos menos votos ganhos desde ${year}, em pontos percentuais dos votos de hoje.`,
  netCaption: (year: string) => `Saldo das trocas entre partidos desde ${year}, em pontos percentuais, com a margem onde o resultado cai 9 em 10 vezes.`,
  balance: 'Saldo',
  pointsHead: 'Pontos',
  nineInTen: '9 em 10 vezes',
  historyNote: 'Em cada 100 eleitores de cada partido que também votaram na eleição seguinte.',
  historyCaption: 'Eleitores que ficaram e que mudaram entre os três maiores partidos, em cada 100, de uma eleição para a seguinte.',
  period: (a: number, b: number | null) => (b ? `${a} a ${b}` : `${a} a hoje`),
  placeTitle: (_a: number, b: number) => `As trocas no teu concelho em ${b}`,
  placeNote: (a: number, b: number, n: number) => `Saldo entre ${a} e ${b}, em votos, nos ${n} concelhos do continente.`,
  placeCaption: (a: number, b: number) => `Saldo das trocas entre os três maiores partidos e a abstenção no concelho, de ${a} para ${b}, em votos.`,
  votesHead: 'Votos',
  howTitle: 'Como estimamos',
  how: (year: string) => [
    `O resultado oficial de ${year} e a nossa estimativa de hoje são dois totais fixos. Várias sondagens perguntam também em quem cada pessoa votou em ${year}. Essas respostas ligam um total ao outro.`,
    'Nas eleições passadas, a tabela nacional combina as sondagens com os resultados oficiais de cada freguesia do continente. Em cada concelho, ajustamos as ligações nacionais aos resultados oficiais das suas freguesias.',
  ],
  memorySummary: 'Quando as respostas escondem mudanças',
  memory: (year: string) => `Muitas pessoas que mudaram de partido dizem nas sondagens que já tinham votado no partido de agora. Na Alemanha e nos Países Baixos, estudos que entrevistam as mesmas pessoas duas vezes mostram que isso esconde entre um quarto e metade das mudanças. Corrigimos esse efeito. Sem essa correção, mais eleitores de ${year} pareceriam ficar no mesmo partido.`,
  inHundred: 'Em cada 100',
  withCorrection: 'Com correção',
  withoutCorrection: 'Sem correção',
  testsSummary: 'Como testámos',
  tests: [
    'Como o voto é secreto, em Portugal ninguém pode verificar quem mudou. Na Nova Zelândia, cada eleitor marca um partido e um deputado local no mesmo boletim. Os resultados oficiais mostram as combinações.',
    'Aplicámos o método a sete eleições na Nova Zelândia, de 2002 a 2020, com sondagens simuladas de 1 350 pessoas. Em cada 100 votos, 3 a 4 acabaram no sítio errado. Supor que ninguém divide o voto erra em 20 a 27.',
    'Nas eleições passadas, usamos também resultados por freguesia. Repetimos o teste com sondagens a esconder até 45% das mudanças. Com resultados por mesa de voto, os votos no sítio errado caíram de 4 para 3 em cada 100, em média.',
  ],
  limitsSummary: 'O que não sabemos',
  limits: [
    'Só algumas empresas de sondagens publicam o voto por voto anterior. Cada grupo tem poucas pessoas. Por isso, as margens são largas, sobretudo nos partidos pequenos.',
    'Em Portugal, nenhum estudo público mede quantas pessoas que mudaram de partido dizem que já tinham votado no partido de agora. Usamos o que se mediu na Alemanha e nos Países Baixos.',
    'Quem não votou inclui pessoas que ainda não tinham 18 anos.',
    'A estimativa de hoje depende apenas das sondagens, porque as freguesias só têm resultados em dias de eleição.',
  ],
  methodLink: 'Ver como fazemos a estimativa',
  resumoLink: (year: string) => `Ver quem mudou de voto desde ${year}`,
};

const EN: typeof PT = {
  metaTitle: 'Who has switched party since 2025',
  metaDescription: 'How each party’s 2025 voters would vote today, where today’s votes come from, earlier elections and exchanges in each municipality.',
  emptyTitle: 'Who has switched party',
  empty: 'We have not yet published how each party’s voters would vote today.',
  emptyNext: 'See today’s estimate',
  reading: (asOf, lastPoll) => `Model estimate of ${asOf}, with polls to ${lastPoll}. No election called.`,
  hundredLabel: 'A hundred voters from each group',
  viewsLabel: 'What to show',
  viewTo: year => `Where ${year} votes went`,
  viewFrom: 'Where today’s votes come from',
  groupTo: (g, year) => (g === ABSTAINED ? `100 people who did not vote in ${year}` : `100 ${partyName(g)} voters in ${year}`),
  groupFrom: g => `100 ${partyName(g)} voters today`,
  today: 'Today',
  inYear: year => `In ${year}`,
  twinLabel: 'See all parties in a table',
  twinTo: year => `Out of 100 voters for a party in ${year}, how many would vote for each party today`,
  twinFrom: year => `Out of 100 voters for each party today, how they voted in ${year}`,
  source: (n, houses, from, to) => `estimador.pt, using ${n} polls that ask about the previous vote (${andList(houses, 'and')}), from ${from} to ${to}. We count only those who would vote today. The result lies within the margin 9 times in 10.`,
  howLink: 'How we do it',
  download: 'Download JSON',
  netNote: year => `Votes lost minus votes gained since ${year}, in percentage points of today’s vote.`,
  netCaption: year => `Balance of exchanges between parties since ${year}, in percentage points, with the margin that holds the result 9 in 10 times.`,
  balance: 'Balance',
  pointsHead: 'Points',
  nineInTen: '9 in 10 times',
  historyNote: 'Out of 100 voters for each party who also voted at the next election.',
  historyCaption: 'Voters who stayed and who switched between the three largest parties, out of 100, from one election to the next.',
  period: (a, b) => (b ? `${a} to ${b}` : `${a} to today`),
  placeTitle: (_a, b) => `Exchanges in your municipality in ${b}`,
  placeNote: (a, b, n) => `Balance between ${a} and ${b}, in votes, for the ${n} mainland municipalities.`,
  placeCaption: (a, b) => `Balance of exchanges between the three largest parties and abstention in the municipality, from ${a} to ${b}, in votes.`,
  votesHead: 'Votes',
  howTitle: 'How we estimate it',
  how: year => [
    `The official ${year} result and our estimate for today are two fixed totals. Several polls also ask how people voted in ${year}. Those answers link one total to the other.`,
    'For past elections, the national table combines the polls with the official results of every mainland parish. In each municipality, we then adjust the national links to match the official results of its parishes.',
  ],
  memorySummary: 'When answers hide switching',
  memory: year => `Many people who switched party tell pollsters they had voted for their present party all along. Studies in Germany and the Netherlands that interview the same people twice show this hides between a quarter and a half of switching. We correct for it. Without that correction, more ${year} voters would appear to stay with the same party.`,
  inHundred: 'Out of 100',
  withCorrection: 'With correction',
  withoutCorrection: 'No correction',
  testsSummary: 'How we tested it',
  tests: [
    'The vote is secret, so in Portugal nobody can check who switched. In New Zealand, each voter marks a party and a local MP on the same ballot paper. The official results show the combinations.',
    'We ran the method on seven New Zealand elections, from 2002 to 2020, with simulated polls of 1,350 people. Out of 100 votes, 3 to 4 ended up in the wrong place. Assuming nobody splits the vote gets 20 to 27 wrong.',
    'For past elections, we also use parish results. We ran the same test with polls whose answers hid up to 45% of the switching. Adding results from every polling place cut votes in the wrong place from 4 to 3 in 100, on average.',
  ],
  limitsSummary: 'What we do not know',
  limits: [
    'Only some pollsters publish the vote by previous vote. Each group has few people. That makes margins wide, above all for small parties.',
    'No public study in Portugal measures how many people who switched party say they had voted for their present party all along. We use what was measured in Germany and the Netherlands.',
    'People who did not vote include those who were not yet 18.',
    'Today’s estimate rests on polls alone, because parishes only have results on election days.',
  ],
  methodLink: 'See how the estimate works',
  resumoLink: year => `See who has switched since ${year}`,
};

/** Every fixed sentence of the page, in the reader's language. */
export const transfersCopy = (locale: string): typeof PT => (locale === 'en' ? EN : PT);
