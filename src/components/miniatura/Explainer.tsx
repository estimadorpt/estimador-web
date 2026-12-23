import type { ReactNode } from 'react';
import { NoMargin } from '@/components/instrument';
import { TextLink } from '@/components/brand/TextLink';
import { ParishSearch } from '@/components/population/ParishSearch';
import { parishHref } from '@/components/population/ParishLink';
import { ChartTable } from '@/components/viz/ChartTable';
import { POPULATION_ROUTES } from '@/lib/config/population';
import { REAL_PARISH } from '@/lib/miniatura/copy';
import { AGE_BANDS, FIT, HOUSEHOLDS, SIZES, byAge, bySize, distanceFromTarget, fittedCounts } from '@/lib/miniatura/population';
import { HONESTY } from '@/lib/population/labels';

/**
 * The explainer's static parts, rendered on the server: the scene's table
 * twins, the fit in miniature, the five steps and the real parish it ends on.
 */
type Locale = 'pt' | 'en';

const H2 = 'border-b border-ink pb-2 text-[26px] leading-7 text-ink md:text-[28px] md:leading-8';

/** A heading's hyphenated words ("lê-se") never break at the hyphen. */
export function keepHyphens(text: string): ReactNode {
  return text.split(/(\S+-\S+)/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));
}

