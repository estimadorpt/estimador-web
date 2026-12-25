import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { addedUpLine, beyondPeople, chances, chartParties, headText, historyTitle, municipalityLede, municipalityTitle, parishesTitle, wonWords } from './copy';
import { districtTitle, inPlace, InPlace, listedName, WITH_ARTICLE } from './in-place';
import type { MunicipalityIndex, ParishVote } from './types';

const race = (r: Record<string, number>) => Object.entries(r).map(([party, p]) => ({ party, p }));
const viana = { name: 'Viana do Castelo', district: 'Viana do Castelo' };
const porto = { name: 'Porto', district: 'Porto' };

describe('the place in a sentence', () => {
  it('takes the article Portuguese gives it, and none in English', () => {
    expect(inPlace('Beja', 'Beja', 'pt')).toBe('em Beja');
    expect(inPlace('Porto', 'Porto', 'pt')).toBe('no Porto');
    expect(inPlace('Maia', 'Porto', 'pt')).toBe('na Maia');
    expect(InPlace('Caldas da Rainha', 'Leiria', 'pt')).toBe('Nas Caldas da Rainha');
    expect(InPlace('Porto', 'Porto', 'en')).toBe('In Porto');
  });
  it('tells the two Lagoas apart', () => {
    expect(inPlace('Lagoa', 'Faro', 'pt')).toBe('em Lagoa');
    expect(inPlace('Lagoa', 'Açores', 'pt')).toBe('na Lagoa');
    expect(listedName('Lagoa', 'Açores', 'en')).toBe('Lagoa (Azores)');
    expect(listedName('Lagos', 'Faro', 'pt')).toBe('Lagos');
  });
  it('gives a district only to names two places share', () => {
    const { places } = JSON.parse(readFileSync('public/data/elections/municipalities/index.json', 'utf8')) as MunicipalityIndex;
    const listed = places.map(([, name, , district]) => listedName(name, district, 'pt'));
    expect(new Set(listed).size).toBe(places.length);
    expect(listed.filter(name => name.endsWith(')'))).toHaveLength(places.length - new Set(places.map(p => p[1])).size + 1);
  });
  it('says where a place is', () => {
    expect(districtTitle('0901', 'Guarda', 'pt')).toBe('Distrito da Guarda');
    expect(districtTitle('1106', 'Lisboa', 'en')).toBe('Lisbon district');
    expect(districtTitle('4201', 'Açores', 'pt')).toBe('Região Autónoma dos Açores');
  });
  it('gives no name two articles', () => {
    expect(new Set(Object.values(WITH_ARTICLE))).toEqual(new Set(['no', 'na', 'nos', 'nas']));
    expect(Object.keys(WITH_ARTICLE)).toHaveLength(24 + 32 + 1 + 4);
  });
});

describe('the title', () => {
  it('says how open the race is', () => {
    expect(municipalityTitle(viana, race({ PS: 0.42, CH: 0.35, AD: 0.23 }), 'pt')).toBe('Em Viana do Castelo, três partidos podem ficar em primeiro');
    expect(municipalityTitle(porto, race({ PS: 0.55, AD: 0.42, CH: 0.03 }), 'pt')).toBe('No Porto, o PS e a AD disputam o primeiro lugar');
    expect(municipalityTitle(viana, race({ AD: 0.72, CH: 0.16, PS: 0.12 }), 'pt')).toBe('Em Viana do Castelo, a AD é favorita');
    expect(municipalityTitle(viana, race({ CH: 0.98, PS: 0.02 }), 'pt')).toBe('Em Viana do Castelo, o Chega ficaria em primeiro');
    expect(municipalityTitle(porto, race({ PS: 0.55, AD: 0.42, CH: 0.03 }), 'en')).toBe('In Porto, PS and AD compete for first place');
  });
  it('names another list by its own name', () => {
    const got = chances({ share: [], low: [], high: [], first: { CH: 0.43, OTH: 0.36, AD: 0.21 } }, 'JPP');
    expect(got.map(r => r.party)).toEqual(['CH', 'JPP', 'AD']);
  });
});

