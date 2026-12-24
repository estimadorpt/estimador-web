import { SIZE_BAND_COPY, type Locale } from '@/lib/population/labels';
import type { SizeBand } from '@/types/population';

type Kind = SizeBand | 'municipality' | 'refused';

/**
 * A parish's size band or a publication status as words, not a chip:
 * "Menos de 500 residentes" in semibold ink, with no fill and no frame. The
 * band (contract 2.0, replacing the A/B/C grade) is a reading guide, so every
 * band reads the same way; `short` gives the compact form ("< 500") where a
 * letter used to sit. The two statuses (a município's figures, a refusal) are
 * words too, so nothing depends on a colour or an icon.
 */
export function QualityBadge({ kind, locale, label, title, short = false, className = '' }: {
  kind: Kind;
  locale: Locale;
  /** Overrides the default word (e.g. "Concelho de Águeda"). */
  label?: string;
  title?: string;
  /** A size band's compact form ("< 500") instead of its full label. */
  short?: boolean;
  className?: string;
}) {
  const word = label
    ?? (kind === 'municipality'
      ? (locale === 'pt' ? 'Números do concelho' : 'Municipality figures')
      : kind === 'refused'
        ? (locale === 'pt' ? 'Não publicado' : 'Not published')
        : SIZE_BAND_COPY[kind][short ? 'short' : 'label'][locale]);
  const tone = kind === 'refused' ? 'text-graphite' : 'text-ink';
  return (
    <span title={title} className={`font-semibold ${tone} ${className}`}>
      {word}
    </span>
  );
}
