/**
 * "em Viana do Castelo", "no Porto", "na Maia": the municipalities whose name takes an article in
 * Portuguese. Every other one is "em". The two called Lagoa are told apart by their district: the one
 * in the Algarve takes none, the one in the Azores does.
 */
import { regionOfCode, regionTitle } from '@/lib/population/places';
import { circleName } from '@/lib/simulator/circle-names';

const NO = ['Alandroal', 'Barreiro', 'Bombarral', 'Cadaval', 'Carregal do Sal', 'Cartaxo', 'Corvo', 'Crato', 'Entroncamento', 'Funchal', 'Fundão', 'Gavião', 'Marco de Canaveses', 'Montijo', 'Nordeste', 'Peso da Régua', 'Porto', 'Porto Moniz', 'Porto Santo', 'Redondo', 'Sabugal', 'Sardoal', 'Sátão', 'Seixal'];
const NA = ['Amadora', 'Azambuja', 'Batalha', 'Calheta', 'Calheta de São Jorge', 'Chamusca', 'Covilhã', 'Figueira da Foz', 'Golegã', 'Guarda', 'Horta', 'Lourinhã', 'Lousã', 'Madalena', 'Maia', 'Marinha Grande', 'Mealhada', 'Mêda', 'Moita', 'Murtosa', 'Nazaré', 'Pampilhosa da Serra', 'Ponta do Sol', 'Póvoa de Lanhoso', 'Póvoa de Varzim', 'Povoação', 'Praia da Vitória', 'Ribeira Brava', 'Ribeira Grande', 'Sertã', 'Trofa', 'Vidigueira'];
const NOS = ['Arcos de Valdevez'];
const NAS = ['Caldas da Rainha', 'Lajes das Flores', 'Lajes do Pico', 'Velas'];

export const WITH_ARTICLE: Readonly<Record<string, string>> = Object.fromEntries([
  ...NO.map(n => [n, 'no'] as const),
  ...NA.map(n => [n, 'na'] as const),
  ...NOS.map(n => [n, 'nos'] as const),
  ...NAS.map(n => [n, 'nas'] as const),
]);

/** The names two municipalities share: in a list, and in a page's title, they say their district. */
const TWICE: ReadonlySet<string> = new Set(['Lagoa']);

const its = (district: string, locale: string) => (locale === 'en' ? circleName(district, 'en') : district);
const which = (name: string, district: string, locale: string) => (TWICE.has(name) ? ` (${its(district, locale)})` : '');

/** A municipality's name where nothing else says its district: "Beja", "Lagoa (Açores)". */
export const listedName = (name: string, district: string, locale: string): string => `${name}${which(name, district, locale)}`;

/** The same in a sentence of its own: "em Beja", "na Lagoa (Açores)", "in Lagoa (Azores)". */
export const inListedPlace = (name: string, district: string, locale: string): string => `${inPlace(name, district, locale)}${which(name, district, locale)}`;

/** Where a municipality is: "Distrito da Guarda", "Região Autónoma dos Açores", "Lisbon district". */
export function districtTitle(code: string, district: string, locale: string): string {
  return regionTitle(regionOfCode(code), its(district, locale), locale === 'en' ? 'en' : 'pt');
}

/** "em Beja", "no Porto", "na Lagoa" (Açores), "in Porto". */
export function inPlace(name: string, district: string, locale: string): string {
  if (locale === 'en') return `in ${name}`;
  if (name === 'Lagoa') return district === 'Açores' ? 'na Lagoa' : 'em Lagoa';
  return `${WITH_ARTICLE[name] ?? 'em'} ${name}`;
}

/** The same at the start of a sentence: "Em Beja", "No Porto", "In Porto". */
export function InPlace(name: string, district: string, locale: string): string {
  const text = inPlace(name, district, locale);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
