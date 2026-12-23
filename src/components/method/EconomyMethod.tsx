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
      { label: '1.º mês', note: 'Combinação de dois modelos.' },
      { label: '2.º mês', note: 'Os mesmos dois mais um indicador do sentimento económico escolhido entre 19. Corrigido para essa escolha, o ganho não é significativo a 5%.' },
      { label: '3.º mês', note: 'O ganho não é significativo a 5%. Sem o ressalto de 2021, ficaria perto de 0,9.' },
    ]
    : [
      { label: 'Month 1', note: 'Two models combined.' },
      { label: 'Month 2', note: 'The same two models plus an economic sentiment indicator picked from 19. Adjusted for that choice, the gain is not significant at 5%.' },
      { label: 'Month 3', note: 'Not significant at 5%. Without the 2021 rebound, it would sit near 0.9.' },
    ];
  const labels = pt
    ? [
      { name: 'Dado oficial', whose: 'Do INE, Eurostat, Banco de Portugal ou IEFP', text: 'O número divulgado, com a data a que se refere.' },
      { name: 'Leitura', whose: 'Nossa, com base em dados oficiais já publicados', text: 'Um retrato do momento, como o risco atual de recessão.' },
      { name: 'Estimativa indicativa', whose: 'De um modelo', text: 'Um número que ainda não saiu, como o PIB do trimestre em curso.' },
      { name: 'Previsão', whose: 'De um modelo, sobre o futuro', text: 'Publicada com o seu intervalo.' },
    ]
    : [
      { name: 'Official data', whose: 'From INE, Eurostat, Banco de Portugal or IEFP', text: 'The published figure, with its reference date.' },
      { name: 'Reading', whose: 'Ours, built from published official figures', text: 'A snapshot of the present, such as current recession risk.' },
      { name: 'Indicative estimate', whose: 'From a model', text: 'A figure not yet out, such as this quarter’s GDP.' },
      { name: 'Forecast', whose: 'From a model, looking ahead', text: 'Published with its range.' },
    ];

  return (
    <>
      <EconomyStory errors={RELATIVE_ERROR.map(e => Math.round(e * 100))} locale={locale}>
        <Beat id={pt ? 'as-series' : 'the-series'} title={pt ? 'O que já se sabe antes do PIB' : 'What comes out before GDP'}>
          <p>{pt
            ? 'O PIB de um trimestre só sai um mês depois de esse trimestre acabar. Até lá, a economia já deixou rasto noutras estatísticas públicas que saem todos os dias ou todos os meses. O protótipo reunia cerca de 210 dessas séries para estimar o trimestre ainda em curso.'
            : 'Official GDP for a quarter arrives only a month after it closes. Before then, daily and monthly public series are already coming out, and the prototype gathered about 210 of them to estimate a quarter while it was still under way.'}</p>
        </Beat>
        <Beat id={pt ? 'voltar-atras' : 'going-back'} long title={pt ? '80 trimestres sem ver o futuro' : '80 quarters without hindsight'}>
          <p>{pt
            ? 'Para testar o protótipo, fizemo-lo percorrer 80 trimestres do passado, um a um. Em cada trimestre, o modelo só podia ver os dados já publicados naquela data.'
            : 'To test the prototype, we ran it through 80 past quarters in turn. At each point, the model could only see figures that had already been published.'}</p>
          <p>{pt ? 'Depois comparámos cada estimativa com a primeira publicação do PIB, sempre que esse registo antigo está disponível, porque as revisões posteriores ainda não existiam na altura.' : 'We then checked each estimate against the first official release of GDP wherever those past records exist, since later revisions were not yet known at the time.'}</p>
        </Beat>
        <Beat id="contra-a-referencia" long title={pt ? 'Pouco melhor do que um método simples' : 'Barely ahead of a simple method'}>
          <p>{pt
            ? 'A fasquia era um método simples que estima cada trimestre apenas a partir do anterior. Ao longo desses 80 trimestres, o protótipo errou um pouco menos, sobretudo perto do fim do trimestre, quando já há mais indicadores disponíveis.'
            : 'The benchmark was a simple method that projects each quarter from the previous one alone. Over those 80 quarters the prototype missed by slightly less, mainly late in the quarter once more official figures were out.'}</p>
          <p>{pt
            ? <>Mas no primeiro trimestre avaliado a seguir, o 1.º de 2026, <b>todos os modelos erraram mais do que o método simples</b>.</>
            : <>Yet in the first quarter scored afterwards, Q1 2026, <b>every model missed by more than the simple method</b>.</>}</p>
        </Beat>
      </EconomyStory>
      <div className="mt-14" />
      <MethodStep
        id="quatro-selos"
        title={pt ? 'Quatro selos para distinguir cada número' : 'Four labels to tell numbers apart'}
        figure={
          <StepFigure title={pt ? 'Do mais certo ao menos certo' : 'From most certain to least'}>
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
          ? 'Uma estatística oficial e uma estimativa de modelo têm graus de certeza muito diferentes. Cada número na secção levaria por isso um selo a indicar se é um dado oficial ou uma estimativa.'
          : 'An official release and a model estimate carry very different weight. Every figure in the section would have a label showing whether it is official data or an estimate.'}</p>
      </MethodStep>
      <MethodStep
        id="limites-da-economia"
        title={pt ? 'O PIB estimado ficaria para o fim' : 'The GDP estimate would sit at the bottom'}
        figure={
          <LeftOut items={pt ? [
            { title: 'O próprio PIB é revisto', text: 'Entre a primeira divulgação e os números mais recentes, o valor oficial costuma mexer cerca de 0,3 pontos percentuais.' },
            { title: 'Só há 80 trimestres no teste', text: 'Numa amostra tão curta, uma vantagem pequena confunde-se facilmente com o acaso.' },
            { title: 'Faltam as versões antigas', text: 'A maioria das séries só existe já revista, o que dá uma ajuda ao modelo no teste.' },
            { title: 'Alguns modelos ficaram de fora', text: 'Pareciam promissores, mas os resultados não se repetiram.' },
          ] : [
            { title: 'Official GDP gets revised', text: 'Between its first release and the latest figures, official GDP typically shifts by about 0.3 percentage points.' },
            { title: 'Only 80 quarters in the test', text: 'With a sample that short, a small edge is hard to separate from luck.' },
            { title: 'Past versions are missing', text: 'Most series exist only in revised form, which flatters the model in the test.' },
            { title: 'Some models were dropped', text: 'They looked promising, then failed to repeat those results.' },
          ]} />
        }
      >
        <p>{pt
          ? 'A secção abriria com os dados oficiais já publicados. Por ser o número menos seguro, a estimativa do PIB ficaria para o fim.'
          : 'The section would open with official figures already out. Because the quarterly GDP estimate is the least certain number, it would come last.'}</p>
      </MethodStep>
      <Disclosure className="mb-14" summary={pt ? 'Os números do teste' : 'The test figures'}>
        <div className="py-6">
          <StepFigure
            title={pt ? 'Erro do modelo por cada 1 do método simples' : 'Model error relative to the simple method'}
            source={pt
              ? 'Teste interno com os dados disponíveis até julho de 2026, nos trimestres de 2005 a 2025, sem 2020. O método simples é um AR(1), que estima cada trimestre a partir do anterior.'
              : 'Internal test on data available up to July 2026, covering 2005 to 2025 without 2020. The simple method is an AR(1), which estimates each quarter from the previous one.'}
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
                      <span className="absolute -translate-x-1/2 whitespace-nowrap text-[12px] text-graphite" style={{ left: onScale(1, SCALE.lo, SCALE.hi) }}>{pt ? '1, igual' : '1, equal'}</span>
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
        lede={pt ? '' : ''}
      />
    </>
  );
}
