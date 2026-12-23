import { MethodStep, StepFigure } from '@/components/method/parts';
import { isPortraitRecipe, formatErrorPercent, RECIPE_COPY, RECIPE_PROVENANCE, SIZE_BAND_COPY, SIZE_BAND_ORDER, type Locale } from '@/lib/population/labels';
import { formatCount } from '@/lib/population/format';
import { POPULATION_RELEASE, POPULATION_ROUTES } from '@/lib/config/population';
import type { PopulationMeta, PortraitRecipe } from '@/types/population';

/** Which published answers an INE table fixes in each parish, and which only the model writes; and the error by parish size. Both read from the release. */
export function WhatComesOut({ locale, meta }: { locale: Locale; meta: PopulationMeta }) {
  const pt = locale === 'pt';
  const recipes = (meta.recipe_order as readonly string[]).filter((r): r is PortraitRecipe => isPortraitRecipe(r));
  const of = (...kinds: string[]) => recipes.filter(r => kinds.includes(RECIPE_PROVENANCE[r]));
  const groups = [
    {
      key: 'table', recipes: of('fitted', 'tilted'),
      title: pt ? 'Seguem uma tabela do INE' : 'Follow an INE table',
      text: pt ? 'O modelo ajusta a população às contagens que o INE publica para cada freguesia.' : 'The population is fitted to counts INE publishes for every parish.',
    },
    {
      key: 'derived', recipes: of('derived'),
      title: pt ? 'Contam-se na população' : 'Counted in the population',
      text: pt ? 'Cruzam campos ajustados sem tabela local que confirme o resultado.' : 'They combine fitted fields with no parish table to verify the result.',
    },
    {
      key: 'modelled', recipes: of('modelled'),
      title: pt ? 'Vêm do modelo' : 'Come from the model',
      text: pt ? 'Nenhuma tabela de freguesia as fixa por inteiro. No site surgem à parte com a etiqueta «Modelado».' : 'No parish table fixes them completely. On the site they appear separately under “Modelled”.',
    },
  ].filter(g => g.recipes.length > 0);
  const table = groups.find(g => g.key === 'table')?.recipes.length ?? 0;
  const bands = SIZE_BAND_ORDER.map(key => ({ key, median: meta.size_bands?.[key]?.person_srmse_median?.median ?? null, parishes: meta.counts.size_bands[key] }));
  const top = Math.max(...bands.map(b => b.median ?? 0));
  const link = 'inline-flex min-h-11 items-center';

  return (
    <>
      <MethodStep
        id="respostas"
        title={pt ? `${table} das ${recipes.length} perguntas seguem uma tabela do INE` : `${table} of ${recipes.length} parish questions follow an INE table`}
        figure={
          <StepFigure
            title={pt ? 'Origem de cada resposta' : 'Origin of each answer'}
            source={pt ? `Fonte: população sintética, versão ${POPULATION_RELEASE}.` : `Source: synthetic population, release ${POPULATION_RELEASE}.`}
          >
            <dl className="border-t border-ink">
              {groups.map(g => (
                <div key={g.key} className="grid gap-x-8 gap-y-2 border-b border-rule py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
                  <dt className="text-[15px] leading-[22px] text-ink">
                    <span className="font-semibold"><span className="tnum">{g.recipes.length}</span> {g.title.charAt(0).toLowerCase() + g.title.slice(1)}</span>
                    <span className="mt-1 block text-[13px] leading-[19px] text-graphite">{g.text}</span>
                  </dt>
                  <dd>
                    <ul className="gap-x-8 text-[14px] leading-[21px] text-ink sm:columns-2">
                      {g.recipes.map(r => <li key={r} className="mb-1 break-inside-avoid">{RECIPE_COPY[r].short[locale]}</li>)}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          </StepFigure>
        }
      >
        <p>{pt
          ? 'As respostas mais fiáveis são sobre o que o INE também conta em cada freguesia, porque a população foi ajustada para se aproximar dessas contagens.'
          : 'The firmest figures closely match counts INE publishes for each parish, since the households were fitted directly to those tables.'}</p>
        <p>{pt
          ? 'As restantes apoiam-se no que o modelo aprendeu na amostra pública dos Censos e devem ser lidas como estimativas.'
          : 'The others rely on what the model learnt from the Census public sample and should be read as estimates.'}</p>
      </MethodStep>
      <MethodStep
        id="erro-por-dimensao"
        title={pt ? 'O erro sobe nas freguesias mais pequenas' : 'Errors run larger in smaller parishes'}
        figure={
          <StepFigure
            title={pt ? 'Erro típico em percentagem de uma célula média do INE' : 'Typical error as a share of an average INE table cell'}
            source={pt
              ? `Fonte: população sintética, versão ${POPULATION_RELEASE}. Mediana por escalão nas 12 tabelas de pessoas usadas no ajuste.`
              : `Source: synthetic population, release ${POPULATION_RELEASE}. Median per size bracket across the 12 fitted person tables.`}
          >
            <table className="w-full border-t border-ink text-[14px] leading-5 text-ink">
              <thead>
                <tr className="border-b border-ink text-left text-[12px] text-graphite">
                  <th scope="col" className="py-2 pr-3 font-normal">{pt ? 'Dimensão' : 'Size'}</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">{pt ? 'Freguesias' : 'Parishes'}</th>
                  <th scope="col" className="w-[38%] py-2 font-normal sm:w-1/2">{pt ? 'Erro típico' : 'Typical error'}</th>
                </tr>
              </thead>
              <tbody>
                {bands.map(b => (
                  <tr key={b.key} className="border-b border-grid">
                    <th scope="row" className="py-3 pr-3 text-left font-semibold">{SIZE_BAND_COPY[b.key].label[locale]}</th>
                    <td className="py-3 pr-3 text-right tnum">{formatCount(b.parishes, locale)}</td>
                    <td className="py-3">
                      <span className="flex items-center gap-2.5">
                        <span aria-hidden="true" className="min-w-0 flex-1"><i className="block h-3 bg-ink" style={{ width: `${top && b.median ? (b.median / top) * 100 : 0}%` }} /></span>
                        <span className="w-11 shrink-0 text-right font-semibold tnum">{b.median == null ? '—' : formatErrorPercent(b.median, locale)}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </StepFigure>
        }
      >
        <p>{pt
          ? 'Numa aldeia com 200 habitantes, um agregado a mais ou a menos mexe logo nas percentagens, ao contrário do que sucede numa cidade.'
          : 'In a village of 200 people, one household more or less changes the percentages. In a city it barely registers.'}</p>
        <p>{pt
          ? 'Cada freguesia mostra o seu erro típico ao lado da mediana das freguesias do mesmo escalão.'
          : 'Every parish page sets its typical error beside the median for parishes of the same size.'}</p>
        <p className="flex flex-wrap gap-x-6">
          <a className={link} href={`/${locale}${POPULATION_ROUTES.quality}/`}>{pt ? 'Ver qualidade' : 'View quality'}</a>
          <a className={link} href={`/${locale}${POPULATION_ROUTES.hub}/`}>{pt ? 'Procurar freguesia' : 'Find a parish'}</a>
        </p>
      </MethodStep>
    </>
  );
}
