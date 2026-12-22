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
      { label: '2.º mês', note: 'Os mesmos, com o sentimento económico. Foi o melhor de 19 candidatos, e isso conta: não é significativo a 5%.' },
      { label: '3.º mês', note: 'Não é significativo a 5%. Sem o ressalto de 2021, fica por 0,9.' },
    ]
    : [
      { label: 'Month 1', note: 'Two models combined.' },
      { label: 'Month 2', note: 'The same two, with economic sentiment. It was the best of 19 candidates, and that counts: it is not significant at 5%.' },
      { label: 'Month 3', note: 'Not significant at 5%. Without the 2021 rebound, it is about 0.9.' },
    ];
  const labels = pt
    ? [
      { name: 'Dado oficial', whose: 'Do INE, do Eurostat, do Banco de Portugal ou do IEFP', text: 'Copiado tal e qual, com a sua data.' },
      { name: 'Leitura', whose: 'Nossa, sobre dados já publicados', text: 'Um resumo do presente. Não prevê nada.' },
      { name: 'Estimativa indicativa', whose: 'De um modelo', text: 'Um valor que ainda não saiu. O que conta é o do INE.' },
      { name: 'Previsão', whose: 'De um modelo, sobre o futuro', text: 'Sempre com o intervalo à vista, nunca só um número.' },
    ]
    : [
      { name: 'Official figure', whose: 'INE’s, Eurostat’s, Banco de Portugal’s or IEFP’s', text: 'Copied as it stands, with its date.' },
      { name: 'Reading', whose: 'Ours, from figures already published', text: 'A summary of the present. It forecasts nothing.' },
      { name: 'Indicative estimate', whose: 'A model’s', text: 'A value not out yet. The one that counts is INE’s.' },
      { name: 'Forecast', whose: 'A model’s, about the future', text: 'Always with its range in view, never a number alone.' },
    ];

  return (
    <>
      <EconomyStory errors={RELATIVE_ERROR.map(e => Math.round(e * 100))} locale={locale}>
        <Beat id={pt ? 'as-series' : 'the-series'} title={pt ? 'Muitos sinais, cada um a seu tempo' : 'Many signals, each on its own clock'}>
          <p>{pt
            ? 'O PIB de um trimestre só sai um mês depois de ele acabar. Até lá, há sinais: uns saem todos os dias, outros todos os meses. O protótipo juntava cerca de 210.'
            : 'A quarter’s GDP comes out only a month after it ends. Until then there are signals: some come daily, others monthly. The prototype brought about 210 together.'}</p>
        </Beat>
        <Beat id={pt ? 'voltar-atras' : 'going-back'} long title={pt ? 'Voltar atrás, sem ver o futuro' : 'Going back, without seeing the future'}>
          <p>{pt
            ? 'Para o pôr à prova, repetimos 80 trimestres um a um. Em cada um, o modelo só via o que já tinha saído nessa altura.'
            : 'To put it to the test, we replayed 80 quarters one by one. In each, the model saw only what was already out at the time.'}</p>
          <p>{pt ? 'Depois comparámos a estimativa com a primeira publicação do PIB, onde ela existe.' : 'Then we compared the estimate with GDP as first published, where that exists.'}</p>
        </Beat>
        <Beat id="contra-a-referencia" long title={pt ? 'Tinha de bater uma conta simples' : 'It had to beat a simple sum'}>
          <p>{pt
            ? 'A conta simples estima um trimestre só a partir do anterior. O modelo errava um pouco menos, e menos ainda com o trimestre a chegar ao fim.'
            : 'The simple sum estimates a quarter from the one before and nothing else. The model missed by a little less, and by less still as the quarter neared its end.'}</p>
          <p>{pt
            ? <>O ganho foi modesto. E no primeiro trimestre avaliado depois disso, o 1.º de 2026, <b>todos os modelos perderam para a conta simples</b>.</>
            : <>The gain was modest. And in the first quarter scored afterwards, 2026 Q1, <b>every model lost to the simple sum</b>.</>}</p>
        </Beat>
      </EconomyStory>
      <div className="mt-14" />
      <MethodStep
        id="quatro-selos"
        title={pt ? 'Cada número diria de quem é' : 'Each number would say whose it is'}
        figure={
          <StepFigure title={pt ? 'Os quatro selos, do mais certo ao menos certo' : 'The four labels, from the most certain to the least'}>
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
          ? 'Numa página de economia, um valor do INE e um palpite de um modelo parecem iguais. Aqui não poderiam parecer.'
          : 'On an economy page, a figure from INE and a model’s guess look the same. Here they could not.'}</p>
      </MethodStep>
      <MethodStep
        id="limites-da-economia"
        title={pt ? 'O PIB do trimestre ficaria para o fim' : 'Quarterly GDP would come last'}
        figure={
          <LeftOut items={pt ? [
            { title: 'O próprio valor oficial muda', text: 'Entre a primeira publicação e a mais recente, o PIB trimestral muda tipicamente cerca de 0,3 pontos percentuais.' },
            { title: 'Oitenta trimestres são poucos', text: 'Muitos resultados honestos ficam em «modesto, não significativo».' },
            { title: 'Faltam as versões antigas', text: 'A maioria das séries só existe com os valores revistos, o que favorece o modelo no teste.' },
            { title: 'O que não aguenta sai', text: 'Modelos que pareciam bons foram retirados quando os números não se repetiram.' },
          ] : [
            { title: 'The official figure itself moves', text: 'Between its first release and the latest, quarterly GDP typically changes by about 0.3 percentage points.' },
            { title: 'Eighty quarters are few', text: 'Many honest results end up as “modest, not significant”.' },
            { title: 'Past versions are missing', text: 'Most series exist only with revised values, which favours the model in the test.' },
            { title: 'What does not hold goes', text: 'Models that looked good were dropped when their numbers did not repeat.' },
          ]} />
        }
      >
        <p>{pt
          ? 'A secção começaria pelas leituras de dados oficiais. A estimativa do PIB seria o número com menos autoridade da página.'
          : 'The section would open with readings of official data. The GDP estimate would be the least authoritative number on the page.'}</p>
      </MethodStep>
      <Disclosure className="mb-14" summary={pt ? 'Os números da animação' : 'The animation’s figures'}>
        <div className="py-6">
          <StepFigure
            title={pt ? 'Erro do modelo por cada 1 de erro da conta simples' : 'The model’s error for each 1 of the simple sum’s'}
            source={pt
              ? 'Teste interno com os dados disponíveis até julho de 2026, sobre os trimestres de 2005 a 2025, sem 2020. A conta simples (um AR(1)) estima o trimestre a partir do anterior.'
              : 'Internal test on the data available up to July 2026, over the quarters from 2005 to 2025, without 2020. The simple sum (an AR(1)) estimates the quarter from the previous one.'}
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
        lede={pt ? 'As fontes, o teste por inteiro, os limites e um glossário.' : 'The sources, the test in full, the limits and a glossary.'}
      />
    </>
  );
}
