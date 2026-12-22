import type { CSSProperties, ReactNode } from 'react';
import { MDXRemote, type MDXRemoteProps } from 'next-mdx-remote/rsc';
import { ChevronDown } from 'lucide-react';
import { onScale } from '@/components/instrument';
import { headingSlug } from '@/lib/election-methodology';
import { splitMethodSections, type MethodSection } from '@/lib/method-sections';
import { OpenOnHash } from './OpenOnHash';

/**
 * The method pages' shared pieces. Every model is explained the same way: the
 * path of one published number (`MethodPath`), a numbered step for each thing
 * the model does to it with a figure drawn from the published files
 * (`MethodStep`), what was checked against what happened (`CheckScale`), what
 * the model leaves out (`LeftOut`) and the full account in closed rows
 * (`MethodDetails`).
 */

export interface PathStop {
  /** The step it links to. */
  href: string;
  figure: ReactNode;
  label: ReactNode;
}

/** The path of the number: each step's own figure in a row, from what goes in to what is published. */
export function MethodPath({ stops, label, numbered = true }: { stops: PathStop[]; label: string; numbered?: boolean }) {
  return (
    <nav aria-label={label} className="border-b border-ink">
      <ol className="grid grid-cols-1 lg:grid-cols-[repeat(var(--stops),minmax(0,1fr))]" style={{ '--stops': stops.length } as CSSProperties}>
        {stops.map((stop, i) => (
          <li key={stop.href} className="border-t border-rule first:border-t-0 lg:border-l lg:border-t-0 lg:first:border-l-0">
            <a href={stop.href} className={`group flex min-h-14 ${numbered ? 'items-center gap-4' : 'flex-col items-start justify-center'} py-2.5 lg:h-full lg:flex-col lg:items-start lg:justify-start lg:gap-1 lg:px-4 lg:py-4 lg:[li:first-child>&]:pl-0`}>
              <span className="fig w-[7.5rem] shrink-0 whitespace-nowrap text-[22px] leading-7 text-ink lg:w-auto lg:text-[28px] lg:leading-8">{stop.figure}</span>
              <span className="text-[14px] leading-5 text-graphite underline decoration-transparent underline-offset-4 group-hover:decoration-ink">
                {numbered && <span className="font-semibold text-ink">{i + 1}. </span>}{stop.label}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** One step: its number and statement with a few sentences on the left, its figure on the right (below on a phone). */
export function MethodStep({ id, n, title, children, figure }: { id: string; n?: number; title: ReactNode; children: ReactNode; figure: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-ink pb-12 pt-4 md:pb-16 lg:grid lg:grid-cols-12 lg:gap-x-12">
      <div className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
        <h2 id={id} className="text-[25px] leading-[30px] text-ink md:text-[27px] md:leading-8">
          {n != null && <span className="mr-2 text-graphite">{n}.</span>}{title}
        </h2>
        <div className="mt-3 max-w-xl space-y-3 text-[16px] leading-[25px] text-ink [&_a]:underline [&_a]:underline-offset-4">{children}</div>
      </div>
      <div className="mt-6 min-w-0 lg:col-span-8 lg:mt-1">{figure}</div>
    </section>
  );
}

/** A figure's frame inside a step: what it shows, the drawing, and where its numbers come from. */
export function StepFigure({ title, source, children, className = '' }: { title: ReactNode; source?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <figure className={`m-0 ${className}`}>
      <figcaption className="mb-3 text-[14px] font-semibold leading-5 text-ink">{title}</figcaption>
      {children}
      {source && <p className="mt-3 max-w-3xl text-[12.5px] leading-[18px] text-graphite">{source}</p>}
    </figure>
  );
}

export interface Check {
  label: ReactNode;
  /** What the model said, 0 to 100. */
  said: number;
  /** What happened, 0 to 100. */
  happened: number;
  saidText: string;
  happenedText: string;
  note?: ReactNode;
}

/** What the model said (a hollow mark) against what happened (the black square), one row per check on a shared 0 to 100 scale. */
export function CheckScale({ checks, locale, max = 100 }: { checks: Check[]; locale: string; max?: number }) {
  const pt = locale !== 'en';
  const at = (v: number) => onScale(v, 0, max);
  return (
    <div>
      <p className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-graphite">
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-2.5 w-2.5 border-2 border-ink bg-paper" />{pt ? 'o que foi dito antes' : 'what was said before'}</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-2.5 w-2.5 bg-ink" />{pt ? 'o que aconteceu' : 'what happened'}</span>
      </p>
      <dl className="border-t border-ink">
        {checks.map((c, i) => (
          <div key={i} className="grid gap-x-8 gap-y-1 border-b border-rule py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <dt className="text-[15px] leading-[22px] text-ink">
              <span className="font-semibold">{c.label}</span>
              {c.note && <span className="mt-0.5 block text-[13px] leading-[19px] text-graphite">{c.note}</span>}
            </dt>
            <dd className="min-w-0">
              <span className="relative block h-7" aria-hidden="true">
                <span className="absolute inset-x-0 top-1/2 border-t border-rule" />
                <span className="absolute top-1/2 border-t-2 border-ink" style={{ left: at(Math.min(c.said, c.happened)), width: `calc(${at(Math.max(c.said, c.happened))} - ${at(Math.min(c.said, c.happened))})` }} />
                <i className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 border-2 border-ink bg-paper" style={{ left: at(c.said) }} />
                <i className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 bg-ink" style={{ left: at(c.happened) }} />
              </span>
              <span className="flex flex-wrap gap-x-5 text-[14px] leading-5 text-ink tnum">
                <span>{pt ? 'dito: ' : 'said: '}<b className="font-semibold">{c.saidText}</b></span>
                <span>{pt ? 'aconteceu: ' : 'happened: '}<b className="font-semibold">{c.happenedText}</b></span>
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** What the model does not know, as a ruled two-column list. */
export function LeftOut({ items }: { items: Array<{ title: ReactNode; text: ReactNode }> }) {
  return (
    <ul className="grid border-t border-rule sm:grid-cols-2 lg:border-t-0 sm:gap-x-10">
      {items.map((item, i) => (
        <li key={i} className="border-b border-rule py-3.5 lg:[&:nth-child(-n+2)]:pt-0">
          <p className="text-[16px] font-semibold leading-6 text-ink">{item.title}</p>
          <p className="mt-0.5 text-[14.5px] leading-[21px] text-graphite">{item.text}</p>
        </li>
      ))}
    </ul>
  );
}

function DetailRow({ section, components, options, open, id }: { section: MethodSection; components: MDXRemoteProps['components']; options?: MDXRemoteProps['options']; open?: boolean; id: string }) {
  return (
    // group/disclosure: globals.css keeps its MDX <details> look off this one.
    <details open={open || undefined} className="group/disclosure border-b border-rule">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-3 hover:bg-field [&::-webkit-details-marker]:hidden">
        <h3 id={id} className="text-[17px] leading-6 text-ink md:text-[18px]">{section.title}</h3>
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform duration-150 [details[open]>summary>&]:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="article-body max-w-3xl pb-8 pt-2 [&>:first-child]:mt-0">
        <MDXRemote source={section.body} components={components} options={options} />
      </div>
    </details>
  );
}

/**
 * The full account, in the MDX's own words: one closed row per "## " section,
 * each with the heading's anchor. A link to a section, or to a "### " inside
 * it, opens its row. The browser's find-in-page and a page without scripts
 * still reach every row, since they are native <details>.
 */
export function MethodDetails({ source, components, options, title, lede, openTitles = [], blocks = [] }: {
  source: string;
  components: MDXRemoteProps['components'];
  options?: MDXRemoteProps['options'];
  title: ReactNode;
  lede?: ReactNode;
  /** Sections shown open (their exact titles). */
  openTitles?: readonly string[];
  /** Component blocks whose own headings are not sections (the population's story). */
  blocks?: readonly string[];
}) {
  const { sections } = splitMethodSections(source, blocks);
  return (
    <section aria-labelledby="em-detalhe" className="border-t border-ink pb-14 pt-4">
      <h2 id="em-detalhe" className="text-[25px] leading-[30px] text-ink md:text-[27px] md:leading-8">{title}</h2>
      {lede && <p className="mt-2 max-w-2xl text-[16px] leading-[25px] text-ink">{lede}</p>}
      <div className="mt-5 border-t border-rule">
        {sections.map(section => (
          <DetailRow key={section.title} id={headingSlug(section.title)} section={section} components={components} options={options} open={openTitles.includes(section.title)} />
        ))}
      </div>
      <OpenOnHash />
    </section>
  );
}