/** The scene as tables: every home with its people's ages, and the two recounts. */
export function MiniatureTwins({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  return (
    <div className="flex flex-wrap gap-x-8">
      <ChartTable
        summaryLabel={pt ? 'Ver as casas em tabela' : 'View the homes as a table'}
        caption={pt ? 'Os 30 agregados inventados e as idades das pessoas' : 'The 30 invented households and the ages of their members'}
        columns={pt ? ['Agregado', 'Pessoas', 'Idades'] : ['Household', 'People', 'Ages']}
        align={[undefined, 'right', 'left']}
        rows={HOUSEHOLDS.map(h => [h.id + 1, h.people.length, h.people.map(p => p.age).join(', ')])}
      />
      <ChartTable
        summaryLabel={pt ? 'Ver as idades em tabela' : 'View the ages as a table'}
        caption={pt ? 'As 100 pessoas inventadas por idade' : 'The 100 invented people by age'}
        columns={pt ? ['Idade', 'Pessoas'] : ['Age', 'People']}
        rows={byAge().map((group, i) => [AGE_BANDS[locale][i], group.length])}
      />
      <ChartTable
        summaryLabel={pt ? 'Ver os tamanhos em tabela' : 'View the sizes as a table'}
        caption={pt ? 'As 100 pessoas inventadas por tamanho do agregado' : 'The 100 invented people by household size'}
        columns={pt ? ['Pessoas no agregado', 'Agregados', 'Pessoas'] : ['People in the household', 'Households', 'People']}
        rows={bySize().map((group, i) => [SIZES[i], HOUSEHOLDS.filter(h => h.people.length === SIZES[i]).length, group.length])}
      />
    </div>
  );
}

/**
 * The fit, in miniature: the neighbourhood's age groups next to an invented
 * table it had to match, and 30 households drawn at random before any fit.
 */
export function FitSection({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const fitted = fittedCounts();
  const near = distanceFromTarget(fitted);
  const far = distanceFromTarget(FIT.unfitted);
  const sum = (counts: readonly number[]) => counts.reduce((a, b) => a + b, 0);
  const people = (n: number) => (pt ? `${n} ${n === 1 ? 'pessoa' : 'pessoas'}` : `${n} ${n === 1 ? 'person' : 'people'}`);
  const th = 'px-2 py-2 align-bottom text-[12px] font-semibold leading-4 text-graphite';
  const td = 'border-b border-grid px-2 py-2 text-right';
  const rows = AGE_BANDS[locale].map((label, i) => ({ label, target: FIT.target[i], random: FIT.unfitted[i], fitted: fitted[i] }));

  return (
    <section aria-labelledby="mini-ajuste" className="mt-14">
      <h2 id="mini-ajuste" className={H2}>
        {pt ? `Depois do ajuste, o bairro fica a ${people(near)} da tabela` : `After fitting, the neighbourhood is ${people(near)} from the table`}
      </h2>
      <div className="max-w-3xl">
        <p className="mt-3 text-base leading-relaxed text-ink">
          {pt
            ? 'Na população publicada, o modelo escolhe os agregados de cada freguesia até se aproximar o mais possível das tabelas do INE. Aqui a tabela é inventada.'
            : 'In the published population, the model picks each parish’s households until it comes as close as possible to INE’s tables. Here the table is invented.'}
        </p>
        <table className="mt-4 w-full max-w-xl border-collapse text-[15px] tabular-nums">
          <caption className="mb-1 text-left text-[15px] font-semibold text-ink">{pt ? 'Pessoas por idade (dados inventados)' : 'People by age (invented data)'}</caption>
          <thead>
            <tr className="border-b border-ink">
              <th scope="col" className={`${th} pl-0 text-left`}>{pt ? 'Idade' : 'Age'}</th>
              <th scope="col" className={`${th} text-right`}>{pt ? 'Tabela a acertar' : 'Target table'}</th>
              <th scope="col" className={`${th} text-right`}>{pt ? '30 agregados ao acaso' : '30 random households'}</th>
              <th scope="col" className={`${th} pr-0 text-right`}>{pt ? 'Bairro ajustado' : 'Fitted neighbourhood'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.label}>
                <th scope="row" className="whitespace-nowrap border-b border-grid py-2 pr-2 text-left font-medium text-ink">{row.label}</th>
                <td className={td}>{row.target}</td>
                <td className={td}>{row.random}</td>
                <td className={`${td} pr-0 font-semibold`}>{row.fitted}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="border-b border-ink py-2 pr-2 text-left font-medium text-ink">Total</th>
              <td className="border-b border-ink px-2 py-2 text-right">{sum(FIT.target)}</td>
              <td className="border-b border-ink px-2 py-2 text-right">{sum(FIT.unfitted)}</td>
              <td className="border-b border-ink py-2 pl-2 text-right font-semibold">{sum(fitted)}</td>
            </tr>
            <tr>
              <th scope="row" className="py-2 pr-2 text-left font-medium text-ink">{pt ? 'Diferença total' : 'Total gap'}</th>
              <td className="px-2 py-2 text-right text-graphite">—</td>
              <td className="px-2 py-2 text-right">{far}</td>
              <td className="py-2 pl-2 text-right font-semibold">{near}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-2 max-w-xl text-[13px] leading-snug text-graphite">
          {pt
            ? 'A diferença total soma os desvios em cada faixa etária.'
            : 'The total gap adds up the differences across all age groups.'}
        </p>
        <p className="mt-4 text-base leading-relaxed text-ink">
          {pt
            ? `Trinta agregados escolhidos ao acaso ficavam a ${people(far)} da tabela, enquanto os trinta ajustados ficam a ${near}. Na população publicada, o ajuste usa várias tabelas do INE em simultâneo em cada freguesia, e a página de cada uma mostra o seu erro típico.`
            : `Thirty households drawn at random were ${people(far)} from the table, while the thirty fitted ones are ${near} away. In the published population, the fit matches several INE tables at once in each parish, and each parish page shows its typical error.`}
        </p>
      </div>
    </section>
  );
}

/** The five steps that build the published population, as the methodology tells them. */
export function BuildSteps({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const steps = pt
    ? [
      ['Aprender quem vive junto.', 'A partir da amostra pública dos Censos 2021, um modelo aprende que pessoas costumam partilhar casa, segundo a idade, a escolaridade e o trabalho.'],
      ['Gerar candidatos e ajustar às tabelas do INE.', 'O modelo cria milhares de agregados possíveis e dá mais peso aos que aproximam as contagens das tabelas publicadas pelo INE para a freguesia.'],
      ['Escolher agregados inteiros.', 'Dos candidatos escolhem-se agregados completos, sem dividir ninguém.'],
      ['Incluir quem vive em lares.', 'Quem vive em lares e noutros alojamentos coletivos é gerado pelo mesmo modelo, respeitando as contagens do INE.'],
      ['Publicar com a dimensão e o erro.', 'Cada freguesia é publicada com o número de habitantes segundo o INE e o seu erro típico.'],
    ]
    : [
      ['Learn who lives together.', 'From the 2021 Census public-use sample, a model learns which people tend to share a home: their ages, education and work.'],
      ['Generate candidates and fit to INE’s tables.', 'The model creates thousands of candidate households and gives more weight to those that bring the counts closer to INE’s parish tables.'],
      ['Draw whole households.', 'Whole households are drawn from the candidates, without splitting anyone.'],
      ['Include residents of collective quarters.', 'People living in care homes and other collective quarters are generated by the same model to match INE’s counts.'],
      ['Publish with size and error.', 'Each parish is published with INE’s resident count and its typical error.'],
    ];
  return (
    <section aria-labelledby="mini-passos" className="mt-14">
      <h2 id="mini-passos" className={H2}>{pt ? 'A população publicada constrói-se em cinco passos' : 'The published population is built in five steps'}</h2>
      <ol className="max-w-3xl">
        {steps.map(([title, text], i) => (
          <li key={title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2 border-b border-rule py-3">
            <span aria-hidden="true" className="font-display text-[19px] font-bold leading-6 tabular-nums text-ink">{i + 1}</span>
            <p className="text-base leading-relaxed text-ink"><strong className="font-semibold">{title}</strong> {text}</p>
          </li>
        ))}
      </ol>
      <TextLink href={POPULATION_ROUTES.methodology} locale={locale} className="mt-2">
        {pt ? 'Ler a metodologia completa' : 'Read the full methodology'}
      </TextLink>
    </section>
  );
}

/** The end: a real parish, with the population's own sign before anything else. */
export function RealParish({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  return (
    <section aria-labelledby="mini-real" className="mt-14">
      <h2 id="mini-real" className={H2}>{keepHyphens(pt ? 'Experimenta numa freguesia real' : 'Try a real parish')}</h2>
      <div className="max-w-3xl">
        <p className="mt-3 flex flex-col gap-1">
          <NoMargin locale={locale} />
          <span className="text-sm text-ink">{HONESTY.synthetic[locale]}</span>
        </p>
        <p className="mt-3 text-base leading-relaxed text-ink">
          {pt
            ? 'Todas as freguesias dos Censos 2021 têm a sua população gerada e ajustada às tabelas do INE.'
            : 'Every 2021 Census parish has its own generated population fitted to INE’s tables.'}
        </p>
        <ParishSearch
          locale={locale}
          label={pt ? 'Procurar uma freguesia' : 'Find a parish'}
          className="mt-4 w-full max-w-xl"
        />
        <TextLink href={parishHref(REAL_PARISH.code, locale)} external className="mt-2">
          {pt ? `Abrir a página de ${REAL_PARISH.name}, em ${REAL_PARISH.municipality}` : `Open ${REAL_PARISH.name}, in ${REAL_PARISH.municipality}`}
        </TextLink>
      </div>
    </section>
  );
}