describe('the standfirst', () => {
  it('counts out of a hundred, rounded as the table under it prints them', () => {
    const r = race({ PS: 0.424, CH: 0.354, AD: 0.222 });
    expect(municipalityLede(r, { year: '2025', first: 'AD', share: 347 }, 'pt'))
      .toBe('Se as legislativas fossem hoje, o PS ficaria em primeiro em 42 de cada 100 resultados possíveis, o Chega em 35 e a AD em 22. Em 2025 ganhou a AD, com 35%.');
  });
  it('says almost every result when there is no race', () => {
    expect(municipalityLede(race({ CH: 0.996, PS: 0.004 }), { year: '2025', first: 'CH', share: 432 }, 'en'))
      .toBe('If the election were held today, Chega would come first in almost every possible result. Chega won in 2025, with 43%.');
  });
});

describe('the last winner', () => {
  it('is one list, or the two that tied', () => {
    expect(wonWords({ year: '2025', first: 'CH', share: 372 }, 'pt', ' dos votos')).toBe('Em 2025 ganhou o Chega, com 37% dos votos');
    expect(wonWords({ year: '2025', first: 'AD=PS', share: 372 }, 'pt', ' dos votos')).toBe('Em 2025 empataram a AD e o PS, com 37% dos votos cada um');
    expect(wonWords({ year: '2025', first: 'AD=PS', share: 372 }, 'en')).toBe('AD and PS tied in 2025, with 37% each');
  });
});

describe('the history', () => {
  const country = { 2009: 'PS', 2011: 'AD', 2015: 'AD', 2019: 'PS', 2022: 'PS', 2024: 'AD', 2025: 'AD' };
  const won = (list: string) => Object.fromEntries(Object.keys(country).map((y, i) => [y, list.split(' ')[i]]));
  it('names a stronghold, a bellwether, a first time and a mixed record', () => {
    expect(historyTitle(won('AD AD AD AD AD AD AD'), country, 'pt')).toBe('Desde 2009, o PSD ganhou sempre aqui, com ou sem o CDS');
    expect(historyTitle(won('PS PS PS PS PS PS PS'), country, 'pt')).toBe('Desde 2009, o PS ganhou sempre aqui');
    expect(historyTitle({ ...country }, country, 'pt')).toBe('Desde 2009, quem ganhou aqui ganhou sempre no país');
    expect(historyTitle(won('CDU CDU PS PS PS PS CH'), country, 'pt')).toBe('Em 2025, o Chega ganhou aqui pela primeira vez');
    expect(historyTitle(won('PS PS PS PS PS PS AD'), country, 'pt')).toBe('Em 2025, a AD ganhou aqui, depois de seis vitórias seguidas do PS');
    expect(historyTitle(won('PS PS CDU PS PS PS AD'), country, 'pt')).toBe('Em 2025, a AD ganhou aqui pela primeira vez em sete eleições');
    expect(historyTitle(won('AD AD AD PS PS AD AD'), country, 'pt')).toBe('Desde 2009, a AD ganhou aqui cinco vezes e o PS duas');
    expect(historyTitle(won('PS AD PS PS PS CH CH'), country, 'en')).toBe('Since 2009, PS has won here four times, Chega twice and AD once');
  });
  it('counts a tie as nobody’s win', () => {
    expect(historyTitle(won('PS AD=PS PS PS PS PS PS'), country, 'pt')).toBe('Desde 2009, o PS ganhou aqui seis vezes, com um empate em 2011');
    expect(historyTitle(won('AD=PS AD AD PS PS AD PS'), country, 'en')).toBe('Since 2009, AD has won here three times and PS three times, with a tie in 2009');
    expect(historyTitle(won('PS AD AD PS PS AD AD=PS'), country, 'pt')).toBe('Desde 2009, o PS ganhou aqui três vezes e a AD três, com um empate em 2025');
  });
  it('explains the years when PSD and CDS add up to more than the list that won', () => {
    const vote = (first: string, ad: number, ps: number) => ({ votes: 1, roll: 1, first, share: [ad, ps] });
    const history = { 2009: vote('PS', 390, 380), 2011: vote('AD=PS', 450, 400), 2015: vote('AD', 420, 380), 2019: vote('PS', 350, 400) };
    expect(addedUpLine({ history }, ['AD', 'PS'], 'pt')).toBe('Em 2009 e 2011, PSD e CDS concorreram separados e, somados, tiveram mais votos do que quem ficou em primeiro.');
    expect(addedUpLine({ history: { 2015: history[2015], 2019: history[2019] } }, ['AD', 'PS'], 'pt')).toBeNull();
  });
});

