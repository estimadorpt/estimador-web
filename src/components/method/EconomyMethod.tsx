import type { MDXRemoteProps } from 'next-mdx-remote/rsc';
import { onScale } from '@/components/instrument';
import { LeftOut, MethodDetails, MethodPath, MethodStep, StepFigure } from './parts';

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
      <div className="mb-10">
        <MethodPath
          label={pt ? 'O caminho de um número' : 'The path of a number'}
          stops={[
            { href: '#quatro-selos', figure: '4', label: pt ? 'selos dizem o que cada número é' : 'labels say what each number is' },
            { href: '#contra-a-referencia', figure: '80', label: pt ? 'trimestres para pôr o modelo à prova' : 'quarters to put the model to the test' },
            { href: '#limites-da-economia', figure: `±${num(0.3, 1)} pp`, label: pt ? 'é o que o próprio INE costuma rever' : 'is what INE itself usually revises' },
          ]}
        />
      </div>
      <MethodStep
        id="quatro-selos"
        n={1}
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
        <p>{pt ? 'Os dados viriam de cerca de 210 séries públicas.' : 'The data would come from about 210 public series.'}</p>
      </MethodStep>
      <MethodStep
        id="contra-a-referencia"
        n={2}
        title={pt ? 'O modelo tinha de bater uma conta simples' : 'The model had to beat a simple sum'}
        figure={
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
        }
      >
        <p>{pt
          ? 'Repetimos 80 trimestres como se fosse em tempo real, e comparámos cada estimativa com a primeira publicação do PIB, onde ela existe.'
          : 'We replayed 80 quarters as if in real time, and compared each estimate with GDP as first published, where that exists.'}</p>
        <p>{pt
          ? <>O ganho foi modesto. E no primeiro trimestre avaliado depois disso, o 1.º de 2026, <b>todos os modelos perderam para a conta simples</b>.</>
          : <>The gain was modest. And in the first quarter scored afterwards, 2026 Q1, <b>every model lost to the simple sum</b>.</>}</p>
      </MethodStep>
      <MethodStep
        id="limites-da-economia"
        n={3}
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
