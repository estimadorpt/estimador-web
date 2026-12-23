import { NoMargin } from '@/components/instrument';
import { QualityBadge } from '@/components/population/QualityBadge';
import { Link } from '@/i18n/routing';
import { POPULATION_ROUTES } from '@/lib/config/population';
import { formatErrorPercent, HONESTY, SIZE_BAND_ORDER, type Locale } from '@/lib/population/labels';
import type { PopulationMeta, SizeBand } from '@/types/population';
import { formatCount } from './places';

/**
 * What the release contains: the generated persons and households (the
 * release's own counts), the parishes, and how many parishes sit in each size
 * band (meta.counts.size_bands, by INE's residents: a count of places, not a
 * statistic), each with the release's median error for that band. The release's
 * note on reading each band is on /qualidade#dimensao. The generated total is not INE's resident count, so the row
 * says so and links to the gap on /dados (MR2-V02). The counts are a ruled
 * register of figures (a rule above each, the label, the figure), with the
 * sign of a single model run and the honesty line before them: no tiles.
 */
export function KeyFacts({ locale, persons, households, collectiveResidents, parishes, municipalities, sizeBands, bands }: {
  locale: Locale;
  persons: number;
  households: number;
  /** Generated residents of collective quarters (meta.counts.collective_residents, v1.2 on). */
  collectiveResidents?: number;
  parishes: number;
  municipalities: number;
  /** Parishes per size band (meta.counts.size_bands). */
  sizeBands: Record<SizeBand, number>;
  /** The release's error per band (meta.size_bands). */
  bands: PopulationMeta['size_bands'];
}) {
  const pt = locale === 'pt';
  const n = (value: number) => formatCount(value, locale);
  const figures = [
    { label: pt ? 'Pessoas' : 'People', value: n(persons), note: pt ? 'Geradas a partir dos Censos 2021' : 'Generated from the 2021 Census' },
    { label: pt ? 'Agregados privados' : 'Private households', value: n(households), note: collectiveResidents
      ? (pt ? `Mais ${n(collectiveResidents)} pessoas em alojamentos coletivos` : `Plus ${n(collectiveResidents)} people in collective quarters`)
      : (pt ? 'Gerados a partir dos Censos 2021' : 'Generated from the 2021 Census') },
    {
      label: pt ? 'Freguesias' : 'Parishes',
      value: n(parishes),
      note: pt
        ? `Em ${n(municipalities)} concelhos, com os limites de 2021 (CAOP)`
        : `In ${n(municipalities)} municipalities, with 2021 boundaries (CAOP)`,
    },
  ];
  return (
    <section aria-labelledby="population-facts">
      <h2 id="population-facts" className="sr-only">{pt ? 'Números desta versão' : 'Figures in this release'}</h2>
      {/* One model run, so no margin: the sign and the caveat come before the first figure. */}
      <p className="mb-4 flex flex-col gap-1">
        <NoMargin locale={locale} />
        <span className="text-[14px] text-ink">{HONESTY.synthetic[locale]}</span>
      </p>
      <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
        {figures.map(figure => (
          <div key={figure.label} className="border-t border-rule pt-2">
            <dt className="text-[13px] text-graphite">{figure.label}</dt>
            <dd className="fig mt-1 text-[34px] leading-none text-ink md:text-[40px]">{figure.value}</dd>
            <dd className="mt-1.5 text-[12.5px] leading-snug text-graphite">{figure.note}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-graphite">
        {pt
          ? 'O total gerado não coincide exatamente com o do INE. '
          : 'The generated total differs slightly from INE’s count. '}
        <Link href={`${POPULATION_ROUTES.data}#total-gerado`} locale={locale} className="font-semibold text-ink underline underline-offset-4">
          {pt ? 'Ver a diferença' : 'See the gap'}
        </Link>
      </p>
      <div className="mt-8">
        <h3 className="text-[19px] leading-6 text-ink">{pt ? 'O erro é maior nas freguesias pequenas' : 'The error is larger in smaller parishes'}</h3>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-graphite">
          {pt
            ? 'O erro típico mede a diferença habitual entre um número gerado pelo modelo e o mesmo número na tabela do INE, face ao tamanho médio dos números dessa tabela. '
            : 'The typical error measures the usual gap between a number the model generated and the same number in INE’s table, compared with the average size of the numbers in that table. '}
          <Link href={`${POPULATION_ROUTES.quality}#dimensao`} locale={locale} className="font-semibold text-ink underline underline-offset-4">
            {pt ? 'Ver por dimensão' : 'See by size'}
          </Link>
        </p>
        <ul className="mt-3 grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
          {SIZE_BAND_ORDER.map(band => (
            <li key={band} className="border-t border-ink pt-2">
              <QualityBadge kind={band} locale={locale} className="text-[15px]" />
              <p className="mt-1 text-[13px] text-graphite">
                <span className="fig text-[20px] text-ink">{n(sizeBands[band] ?? 0)}</span> {pt ? 'freguesias' : 'parishes'}
              </p>
              {bands?.[band]?.person_srmse_median && (
                <p className="text-[13px] text-graphite">
                  <span className="fig text-[20px] text-ink">{formatErrorPercent(bands[band].person_srmse_median.median, locale)}</span> {pt ? 'de erro típico' : 'typical error'}
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
