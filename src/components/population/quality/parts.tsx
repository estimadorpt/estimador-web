import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Action } from '@/components/brand/Action';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';

/**
 * A state as a ruled item: its name, then a word in ink (with a tick when it
 * passed), then a line on what it means. Never a chip, never a colour.
 */
export function StatusItem({ tone, label, value, children }: {
  tone: 'pass' | 'caveat';
  label: string;
  value: string;
  children?: ReactNode;
}) {
  return (
    <div className="border-t border-ink pt-2">
      <p className="text-xs text-graphite">{label}</p>
      <p className="mt-1.5 inline-flex items-center gap-1.5 text-base font-semibold text-ink">
        {tone === 'pass' && <Check aria-hidden="true" className="h-4 w-4 shrink-0" />}
        {value}
      </p>
      {children && <div className="mt-2 text-sm leading-relaxed text-graphite">{children}</div>}
    </div>
  );
}

/**
 * A section with a statement as its heading, over an ink rule (an
 * instrument's head); its explicit id keeps the anchors other pages link to.
 */
export function Section({ id, title, lede, children }: { id: string; title: string; lede?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="section-head text-xl text-ink">{title}</h2>
      {lede && <div className="mt-3 max-w-3xl leading-relaxed text-graphite">{lede}</div>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** What a trust page shows when its release file is missing: no number, a next step. */
export function PopulationUnavailable({ locale }: { locale: string }) {
  const pt = locale === 'pt';
  return (
    <div className="flex flex-col gap-6 border-t border-ink pt-4 md:flex-row md:items-start">
      <EmptyStateMark />
      <div className="min-w-0 flex-1">
        <h2 className="text-lg text-ink">{pt ? 'Os ficheiros desta versão não estão disponíveis' : 'This release’s files are not available'}</h2>
        <p className="mt-3 max-w-xl leading-relaxed text-graphite">
          {pt
            ? 'Não foi possível ler os ficheiros desta versão. Tenta mais tarde ou consulta a ficha do modelo no repositório público.'
            : 'We could not read this release’s files. Try again later or read the model card in the public repository.'}
        </p>
        <div className="mt-6"><Action href="/populacao" locale={locale} arrow>{pt ? 'Voltar à população sintética' : 'Back to synthetic population'}</Action></div>
      </div>
    </div>
  );
}
