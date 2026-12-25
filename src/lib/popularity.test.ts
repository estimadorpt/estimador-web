import { describe, expect, it } from 'vitest';
import { against, largestMove, popularityProblems, votesPart, yearBefore, type Holder, type Popularity, type VoteRating } from './popularity';
import {
  governmentLede, governmentTitle, leaderParty, leadersLede, leadersMissing, leadersTitle, presidentsTitle, shortName, votesLede, votesTitle,
} from './popularity-copy';

// Every figure here is invented.
const level = (month: string, good: number, w = 4) => ({ month, good, lo: good - w, hi: good + w });
const held = (person: string, party: string | null, start: string, end: string | null, line: Holder['line']): Holder => ({ person, party, start, end, line });
const vote = (date: string, good: number, change: number): VoteRating => ({ date, person: 'Rui Alves', party: 'PS', change, good, lo: good - 5, hi: good + 5 });

const invented = (over: Partial<Popularity> = {}): Popularity => ({
  schema: 1,
  to: '2021-06-30',
  governments: {
    holders: [
      held('Rui Alves', 'PS', '2015-01-01', '2020-01-01', [level('2019-11', 41), level('2019-12', 40)]),
      held('Ana Prata', 'AD', '2020-01-01', null, [level('2020-06', 60), level('2020-12', 50), level('2021-06', 43)]),
    ],
    ratings: [{ date: '2021-06-30', firm: 'x', good: 44 }],
    firms: [{ firm: 'x', ratings: 1 }],
  },
  presidents: {
    holders: [
      held('Rosa Melo', null, '2011-03-09', '2021-03-09', [level('2021-02', 55)]),
      held('João Vale', null, '2021-03-09', null, [level('2021-06', 80)]),
    ],
    ratings: [], firms: [],
  },
  votes: [vote('2015-01-01', 28, -6), vote('2017-01-01', 33, -2), vote('2020-01-01', 52, 3)],
  leaders: [
    { ...level('2021-06', 38), person: 'Ana Prata', party: 'AD', before: 52, ratings: 9 },
    { ...level('2021-06', 41), person: 'Rui Alves', party: 'PS', before: 40, ratings: 9 },
    { ...level('2021-06', 20), person: 'Eva Dias', party: 'BE', before: null, ratings: 4 },
  ],
  ...over,
});

describe('the figures of /eleicoes/popularidade', () => {
  it('takes a sound file and names what is wrong with another', () => {
    expect(popularityProblems(invented())).toEqual([]);
    expect(popularityProblems(invented({ schema: 2 }))).toEqual(['schema 2, not 1']);
    const p = invented();
    p.governments.holders[1].line[2] = { month: '2020-01', good: 70, lo: 40, hi: 60 };
    p.presidents.holders[0].end = null;
    expect(popularityProblems(p)).toEqual([
      'governments: Ana Prata has a level out of its margin or none',
      "governments: Ana Prata's months are out of order",
      'presidents: Rosa Melo has no end',
    ]);
  });

  it('calls two levels apart only when their margins do not touch', () => {
    expect(against(level('', 60), level('', 50))).toBe('above');
    expect(against(level('', 50), level('', 60))).toBe('below');
    expect(against(level('', 57), level('', 50))).toBe('same');
  });

  it('finds the round number between those who lost votes and those who gained', () => {
    expect(votesPart(invented().votes)).toBe(40);
    expect(votesPart([vote('a', 46, -1), vote('b', 49.5, 1)])).toBe(null); // 50 is not between them, 45 neither
    expect(votesPart([vote('a', 43, -1), vote('b', 48, 1)])).toBe(45);
    expect(votesPart([vote('a', 55, -1), vote('b', 48, 1)])).toBe(null);
    expect(votesPart([vote('a', 55, -1)])).toBe(null);
  });

  it('reads the year before and the largest move', () => {
    const [, now] = invented().governments.holders;
    expect(yearBefore(now)?.good).toBe(60);
    expect(largestMove(invented().leaders)?.person).toBe('Ana Prata');
    expect(largestMove(invented().leaders.slice(1))).toBe(null);
  });
});

describe('its sentences', () => {
  it('sets the government in office beside the one before', () => {
    const p = invented();
    expect(governmentTitle(p, 'pt')).toBe('O governo de Prata está tão mal avaliado como o de Alves quando saiu');
    expect(governmentTitle(p, 'en')).toBe('Prata’s government is rated as poorly as Alves’s when it left office');
    p.governments.holders[1].line.push(level('2021-07', 60));
    expect(governmentTitle(p, 'pt')).toBe('O governo de Prata está mais bem avaliado do que o de Alves quando saiu');
    p.governments.holders[1].line.push(level('2021-08', 20));
    expect(governmentTitle(p, 'en')).toBe('Prata’s government is rated worse than Alves’s when it left office');
  });

  it('says the scale once, and the year before when it moved', () => {
    const p = invented();
    expect(governmentLede(p, 'pt')).toBe('Em cada 100 pessoas que fazem uma avaliação positiva ou negativa do governo, 43 avaliam-no positivamente. Há um ano eram 60.');
    p.governments.holders[1].line.push(level('2021-07', 44));
    expect(governmentLede(p, 'en')).toBe('Of every 100 people who rate the government positively or negatively, 44 rate it positively.');
  });

  it('states the rule of the votes only while it holds', () => {
    expect(votesTitle(invented(), 'pt')).toBe('Os governos avaliados abaixo de 40 perderam votos e os restantes ganharam');
    expect(votesLede(invented(), 'pt')).toContain('Avaliação de cada governo na altura da eleição e o que o partido do primeiro-ministro ganhou ou perdeu em votos. São apenas três eleições.');
    expect(votesTitle(invented({ votes: [vote('a', 55, -1), vote('b', 48, 1)] }), 'en')).toBe('Government ratings and votes at the next election');
  });

  it('says which parties of the estimate have no leader on the list', () => {
    const p = invented();
    expect(leadersMissing(p, 'pt')).toBe('O Chega, a IL, o Livre, a CDU e o PAN não aparecem porque há poucas avaliações recentes dos seus líderes.');
    for (const party of ['CH', 'IL', 'CDU', 'PAN']) p.leaders.push({ ...p.leaders[2], party });
    expect(leadersMissing(p, 'pt')).toBe('O Livre não aparece porque há poucas avaliações recentes do seu líder.');
    expect(leadersMissing(p, 'en')).toBe('Livre is not included because there are few recent ratings of its leader.');
    p.leaders.push({ ...p.leaders[2], party: 'L' });
    expect(leadersMissing(p, 'pt')).toBeNull();
    expect(['AD', 'CDS', 'CH'].map(leaderParty)).toEqual(['PSD', 'CDS', 'Chega']);
  });

  it('names the leaders and the Presidents', () => {
    const p = invented();
    expect(leadersTitle(p, 'pt')).toBe('Nenhum destes líderes partidários tem mais avaliações positivas do que negativas');
    expect(leadersLede(p, 'pt')).toBe('Prata teve a maior variação num ano, passando de 52 para 38.');
    p.leaders.push({ ...level('2021-06', 61), person: 'Eva Dias', party: 'BE', before: 60, ratings: 8 });
    expect(leadersTitle(p, 'en')).toBe('Eva Dias is the highest-rated of these party leaders');
    expect(presidentsTitle(p, 'pt')).toBe('Vale tem melhor avaliação do que Melo tinha no fim do mandato');
    expect(shortName('Marcelo Rebelo de Sousa')).toBe('Marcelo');
  });
});
