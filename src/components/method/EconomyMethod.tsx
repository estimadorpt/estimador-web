import type { MDXRemoteProps } from 'next-mdx-remote/rsc';
import { onScale } from '@/components/instrument';
import { Disclosure } from '@/components/viz/Disclosure';
import { Beat } from './Beat';
import { EconomyStory } from './EconomyStory';
import { LeftOut, MethodDetails, MethodStep, StepFigure } from './parts';

/**
 * How the economy section would work, from the prototype tested up to July
 * 2026. The section publishes nothing, so there is no file to read: the few
 * figures here are the internal test's, the same ones the full text gives.
 */
const RELATIVE_ERROR = [0.9, 0.81, 0.78] as const;
const SCALE = { lo: 0.7, hi: 1.05 };

export function EconomyMethod({ locale, source, components, options }: { locale: string; source: string; components: MDXRemoteProps['components']; options: MDXRemoteProps['options'] }) {
  const pt = locale !== 'en';
  const num = (v: number, digits = 2) => v.toLocaleString(pt ? 'pt-PT' : 'en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const months = pt
    ? [
      { label: '1.º mês', note: 'Dois modelos combinados.' },
      { label: '2.º mês', note: 'Os mesmos dois, com um indicador do sentimento económico escolhido entre 19. Tendo isso em conta, o ganho não é significativo a 5%.' },
      { label: '3.º mês', note: 'O ganho não é significativo a 5%. Sem o ressalto de 2021, seria de cerca de 0,9.' },
    ]
    : [
      { label: 'Month 1', note: 'Two models combined.' },
      { label: 'Month 2', note: 'The same two, with an economic sentiment indicator chosen from 19. Allowing for that, the gain is not significant at 5%.' },
      { label: 'Month 3', note: 'The gain is not significant at 5%. Without the 2021 rebound it would be about 0.9.' },
    ];
  const labels = pt
    ? [
      { name: 'Dado oficial', whose: 'Do INE, do Eurostat, do Banco de Portugal ou do IEFP', text: 'O valor publicado, com a data a que se refere.' },
      { name: 'Leitura', whose: 'Nossa, a partir de dados oficiais já publicados', text: 'Um resumo do presente, como o risco de recessão corrente.' },
      { name: 'Estimativa indicativa', whose: 'De um modelo', text: 'Um valor que ainda não saiu, como o PIB do trimestre em curso.' },
      { name: 'Previsão', whose: 'De um modelo, sobre o futuro', text: 'Publicada com o seu intervalo.' },
    ]
    : [
      { name: 'Official data', whose: 'INE’s, Eurostat’s, Banco de Portugal’s or IEFP’s', text: 'The published value, with the date it refers to.' },
      { name: 'Reading', whose: 'Ours, from official data already published', text: 'A summary of the present, such as current recession risk.' },
      { name: 'Indicative estimate', whose: 'A model’s', text: 'A value not out yet, such as this quarter’s GDP.' },
      { name: 'Forecast', whose: 'A model’s, about the future', text: 'Published with its range.' },
    ];

  return (
    <>
      <EconomyStory errors={RELATIVE_ERROR.map(e => Math.round(e * 100))} locale={locale}>
        <Beat id={pt ? 'as-series' : 'the-series'} title={pt ? 'Dados que saem antes do PIB' : 'Data that comes out before GDP'}>
          <p>{pt
            ? 'O PIB de um trimestre só sai um mês depois de ele acabar. Antes disso saem outros dados, uns todos os dias, outros todos os meses. O protótipo usava cerca de 210 séries.'
            : 'A quarter’s GDP comes out only a month after it ends. Other data comes out before that, some of it daily, some monthly. The prototype used about 210 series.'}</p>
        </Beat>
        <Beat id={pt ? 'voltar-atras' : 'going-back'} long title={pt ? 'Um teste em 80 trimestres do passado' : 'A test on 80 past quarters'}>
          <p>{pt
            ? 'Repetimos 80 trimestres, um a um. Em cada um, o modelo só via os dados que já tinham saído nessa altura.'
            : 'We replayed 80 quarters, one by one. In each, the model saw only the data that was already out at the time.'}</p>
          <p>{pt ? 'Depois comparámos a estimativa com a primeira publicação do PIB, onde ela existe.' : 'Then we compared the estimate with GDP as first published, where that exists.'}</p>
        </Beat>
        <Beat id="contra-a-referencia" long title={pt ? 'O erro ficou um pouco abaixo do de um método simples' : 'The error was a little below a simple method’s'}>
          <p>{pt
            ? 'O método simples estima um trimestre só a partir do anterior. O modelo errava um pouco menos, sobretudo no fim do trimestre.'
            : 'The simple method estimates a quarter from the previous one alone. The model missed by a little less, above all late in the quarter.'}</p>
          <p>{pt
            ? <>No primeiro trimestre avaliado depois disso, o 1.º de 2026, <b>todos os modelos erraram mais do que o método simples</b>.</>
            : <>In the first quarter scored afterwards, 2026 Q1, <b>every model missed by more than the simple method</b>.</>}</p>
        </Beat>
      </EconomyStory>
      <div className="mt-14" />
      <MethodStep
        id="quatro-selos"
        title={pt ? 'Cada número teria um de quatro selos' : 'Each number would carry one of four labels'}
        figure={
          <StepFigure title={pt ? 'Os selos, do mais certo ao menos certo' : 'The labels, from the most certain to the least'}>
            <ol className="border-t border-ink">
              {labels.map(l => (
                <li key={l.name} className="grid gap-x-8 gap-y-0.5 border-b border-rule py-3.5 md:grid-cols-[12rem_minmax(0,1fr)]">
                  <span className="text-[17px] font-semibold leading-6 text-ink">{l.name}</span>
                  <span className="text-[14px] leading-[21px] text-ink">{l.whose}.<span className="block text-graphite">{l.text}</span></span>
                </li>
              ))}
            </ol>
          </StepFigure>
        }
      >
        <p>{pt
          ? 'O selo diria se o número é um valor oficial ou uma estimativa de um modelo.'
          : 'The label would say whether the number is an official value or a model’s estimate.'}</p>
      </MethodStep>
      <MethodStep
        id="limites-da-economia"
        title={pt ? 'A estimativa do PIB ficaria no fim da página' : 'The GDP estimate would go at the end of the page'}
        figure={
          <LeftOut items={pt ? [
            { title: 'O PIB oficial é revisto', text: 'Entre a primeira publicação e a mais recente, muda tipicamente cerca de 0,3 pontos percentuais.' },
            { title: 'Oitenta trimestres são poucos', text: 'Com tão poucos, é difícil distinguir um ganho pequeno do acaso.' },
            { title: 'Faltam as versões antigas', text: 'A maioria das séries só existe com os valores revistos, o que favorece o modelo no teste.' },
            { title: 'Alguns modelos foram retirados', text: 'Pareciam bons, mas os resultados não se repetiram.' },
          ] : [
            { title: 'Official GDP is revised', text: 'Between its first release and the latest, it typically changes by about 0.3 percentage points.' },
            { title: 'Eighty quarters are few', text: 'With so few, a small gain is hard to tell from chance.' },
            { title: 'Past versions are missing', text: 'Most series exist only with revised values, which favours the model in the test.' },
            { title: 'Some models were dropped', text: 'They looked good, but their results did not repeat.' },
          ]} />
        }
      >
        <p>{pt
          ? 'A secção começaria pelos dados oficiais. A estimativa do PIB é o número menos certo.'
          : 'The section would open with official data. The GDP estimate is the least certain number.'}</p>
      </MethodStep>
      <Disclosure className="mb-14" summary={pt ? 'Os números da animação' : 'The animation’s figures'}>
        <div className="py-6">
          <StepFigure
            title={pt ? 'Erro do modelo por cada 1 de erro do método simples' : 'The model’s error for each 1 of the simple method’s'}
            source={pt
              ? 'Teste interno com os dados disponíveis até julho de 2026, sobre os trimestres de 2005 a 2025, sem 2020. O método simples (um AR(1)) estima o trimestre a partir do anterior.'
              : 'Internal test on the data available up to July 2026, over the quarters from 2005 to 2025, without 2020. The simple method (an AR(1)) estimates the quarter from the previous one.'}
          >
            <dl className="border-t border-ink">
              {months.map((m, i) => (
                <div key={m.label} className="grid gap-x-8 gap-y-1 border-b border-rule py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                  <dt className="text-[15px] leading-[22px] text-ink"><span className="font-semibold">{m.label}</span><span className="mt-0.5 block text-[13px] leading-[19px] text-graphite">{m.note}</span></dt>
                  <dd className="min-w-0">
                    <span aria-hidden="true" className="relative block h-7">
                      <span className="absolute inset-x-0 top-1/2 border-t border-rule" />
                      <span className="absolute inset-y-0 border-l border-dashed border-ink" style={{ left: onScale(1, SCALE.lo, SCALE.hi) }} />
                      <span className="absolute top-1/2 border-t-2 border-ink" style={{ left: onScale(RELATIVE_ERROR[i], SCALE.lo, SCALE.hi), width: `calc(${onScale(1, SCALE.lo, SCALE.hi)} - ${onScale(RELATIVE_ERROR[i], SCALE.lo, SCALE.hi)})` }} />
                      <i className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 bg-ink" style={{ left: onScale(RELATIVE_ERROR[i], SCALE.lo, SCALE.hi) }} />
                    </span>
                    <span className="relative flex text-[14px] leading-5 text-ink tnum">
                      <b className="font-semibold">{num(RELATIVE_ERROR[i])}</b>
                      <span className="absolute -translate-x-1/2 whitespace-nowrap text-[12px] text-graphite" style={{ left: onScale(1, SCALE.lo, SCALE.hi) }}>{pt ? '1, igual' : '1, the same'}</span>
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </StepFigure>
        </div>
      </Disclosure>
      <MethodDetails
        source={source}
        components={components}
        options={options}
        title={pt ? 'Em detalhe' : 'In detail'}
        lede={pt ? 'As fontes, o teste e um glossário.' : 'The sources, the test and a glossary.'}
      />
    </>
  );
}
