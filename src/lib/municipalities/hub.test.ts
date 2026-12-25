import { describe, expect, it } from 'vitest';
import { bellwetherText, hubLede, hubRows, hubTitle } from './hub';
import type { MunicipalitiesEstimate, MunicipalityFile, MunicipalityIndex } from './types';

// Invented places: no name, share or winner here is a real one.
const LISTS = ['AD', 'PS', 'CH', 'IL', 'L', 'CDU', 'BE', 'PAN', 'OTH', 'BN'];
const index: MunicipalityIndex = {
  schema: 1, elections: { 2022: '2022-01-30', 2025: '2025-05-18' }, lists: LISTS, country: {}, first: { 2022: 'PS', 2025: 'AD' },
  places: [['0101', 'Vila Um', 'vila-um', 'Norte'], ['0202', 'Vila Dois', 'vila-dois', 'Sul'], ['3101', 'Vila Três', 'vila-tres', 'Ilha']],
};
const vote = (first: string, votes: number, share: number[] = [400, 300, 200, 0, 0, 0, 0, 0, 0, 0]) => ({ votes, roll: votes * 2, first, share });
const place = (code: string, name: string, before: string, last: string, votes: number, other?: MunicipalityFile['other']) => ({
  code, name, district: 'X', history: { 2022: vote(before, votes), 2025: vote(last, votes) }, parishes: [], alike: [], beyond_people: {},
  schema: 1, turnout: { roll: 0.6, residents: 0.7, extra: 0.1 }, ...(other ? { other } : {}),
}) as MunicipalityFile;
const files = [
  place('0101', 'Vila Um', 'PS', 'AD', 900),
  place('0202', 'Vila Dois', 'AD', 'AD', 5000),
  place('3101', 'Vila Três', 'AD', 'LISTA', 300, { name: 'LISTA', past: { 2022: 0, 2025: 450 }, parishes: {}, country: 2 }),
];
const now = (first: Record<string, number>) => ({ share: [], low: [], high: [], first });
const estimate = {
  run: { id: 'x', as_of: '2027-01-01', last_poll: '2026-12-30' }, schema: 1, lists: LISTS, draws: 10, country: { share: [], low: [], high: [] }, firsts: {},
  places: { '0101': now({ PS: 0.55, AD: 0.45 }), '0202': now({ AD: 0.8, PS: 0.2 }), '3101': now({ OTH: 0.7, AD: 0.3 }) },
} as MunicipalitiesEstimate;

describe('the page of all municipalities', () => {
  const rows = hubRows(index, files, estimate, 'pt');

  it('lists the most votes first, with who won and who is ahead', () => {
    expect(rows.map(r => r.name)).toEqual(['Vila Dois', 'Vila Um', 'Vila Três']);
    expect(rows[0].before).toEqual({ party: 'AD', share: 40 });
    expect(rows[1].now).toEqual({ party: 'PS', p: 0.55, favourite: false });
  });
  it('names a list outside the eight by its own name', () => {
    expect(rows[2].before).toEqual({ party: 'LISTA', share: 45 });
    expect(rows[2].now?.party).toBe('LISTA');
  });
  it('tells two places of one name apart by their district', () => {
    const lagoa = { ...files[0], name: 'Lagoa', district: 'Açores' };
    expect(hubRows(index, [lagoa], null, 'pt')[0].name).toBe('Lagoa (Açores)');
    expect(hubRows(index, [lagoa], null, 'en')[0].name).toBe('Lagoa (Azores)');
  });
  it('gives a tie to nobody', () => {
    const tied = place('0101', 'Vila Um', 'PS', 'AD=PS', 900);
    const got = hubRows(index, [tied, files[1]], null, 'pt');
    expect(got.find(r => r.code === '0101')?.before).toEqual({ party: 'AD=PS', share: 40 });
    expect(hubTitle(got, '2025', 'pt')).toBe('A AD ganhou em 1 dos 2 concelhos em 2025');
  });
  it('says what changed since the last election', () => {
    expect(hubTitle(rows, '2025', 'pt')).toBe('A AD ganhou em 2 concelhos em 2025. Hoje está à frente em 1');
    expect(hubLede(rows, 'pt')).toContain('Se as legislativas fossem hoje, a AD ficaria à frente em 1 dos 3 concelhos, o PS em 1 e o LISTA em 1. Em 1, a disputa está em aberto.');
  });
  it('marks the places that always picked the winner', () => {
    expect(rows.filter(r => r.bellwether).map(r => r.name)).toEqual(['Vila Um']);
    expect(bellwetherText(rows, '2022', 'pt')).toBeNull();
    const more = rows.map(r => ({ ...r, bellwether: r.code !== '3101' }));
    expect(bellwetherText(more, '2022', 'pt')).toEqual({
      title: 'Há 2 concelhos que votaram sempre em quem ganhou no país desde 2022',
      text: 'Nesses 2 concelhos, hoje a AD está à frente em 1 e o PS em 1.',
    });
  });
  it('still reads without an estimate', () => {
    const bare = hubRows(index, files, null, 'pt');
    expect(hubTitle(bare, '2025', 'pt')).toBe('A AD ganhou em 2 dos 3 concelhos em 2025');
    expect(hubLede(bare, 'pt')).toBe('Como votou cada concelho desde 2009 e o resultado em cada freguesia.');
  });
});
