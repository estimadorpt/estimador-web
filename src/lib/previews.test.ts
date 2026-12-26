import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { articleImage, sitePreview } from '../../scripts/lib/images/previews.mts';
import * as draw from '../../scripts/lib/images/preview-drawings.mts';
import { PREVIEW, render, sidePreview, widePreview } from '../../scripts/lib/images/canvas.mts';
import { createPageMetadata, metaLengthIssues } from './metadata';
import { PREVIEW_SIZE, resolvePreview, siteImage, type PreviewManifest } from './previews';
import { clubHeadline, gameHeadline, gaveWords } from './preview-words';

const entry = (file: string) => ({ file: `og/pt/${file}.png`, version: 'aaaa1111', alt: `O que ${file} mostra` });
const manifest: PreviewManifest = { pt: { '/': entry('home'), '/desporto/liga': entry('liga'), '/desporto/liga/porto': entry('porto'), '/populacao': entry('populacao') } };
const at = (route: string, locale = 'pt') => resolvePreview(manifest, locale, route).path;

describe('which image a page takes', () => {
  it('its own, with the version in the address and the words that describe it', () => {
    expect(resolvePreview(manifest, 'pt', '/desporto/liga/porto/')).toEqual({ path: '/og/pt/porto.png?v=aaaa1111', alt: 'O que porto mostra' });
    expect(at('/')).toBe('/og/pt/home.png?v=aaaa1111');
    expect(at('desporto/liga')).toBe('/og/pt/liga.png?v=aaaa1111');
  });

  it('else the nearest section above it, by whole segments', () => {
    for (const route of ['/desporto/liga/dados', '/desporto/liga/jogo/a-b']) expect(at(route), route).toBe('/og/pt/liga.png?v=aaaa1111');
    expect(at('/populacao/freguesia/_')).toBe('/og/pt/populacao.png?v=aaaa1111');
  });

  it('else the site’s: no section above it, another section’s name, an archived season, the invented miniature, another language', () => {
    for (const route of ['/sobre', '/desporto/liga2', '/desporto/liga/2025-26', '/populacao/miniatura', '/artigos/uma-nota']) expect(at(route), route).toBe('/brand/preview-pt.png');
    expect(at('/desporto/liga', 'en')).toBe('/brand/preview-en.png');
    expect(resolvePreview(null, 'pt', '/desporto/liga')).toEqual(siteImage('pt'));
  });

  it('gives a page the image, its real size and its alt', () => {
    const [image] = createPageMetadata({ locale: 'pt', path: '/sobre', title: 'x', description: 'y' }).openGraph!.images as Array<{ url: string; width: number; height: number; alt: string }>;
    expect(image).toEqual({ url: 'https://estimador.pt/brand/preview-pt.png', ...PREVIEW_SIZE, alt: siteImage('pt').alt });
  });

  it('has the site’s own images committed, at the size the pages declare', () => {
    expect({ width: PREVIEW.width, height: PREVIEW.height }).toEqual(PREVIEW_SIZE);
    for (const locale of ['pt', 'en']) {
      const png = fs.readFileSync(path.join(process.cwd(), 'public', siteImage(locale).path));
      expect({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) }).toEqual(PREVIEW_SIZE);
    }
  });
});

describe('the words made for a preview', () => {
  it('a club: the title when it can win it, else going down, else its likeliest place', () => {
    const places = Array.from({ length: 18 }, (_, i) => (i === 6 ? 0.3 : 0.7 / 17));
    expect(clubHeadline('Benfica', { p_champion: 0.29, p_relegation: 0 }, places, 'pt')).toBe('O Benfica tem 29% de hipóteses de ser campeão');
    expect(clubHeadline('Estoril', { p_champion: 0, p_relegation: 0.29 }, places, 'pt')).toBe('O Estoril tem 29% de risco de descer');
    expect(clubHeadline('Arouca', { p_champion: 0, p_relegation: 0.001 }, places, 'pt')).toBe('O 7.º lugar é o mais provável para o Arouca');
    expect(clubHeadline('Arouca', { p_champion: 0, p_relegation: 0.001 }, places, 'en')).toMatch(/7th/);
    expect(clubHeadline('Porto', { p_champion: 0.84, p_relegation: 0 }, places, 'en')).toBe('Porto have an 84% chance of winning the title');
    expect(clubHeadline('Porto', { p_champion: 0.66, p_relegation: 0 }, places, 'en')).toBe('Porto have a 66% chance of winning the title');
  });

  it('a game: the favourite, or none when they are level', () => {
    expect(gameHeadline('Estoril', 'Maritimo', [0.55, 0.24, 0.21], 'pt')).toBe('O Estoril tem 55% de hipóteses de ganhar ao Marítimo');
    expect(gameHeadline('Benfica', 'Sporting', [0.39, 0.25, 0.37], 'pt')).toBe('Benfica e Sporting têm quase as mesmas hipóteses de ganhar');
  });

  it('a game that was played: what we gave to what happened', () => {
    expect(gaveWords('Arouca', 'Porto', { home_goals: 1, away_goals: 2 }, [0.1, 0.2, 0.7], 'pt')).toBe('Dávamos 70% à vitória do Porto');
    expect(gaveWords('Arouca', 'Porto', { home_goals: 1, away_goals: 1 }, [0.1, 0.2, 0.7], 'pt')).toBe('Dávamos 20% ao empate');
  });
});

