import type { ReactNode } from 'react';
import type { MDXComponents } from 'mdx/types';
import { Callout } from '@/components/mdx/Callout';
import { Link } from '@/i18n/routing';
import { POPULATION_DOWNLOADS, POPULATION_ROUTES } from '@/lib/config/population';
import { RECIPE_COPY, type Locale } from '@/lib/population/labels';
import type { PopulationMeta, PopulationReleaseInfo } from '@/types/population';
import { FIELD_LABEL, KIND_LABEL, fieldRows } from './fields';
import { SHORT_ATTRIBUTION } from '@/lib/population/cite';
import { REPLACED, generatedGap, newQuestions } from './copy';

import { headingSlug, methodologyFieldAnchor } from './anchors';

/**
 * The data-bound pieces of the methodology MDX. Every quotation that must stay
 * verbatim (the short attribution, the release's gap to INE's count) is
 * rendered from its source rather than retyped in the prose.
 */
export function methodologyBlocks({ locale, meta, release, ineResidents = null }: {
  locale: Locale;
  meta: PopulationMeta;
  release: PopulationReleaseInfo;
  /** INE's residents summed over places.json, for the generated-vs-INE sentence. */
  ineResidents?: number | null;
}): MDXComponents {
  const pt = locale === 'pt';
  const link = 'text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink';
  return {
    // Every h2 gets an anchor from its own text, so other pages can link to a section.
    h2: ({ children }: { children?: ReactNode }) => (
      <h2 id={headingSlug(children)} className="mb-3 mt-12 border-b border-ink pb-2 text-[26px] leading-7 text-ink">{children}</h2>
    ),
    // Step 3's gap between the generated total and INE's (MR2-V02), inline in the list item.
    AllocationGap: () => (ineResidents === null ? null : (
      <>
        {generatedGap(release.counts.persons, ineResidents, locale)}{' '}
        <Link href={`${POPULATION_ROUTES.data}#total-gerado`} locale={locale} className={link}>
          {pt ? 'Ver freguesia a freguesia no ficheiro de qualidade' : 'See parish by parish in the quality file'}
        </Link>.
      </>
    )),
    ShortAttribution: () => <strong className="font-semibold text-ink">{SHORT_ATTRIBUTION[locale]}</strong>,
    // The release the page describes, from the data it serves.
    Release: () => <>{meta.release_version}</>,
    // "O que há de novo": the new parish questions, only those this release answers (runbook §7).
    NewQuestions: () => {
      const text = newQuestions(meta.recipe_order);
      return text ? <p>{text[locale]}</p> : null;
    },
    // The history paragraph lives once, on /dados (UXD-24); here, a pointer to it.
    Superseded: () => (
      <Callout kind="context">
        {pt
          ? <>{REPLACED.pt} <Link href={`${POPULATION_ROUTES.data}#versao`} locale={locale} className={link}>O que mudou entre versões</Link>.</>
          : <>{REPLACED.en} <Link href={`${POPULATION_ROUTES.data}#versao`} locale={locale} className={link}>What changed between releases</Link>.</>}
      </Callout>
    ),
    ProvenanceFields: () => {
      const rows = fieldRows(meta);
      // A definition list, not a three-column table: on a phone a table hid the rule column behind a sideways scroll.
      return (
        <dl className="my-6 divide-y divide-grid border-y border-ink font-sans text-sm">
          {rows.map(row => (
            <div key={row.field} id={methodologyFieldAnchor(row.field)} className="grid gap-1 py-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
              <dt className="text-ink">
                <span className="font-semibold">{FIELD_LABEL[row.field]?.[locale] ?? row.field}</span>
                <span className="block text-[12px] text-graphite">{KIND_LABEL[row.kind][locale]}</span>
              </dt>
              <dd className="leading-relaxed text-ink">
                {row.column
                  ? <code className="mr-1.5 text-xs text-ink">{row.column}</code>
                  : <span className="mr-1.5 text-[12px] text-graphite">{pt ? 'Sem coluna própria.' : 'No file column.'}</span>}
                {row.rule[locale]}
                {row.caveat && (
                  <span role="note" className="mt-2 block border-l-2 border-ink pl-3 text-[13px] text-ink">
                    <b className="font-semibold">{pt ? `Nota sobre «${RECIPE_COPY.household_type.short.pt}». ` : `Note on “${RECIPE_COPY.household_type.short.en}”. `}</b>{row.caveat[locale]}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      );
    },
    // Which decisions this release actually takes, read from its own counts: a release that
    // answers every question with the parish's own figures, and suppresses nothing, says nothing here.
    PublicationRules: () => {
      const { decisions, suppressed_cells: suppressed } = meta.counts;
      const rules = [
        {
          show: true,
          title: pt ? 'Publicar.' : 'Publish.',
          body: pt
            ? 'O resultado da freguesia cumpre as regras de qualidade e aparece com a dimensão e o erro típico.'
            : 'The parish result meets the quality rules and appears with its size band and typical error.',
        },
        {
          show: (decisions.fallback ?? 0) > 0,
          title: pt ? 'Usar o concelho.' : 'Use the municipality.',
          body: pt
            ? 'Quando o resultado da freguesia é demasiado fraco, mostramos o do concelho e indicamos sempre qual é.'
            : 'When the parish result is too weak, we show the municipality’s instead and state which one it is.',
        },
        {
          show: (decisions.refuse ?? 0) > 0,
          title: pt ? 'Recusar.' : 'Refuse.',
          body: pt
            ? 'Quando nenhum dos dois tem suporte suficiente, não mostramos número e explicamos porquê.'
            : 'When neither has enough support, we show no figure and explain why.',
        },
      ].filter(rule => rule.show);
      return (
        <>
          {rules.length > 1 ? (
            <>
              <p className="mb-5">{pt ? 'Para cada pergunta aplica-se uma destas decisões.' : 'For each question, one of these decisions applies.'}</p>
              <ul className="mb-5 list-disc space-y-1.5 pl-6">
                {rules.map(rule => <li key={rule.title}><strong className="font-bold">{rule.title}</strong> {rule.body}</li>)}
              </ul>
            </>
          ) : null}
          {/* "Fewer than N" only when a minimum applies: contract 2.0 answers say 0, "no cell suppressed". */}
          {suppressed > 0 && meta.minimum_cell > 0 ? (
            <p className="mb-5">
              {pt
                ? `Num resultado publicado, qualquer categoria com menos de ${meta.minimum_cell} pessoas ou agregados gerados aparece como «Suprimido», nunca como zero.`
                : `In a published result, any category with fewer than ${meta.minimum_cell} generated people or households appears as “Suppressed”, never as zero.`}
            </p>
          ) : null}
        </>
      );
    },
    ModelCardLink: ({ children }: { children?: ReactNode }) => (
      <a href={POPULATION_DOWNLOADS.modelCard} className="text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink">{children}</a>
    ),
    ErrataLink: ({ children }: { children?: ReactNode }) => (
      <a href={POPULATION_DOWNLOADS.errata} className="text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink">{children}</a>
    ),
  };
}
