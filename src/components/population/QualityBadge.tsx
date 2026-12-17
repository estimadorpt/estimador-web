import { Building2, CircleSlash } from 'lucide-react';
import { SIZE_BAND_COPY, type Locale } from '@/lib/population/labels';
import type { SizeBand } from '@/types/population';

type Kind = SizeBand | 'municipality' | 'refused';

/**
 * A parish's size band or a publication status as words, not a chip:
 * "Menos de 500 residentes" in semibold ink, with no fill and no frame. The
 * band (contract 2.0, replacing the A/B/C grade) is a reading guide, so every
 * band reads the same way; `short` gives the compact form ("< 500") where a
 * letter used to sit. The two statuses (a município's figures, a refusal) keep
 * an icon beside the word, so colour never carries them alone.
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
      ? (locale === 'pt' ? 'Valores do concelho' : 'Municipality figures')
      : kind === 'refused'
        ? (locale === 'pt' ? 'Não publicado' : 'Not published')
        : SIZE_BAND_COPY[kind][short ? 'short' : 'label'][locale]);
  const Icon = kind === 'municipality' ? Building2 : kind === 'refused' ? CircleSlash : null;
  // A município's figures are a caveat: the caveat colour, as text (700 on white).
  const tone = kind === 'municipality' ? 'text-amber-700' : kind === 'refused' ? 'text-graphite' : 'text-ink';
  return (
    <span title={title} className={`inline-flex items-center gap-1.5 font-semibold ${tone} ${className}`}>
      {Icon && <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
      {word}
    </span>
  );
}
