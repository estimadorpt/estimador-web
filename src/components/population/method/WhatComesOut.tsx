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
      text: pt ? 'O INE publica a contagem de cada freguesia e a população é ajustada a ela.' : 'INE publishes the count for each parish and the population is fitted to it.',
    },
    {
      key: 'derived', recipes: of('derived'),
      title: pt ? 'Contam-se na população' : 'Counted in the population',
      text: pt ? 'Cruzam campos ajustados. O cruzamento vem do modelo e nenhuma tabela do ajuste o verifica.' : 'They cross fitted fields. The cross comes from the model, and no table in the fit checks it.',
    },
    {
      key: 'modelled', recipes: of('modelled'),
      title: pt ? 'São do modelo' : 'The model’s own',
      text: pt ? 'Nenhuma tabela da freguesia as fixa por inteiro. No site aparecem à parte, com a palavra «Modelado».' : 'No parish table fixes them in full. On the site they appear apart, under “Modelled”.',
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
        title={pt ? `Das ${recipes.length} perguntas de cada freguesia, ${table} seguem uma tabela do INE` : `Of each parish’s ${recipes.length} questions, ${table} follow an INE table`}
        figure={
          <StepFigure
            title={pt ? 'De onde vem cada resposta' : 'Where each answer comes from'}
            source={pt ? `Fonte: população sintética, versão ${POPULATION_RELEASE}. A tabela de cada campo está em detalhe, mais abaixo.` : `Source: synthetic population, release ${POPULATION_RELEASE}. The table behind each field is in the detail below.`}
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
          ? 'Uma população sintética responde a tudo o que lhe perguntares. Isso não quer dizer que todas as respostas valham o mesmo.'
          : 'A synthetic population answers whatever you ask it. That does not make every answer worth the same.'}</p>
        <p>{pt
          ? 'As mais seguras são as que o INE também conta em cada freguesia. As outras dizem o que é provável, dado o que se sabe.'
          : 'The safest are those INE also counts in each parish. The others say what is likely, given what is known.'}</p>
      </MethodStep>
      <MethodStep
        id="erro-por-dimensao"
        title={pt ? 'Quanto mais pequena a freguesia, maior o erro' : 'The smaller the parish, the larger the error'}
        figure={
          <StepFigure
            title={pt ? 'Erro típico, em percentagem de uma célula média das tabelas do INE' : 'Typical error, as a share of an average cell of INE’s tables'}
            source={pt
              ? `Fonte: população sintética, versão ${POPULATION_RELEASE}. Mediana das freguesias de cada dimensão, nas 12 tabelas de pessoas do ajuste.`
              : `Source: synthetic population, release ${POPULATION_RELEASE}. Median of the parishes of each size, over the 12 person tables of the fit.`}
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
          ? 'Numa aldeia de 200 pessoas, trocar uma casa muda as contas. Numa cidade, não se nota.'
          : 'In a village of 200, swapping one home changes the sums. In a city, it does not show.'}</p>
        <p>{pt
          ? 'Cada freguesia traz o seu erro ao lado do das outras do mesmo tamanho. É uma só execução do modelo, por isso os números não têm margem, e o site não ordena freguesias por eles.'
          : 'Each parish carries its own error beside that of others its size. This is one run of the model, so the figures have no margin, and the site does not rank parishes by them.'}</p>
        <p className="flex flex-wrap gap-x-6">
          <a className={link} href={`/${locale}${POPULATION_ROUTES.quality}/`}>{pt ? 'Página de qualidade' : 'Quality page'}</a>
          <a className={link} href={`/${locale}${POPULATION_ROUTES.hub}/`}>{pt ? 'Procurar uma freguesia' : 'Find a parish'}</a>
        </p>
      </MethodStep>
    </>
  );
}
