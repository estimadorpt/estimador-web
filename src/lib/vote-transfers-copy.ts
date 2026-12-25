/**
 * The words of `/eleicoes/proximas-legislativas/quem-mudou`. The headings and the sentences that
 * carry a figure are rules with a fallback, so they still read right when the estimate moves.
 */
import { aArt, art, Art, deArt, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import { ABSTAINED, clearLosses, drawnParties, hundred, OTHERS, partyNet, pastNet, type VoteFlow, type VoteTransfers } from '@/lib/vote-transfers';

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

/** The group's name inside a sentence's list. */
export function groupInList(group: string, locale: NowcastLocale): string {
  if (group === OTHERS) return locale === 'pt' ? 'outros partidos' : 'other parties';
  if (group === ABSTAINED) return locale === 'pt' ? 'quem não votou' : 'people who did not vote';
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

/** The standfirst: what the other two large parties keep. */
export function transfersLede(file: VoteTransfers, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const [a, b] = drawnParties(file).slice(1).map(party => ({ party, stay: hundred(file.to[party], party)[0].n }));
  return pt
    ? `${Art(a.party)} mantém ${a.stay} em cada 100 dos seus eleitores e ${art(b.party)} mantém ${b.stay}.`
    : `${partyName(a.party)} keeps ${a.stay} in 100 of its voters and ${partyName(b.party)} keeps ${b.stay}.`;
}

/** The heading over the balances: the party that loses most and those it loses to, each beyond its margin. Which of them gains most is not said: the margins overlap. */
export function netTitle(file: VoteTransfers, locale: NowcastLocale): string {
  const year = file.run.previous.slice(0, 4);
  const pt = locale === 'pt';
  const losses = clearLosses(file);
  if (losses.length === 0) return pt ? `As trocas entre partidos desde ${year}` : `Net exchanges between parties since ${year}`;
  return pt
    ? `${Art(losses[0].from)} perde votos ${andList(losses.map(n => toParty(n.to, 'pt')), 'e')}`
    : `${partyName(losses[0].from)} is losing votes to ${andList(losses.map(n => partyName(n.to)), 'and')}`;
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

/** One exchange in a município that is larger than its margin, or that none is. Not "the largest": the margins overlap. */
export function placeSentence(flows: readonly VoteFlow[], locale: NowcastLocale, count: (n: number) => string): string {
  const pt = locale === 'pt';
  const top = [...flows].filter(f => f.votes[1] > 0).sort((a, b) => b.votes[0] - a.votes[0])[0];
  if (!top) return pt ? 'Nenhuma troca ultrapassa a margem neste concelho.' : 'No exchange is larger than its margin in this municipality.';
  const n = count(top.votes[0]);
  if (top.from === ABSTAINED) return pt ? `${Art(top.to)} ganhou cerca de ${n} votos à abstenção.` : `${partyName(top.to)} gained about ${n} votes from abstention.`;
  if (top.to === ABSTAINED) return pt ? `${Art(top.from)} perdeu cerca de ${n} votos para a abstenção.` : `${partyName(top.from)} lost about ${n} votes to abstention.`;
  return pt ? `${Art(top.from)} perdeu cerca de ${n} votos ${toParty(top.to, 'pt')}.` : `${partyName(top.from)} lost about ${n} votes to ${partyName(top.to)}.`;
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
  placeNote: (a: number, b: number, n: number) => `Saldo entre ${a} e ${b}, em votos, nos ${n} concelhos do continente. Nestes saldos, a abstenção inclui pessoas que morreram ou fizeram 18 anos entre as duas eleições.`,
  placeCaption: (a: number, b: number) => `Saldo das trocas entre os três maiores partidos e a abstenção no concelho, de ${a} para ${b}, em votos.`,
  votesHead: 'Votos',
  howTitle: 'Como estimamos',
  how: (year: string) => [
    `O resultado oficial de ${year} e a nossa estimativa de hoje são dois totais fixos. Várias sondagens perguntam também em quem cada pessoa votou em ${year}. Essas respostas ligam um total ao outro.`,
    'Nas eleições passadas usamos o mesmo método, com sondagens a ligar os resultados oficiais das duas eleições. Os resultados das freguesias não alteram a tabela nacional. Em cada concelho, ajustamos as ligações nacionais aos resultados oficiais das suas freguesias.',
  ],
  memorySummary: 'Quando as respostas escondem mudanças',
  memory: (year: string) => `Muitas pessoas que mudaram de partido dizem nas sondagens que já tinham votado no partido de agora. Na Alemanha e nos Países Baixos, estudos que entrevistam as mesmas pessoas duas vezes mostram que isso esconde entre um quarto e metade das mudanças. Corrigimos esse efeito. Sem essa correção, mais eleitores de ${year} pareceriam ficar no mesmo partido.`,
  inHundred: 'Em cada 100',
  withCorrection: 'Com correção',
  withoutCorrection: 'Sem correção',
  testsSummary: 'Como testámos',
  tests: [
    'Inventámos 81 eleições em que sabemos a resposta certa, com sondagens do mesmo tamanho que as de hoje. As margens incluíram a resposta certa cerca de 9 em cada 10 vezes.',
    'Como o voto é secreto, em Portugal ninguém pode verificar quem mudou. Na Nova Zelândia, cada eleitor marca um partido e um deputado local no mesmo boletim. Os resultados oficiais mostram as combinações.',
    'Aplicámos o método a sete eleições na Nova Zelândia, de 2002 a 2020, com oito sondagens simuladas de 1 000 pessoas em cada uma. Em cada 100 votos, 1 a 6 acabaram no sítio errado. Supor que ninguém divide o voto erra em 20 a 27.',
    'O British Election Study perguntou às mesmas pessoas em que partido tinham votado logo após as eleições gerais de 2015, 2017 e 2019. Cada um dos dois pares de eleições tinha cerca de 15 700 pessoas. Metade fez o papel das sondagens e a outra metade serviu de resposta certa. Na metade das sondagens, fizemos 15% a 45% de quem mudou recordar mal o voto anterior.',
    'No teste britânico, cerca de 4 em cada 100 votos acabaram, em média, no lugar errado, e a resposta certa ficou dentro da margem cerca de 9 vezes em 10. Os métodos que também usaram os resultados de cada círculo eleitoral não se saíram melhor do que apenas as sondagens.',
    'Nas sete eleições da Nova Zelândia, o saldo em cada círculo eleitoral entre quaisquer dois dos três maiores partidos ficou dentro da margem 9 vezes em 10.',
  ],
  limitsSummary: 'O que não sabemos',
  limits: (year: string, polls: { n: number; houses: string[]; from: string; to: string }, small: string[], newVoters: number) => [
    `Só algumas empresas de sondagens publicam o voto de hoje por voto anterior. Usamos ${polls.n} sondagens de ${polls.houses.length} empresas. As margens são largas, sobretudo nos partidos pequenos.`,
    ...(small.length > 0 ? [`Juntas, as sondagens entrevistaram menos de 100 pessoas em cada um destes grupos: ${andList(small, 'e')}. Por isso, não mostramos para onde foram as pessoas desses grupos.`] : []),
    [
      ...(polls.houses.includes('Pitagórica') ? ['A Pitagórica publica os indecisos à parte, e deixamo-los de fora.'] : []),
      ...(polls.houses.includes('Aximage') ? ['A Aximage já reparte os indecisos pelos partidos, em parte conforme votaram antes, pelo que as suas tabelas podem exagerar ligeiramente a fidelidade dos eleitores.'] : []),
      'Um partido perde menos do que mostramos se os seus indecisos repetirem o voto ou ficarem em casa.',
    ].join(' '),
    'Em Portugal, nenhum estudo público mede quantas pessoas que mudaram de partido dizem que já tinham votado no partido de agora. Usamos o que se mediu na Alemanha e nos Países Baixos.',
    'Não sabemos que parte das mudanças as sondagens escondem. No teste britânico, se esconderem quase metade, o erro sobe de 3 para 5 em cada 100 votos.',
    `Quem não votou em ${year} inclui pessoas que ainda não tinham 18 anos. Nenhuma sondagem mede bem quantos dos eleitores de hoje não votaram nessas eleições. Assumimos ${newVoters} em cada 100, um valor intermédio entre as duas últimas eleições.`,
    'Todas as tabelas nacionais dependem apenas das sondagens, tanto nas eleições passadas como hoje. Os resultados das freguesias só são usados em cada concelho.',
    `Juntamos sondagens de ${polls.from} a ${polls.to}. Se os eleitores começarem a mudar de voto mais depressa, a estimativa leva tempo a mostrá-lo.`,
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
  placeNote: (a, b, n) => `Balance between ${a} and ${b}, in votes, for the ${n} mainland municipalities. In these balances, abstention includes people who died or turned 18 between the two elections.`,
  placeCaption: (a, b) => `Balance of exchanges between the three largest parties and abstention in the municipality, from ${a} to ${b}, in votes.`,
  votesHead: 'Votes',
  howTitle: 'How we estimate it',
  how: year => [
    `The official ${year} result and our estimate for today are two fixed totals. Several polls also ask how people voted in ${year}. Those answers link one total to the other.`,
    'For past elections we use the same method, with polls linking the official results of both elections. Parish results do not change the national table. In each municipality, we adjust the national links to match the official results of its parishes.',
  ],
  memorySummary: 'When answers hide switching',
  memory: year => `Many people who switched party tell pollsters they had voted for their present party all along. Studies in Germany and the Netherlands that interview the same people twice show this hides between a quarter and a half of switching. We correct for it. Without that correction, more ${year} voters would appear to stay with the same party.`,
  inHundred: 'Out of 100',
  withCorrection: 'With correction',
  withoutCorrection: 'No correction',
  testsSummary: 'How we tested it',
  tests: [
    'We invented 81 elections where the right answer is known, with polls of the same size as today’s. The margins held the right answer about 9 times in 10.',
    'The vote is secret, so in Portugal nobody can check who switched. In New Zealand, each voter marks a party and a local MP on the same ballot paper. The official results show the combinations.',
    'We ran the method on seven New Zealand elections, from 2002 to 2020, with eight simulated polls of 1,000 people in each. Out of 100 votes, 1 to 6 ended up in the wrong place. Assuming nobody splits the vote gets 20 to 27 wrong.',
    'The British Election Study asked the same people which party they had voted for right after the 2015, 2017 and 2019 general elections. Each of the two pairs of elections had about 15,700 people. Half played the part of the polls and the other half were the right answer. In the poll half, we made 15% to 45% of those who had switched misremember their earlier vote.',
    'In the British test, about 4 of every 100 votes ended up in the wrong place on average, and the margins held the right answer about 9 times in 10. Methods that also used each constituency’s results did no better than the polls alone.',
    'In the seven New Zealand elections, the balance in each electorate between any two of the three largest parties stayed inside the margin 9 times in 10.',
  ],
  limitsSummary: 'What we do not know',
  limits: (year, polls, small, newVoters) => [
    `Only some polling firms publish today’s vote by the previous vote. We use ${polls.n} polls from ${polls.houses.length} firms. Margins are wide, above all for small parties.`,
    ...(small.length > 0 ? [`Together, the polls interviewed fewer than 100 people in each of these groups: ${andList(small, 'and')}. So we do not show where the people in those groups went.`] : []),
    [
      ...(polls.houses.includes('Pitagórica') ? ['Pitagórica publishes the undecided separately, and we leave them out.'] : []),
      ...(polls.houses.includes('Aximage') ? ['Aximage already distributes the undecided among the parties, partly by past vote, so its tables can slightly overstate voter loyalty.'] : []),
      'A party loses less than shown if its undecided voters vote for it again or stay at home.',
    ].join(' '),
    'No public study in Portugal measures how many people who switched party say they had voted for their present party all along. We use what was measured in Germany and the Netherlands.',
    'We do not know how much switching the polls hide. In the British test, if they hide nearly half of it, the error grows from 3 to 5 of every 100 votes.',
    `People who did not vote in ${year} include those who were not yet 18. No poll gives a good measure of how many of today’s voters did not vote then. We assume ${newVoters} in every 100, a middle value between the last two elections.`,
    'All the national tables rest on polls alone, for past elections as well as today. Parish results are used only in each municipality.',
    `We combine polls from ${polls.from} to ${polls.to}. If voters start to switch faster, the estimate takes time to show it.`,
  ],
  methodLink: 'See how the estimate works',
  resumoLink: year => `See who has switched since ${year}`,
};

/** Every fixed sentence of the page, in the reader's language. */
export const transfersCopy = (locale: string): typeof PT => (locale === 'en' ? EN : PT);
