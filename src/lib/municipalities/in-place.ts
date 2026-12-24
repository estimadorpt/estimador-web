/**
 * "em Viana do Castelo", "no Porto", "na Maia": the municipalities whose name takes an article in
 * Portuguese. Every other one is "em". Calheta and Lagoa are told apart by their district: Lagoa in
 * the Algarve takes none, Lagoa in the Azores does.
 */
const NO = ['Alandroal', 'Barreiro', 'Bombarral', 'Cadaval', 'Carregal do Sal', 'Cartaxo', 'Corvo', 'Crato', 'Entroncamento', 'Funchal', 'Fundão', 'Gavião', 'Marco de Canaveses', 'Montijo', 'Nordeste', 'Peso da Régua', 'Porto', 'Porto Moniz', 'Porto Santo', 'Redondo', 'Sabugal', 'Sardoal', 'Sátão', 'Seixal'];
const NA = ['Amadora', 'Azambuja', 'Batalha', 'Calheta', 'Chamusca', 'Covilhã', 'Figueira da Foz', 'Golegã', 'Guarda', 'Horta', 'Lourinhã', 'Lousã', 'Madalena', 'Maia', 'Marinha Grande', 'Mealhada', 'Mêda', 'Moita', 'Murtosa', 'Nazaré', 'Pampilhosa da Serra', 'Ponta do Sol', 'Póvoa de Lanhoso', 'Póvoa de Varzim', 'Povoação', 'Praia da Vitória', 'Ribeira Brava', 'Ribeira Grande', 'Sertã', 'Trofa', 'Vidigueira'];
const NOS = ['Arcos de Valdevez'];
const NAS = ['Caldas da Rainha', 'Lajes das Flores', 'Lajes do Pico', 'Velas'];

export const WITH_ARTICLE: Readonly<Record<string, string>> = Object.fromEntries([
  ...NO.map(n => [n, 'no'] as const),
  ...NA.map(n => [n, 'na'] as const),
  ...NOS.map(n => [n, 'nos'] as const),
  ...NAS.map(n => [n, 'nas'] as const),
]);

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