describe('the parishes', () => {
  const p = (first: string): ParishVote => ['000000', 'X', 10, [], first];
  it('counts who won them', () => {
    expect(parishesTitle([p('AD'), p('AD'), p('CH')], 'pt')).toBe('A AD ganhou em 2 das 3 freguesias, o Chega em 1');
    expect(parishesTitle([p('PS'), p('PS')], 'pt')).toBe('O PS ganhou nas duas freguesias');
    expect(parishesTitle([p('PS'), p('PS'), p('PS')], 'pt')).toBe('O PS ganhou em todas as 3 freguesias');
    expect(parishesTitle([p('CH'), p('PS')], 'pt')).toBe('O Chega ganhou numa das duas freguesias e o PS na outra');
    expect(parishesTitle([p('PS'), p('PS'), p('AD=PS')], 'pt')).toBe('O PS ganhou em 2 das 3 freguesias, com um empate');
    expect(parishesTitle([p('CH'), p('CH'), p('PS'), p('PS=CH'), p('CH=CDU')], 'en')).toBe('Chega won in 2 of the 5 parishes, PS in 1, with 2 ties');
  });
});

describe('the vote against the inhabitants', () => {
  it('keeps the largest gaps and stays quiet about small ones', () => {
    expect(beyondPeople({ AD: -45, PS: 5, CH: 19, IL: -2 }, 'pt')).toBe('AD 4,5 pontos abaixo, Chega 1,9 acima');
    expect(beyondPeople({ AD: 3, PS: -9 }, 'pt')).toBeNull();
  });
});

describe('the chart and the head', () => {
  it('draws whoever was first or second once, and today’s three', () => {
    const lists = ['AD', 'PS', 'CH', 'IL', 'L', 'CDU', 'BE', 'PAN', 'OTH', 'BN'];
    const vote = (share: number[]) => ({ votes: 1, roll: 1, first: 'PS', share });
    const history = { 2009: vote([200, 300, 0, 0, 0, 400, 50, 0, 20, 30]), 2025: vote([210, 280, 320, 30, 20, 90, 20, 10, 10, 10]) };
    expect(chartParties({ history }, lists)).toEqual(['CH', 'PS', 'AD', 'CDU']);
    const other = { name: 'LISTA', past: { 2009: 0, 2025: 290 }, parishes: {}, country: 1 };
    expect(chartParties({ history, other }, lists)).toEqual(['CH', 'LISTA', 'PS', 'CDU']);
  });
  it('keeps the document title and description short for the longest names', () => {
    const longest = { name: 'Vila Real de Santo António', district: 'Faro' };
    for (const lang of ['pt', 'en'] as const) {
      expect(`${headText(longest, lang).title} | estimador.pt`.length).toBeLessThanOrEqual(70);
      expect(headText(longest, lang).description.length).toBeLessThanOrEqual(160);
    }
    expect(headText({ name: 'Lagoa', district: 'Faro' }, 'en').title).toBe('Next parliamentary election in Lagoa (Faro)');
  });
});