describe('the drawings', () => {
  const [red, blue] = ['#cc0000', '#0033aa'];
  const drawings: Record<string, (box: Parameters<typeof draw.oneOut>[0]) => string> = {
    figures: box => draw.figures([{ name: 'Um nome comprido', value: '4 149 096', note: '−27 que em 2025', color: red }, { name: 'B', value: '7', color: blue }], box),
    key: box => draw.key(Array.from({ length: 20 }, (_, i) => ({ name: `Partido ${i}`, color: red, value: i })), box),
    bandScale: box => draw.bandScale(['menos de 45%', '45 a 50%', '50% ou mais'], () => red, box),
    lines: box => draw.lines([{ name: 'Porto', color: blue, end: '>99%', points: [[0, 0.2], [1, 0.99]] }, { name: 'Sporting', color: red, end: '<0,1%', points: [[0, 0.8], [1, 0.0001]] }, { name: '', tag: 'Antes', color: red, end: '', points: [[0, 0.5], [0.5, 0.4]] }], { max: 1, ticks: [[0, ''], [0.5, '50%']], from: 'antes', to: 'agora' }, box),
    tallies: box => draw.tallies([{ name: 'Legislativas', inside: [true, false, true] }, { name: 'Outra', inside: [true] }], box),
    sumBars: box => draw.sumBars([{ name: 'A e B', parts: [{ color: red, value: 74 }, { color: blue, value: 64 }] }], 116, 150, box),
    hemicycle: box => draw.hemicycle([{ color: red, count: 120 }, { color: blue, count: 110 }], '2025', box),
    seatMap: box => draw.seatMap([{ name: 'Faro', seats: [{ color: red, open: false }, { color: blue, open: true }] }], box),
    bands: box => draw.bands([{ name: 'A', lo: 40, md: 50, hi: 60, result: 70, value: '70' }], 80, box),
    places: box => draw.places(Array.from({ length: 18 }, (_, i) => (i === 16 ? 0.4 : 0.6 / 17)), red, n => `${n}.º`, box),
    threeWay: box => draw.threeWay([0.98, 0.015, 0.005], ['Porto', 'Empate', 'Arouca'], ['98%', '1,5%', '0,5%'], box, 2),
    ranking: box => draw.ranking([{ name: 'Alguém', note: 'Porto', value: '+0,48', p: 0.48, color: blue }], 0.5, box),
    coupon: box => draw.coupon([{ label: 'Benfica – Sporting', pick: 1 }], box),
    regionMap: box => draw.regionMap([{ code: 'a', lat: 38.7, lon: -9.1, region: 'x' }, { code: 'b', lat: 38.8, lon: -9.2, region: 'x' }] as never, box),
    grid: box => draw.grid([{ name: 'Curso superior', cells: [[red], [red, blue]] }], ['18–24', '65 ou mais'], box),
    oneOut: draw.oneOut,
  };

  it.each(Object.entries(drawings))('%s stays inside the image, in numbers', (_, drawing) => {
    for (const image of [widePreview({ title: 'Um título de duas linhas que ocupa a largura toda da imagem', foot: 'A fonte', draw: drawing }), sidePreview({ title: 'Um título ao lado', draw: drawing })]) {
      expect(image.svg).not.toMatch(/NaN|undefined|Infinity/);
      const png = render(image);
      expect({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) }).toEqual(PREVIEW_SIZE);
    }
  });

  it('fits an article’s title however long it is', () => {
    expect(render(articleImage('Uma palavra', 'Nota, 1 jan. 2027')).length).toBeGreaterThan(1000);
    expect(render(articleImage('Um título muito comprido sobre as regras da habitação que mudam a meio dos projetos e o que isso quer dizer para quem constrói em cada concelho do país', 'Explicador')).length).toBeGreaterThan(1000);
    expect(sitePreview('en').title).toBe(siteImage('en').alt);
  });
});

describe('title and description length', () => {
  it('flags what search results truncate', () => {
    expect(metaLengthIssues('Quem vive em cada freguesia? | estimador.pt', 'Curta.')).toEqual([]);
    const issues = metaLengthIssues('x'.repeat(71), 'y'.repeat(161));
    expect(issues).toHaveLength(2);
    expect(issues[0]).toContain('71');
    expect(issues[1]).toContain('161');
  });
});
