import { BandGlyph, NowGlyph, TickGlyph } from './glyphs';

const COPY = {
  pt: {
    full: ['A preto, o que aconteceu.', 'A amarelo, a margem do modelo.', 'Um só traço, sem margem.'],
    short: ['o que aconteceu', 'margem de 90% do modelo', 'estimativa única, sem margem'],
  },
  en: {
    full: ['In black, what happened.', 'In yellow, the model’s margin.', 'Single mark, no margin.'],
    short: ['what happened', '90% model margin', 'single estimate, no margin'],
  },
} as const;

/**
 * The legend of the site's three marks: printed once on the homepage, in the
 * footer, and as a short key under any chart that uses them.
 */
export function ReadingRule({ locale, variant = 'full', marks = ['now', 'band', 'tick'], className = '' }: {
  locale: string;
  variant?: 'full' | 'short';
  marks?: Array<'now' | 'band' | 'tick'>;
  className?: string;
}) {
  const words = COPY[locale === 'en' ? 'en' : 'pt'][variant];
  const items = [
    { key: 'now', glyph: <NowGlyph />, text: words[0] },
    { key: 'band', glyph: <BandGlyph />, text: words[1] },
    { key: 'tick', glyph: <TickGlyph />, text: words[2] },
  ].filter(item => marks.includes(item.key as 'now' | 'band' | 'tick'));
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-[18px] gap-y-1 ${className}`}>
      {items.map(item => (
        <span key={item.key} className="inline-flex items-center gap-[7px] whitespace-nowrap">
          {item.glyph}
          {item.text}
        </span>
      ))}
    </span>
  );
}
