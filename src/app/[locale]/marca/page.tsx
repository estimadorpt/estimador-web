import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/metadata';
import { PREVIEW_SIZE, readPreviews, resolvePreview, siteImage, type PreviewImage } from '@/lib/previews';
import { Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import { PageHero } from '@/components/PageHero';
import { RevisedDate } from '@/components/brand/RevisedDate';
import { TextLink } from '@/components/brand/TextLink';
import { Action } from '@/components/brand/Action';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { MarkLoading } from '@/components/brand/MarkLoading';
import { CONTAINER_CLASS } from '@/components/brand/Container';
import { RulerEdge } from '@/components/instrument/RulerEdge';
import { LogoHorizontal, Mark, MarkSmall } from '@/components/Logo';
import { Disclosure } from '@/components/viz/Disclosure';
import { ChartTable } from '@/components/viz/ChartTable';
import { SERIES } from '@/components/viz/theme';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, Lock, Menu, Search, X } from 'lucide-react';
import { Coupon, type CouponFixture } from '@/components/football/Coupon';
import {
  BandGlyph, ChannelHead, ChartTabs, IntervalBand, NoMargin, NowGlyph, PosHist, ProbBar, ReadingRule, Register, Ruler, TickGlyph,
} from '@/components/instrument';
import { Chapter, DoDont, ExampleTag, MarkConstruction, Part, Rules, Specimen, Swatch, tr, type Copy } from '@/components/design-system/parts';
import { ChoiceSpecimen } from '@/components/design-system/ChoiceSpecimen';
import { BRAND, MARK_BAND, MARK_LEFT, MARK_RIGHT } from '@/lib/brand';
import { BRAND_BIO, BRAND_DESCRIPTOR, BRAND_LINE } from '@/lib/brand/descriptor';
import { WORDMARK_WIDTH } from '@/lib/brand/wordmark';
import { partyColors } from '@/lib/config/colors';
import { teamColorOnPaper, teamDisplayName } from '@/lib/config/football';
import { formatPercent, formatPp, formatReadingTime, matchLabel } from '@/lib/football-format';
import { formatElectionProbability } from '@/lib/election-display';
import { formatCount } from '@/lib/population/format';
import { formatSignedNumber, ordinal } from '@/lib/typography';
import { setRequestLocale } from '@/i18n/request-locale';

/** The guide's own revision date (RevisedDate in the hero). */
const REVISED = '2026-12-23';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  return createPageMetadata({
    locale,
    path: '/marca',
    title: locale === 'pt' ? 'Sistema de desenho' : 'Design system',
    description: locale === 'pt'
      ? 'Como se desenha o estimador.pt: princípios, as três marcas, a assinatura, cor, tipografia, números, componentes, gráficos, escrita e ficheiros.'
      : 'How estimador.pt is designed: principles, the three marks, the signature, colour, typography, numbers, components, charts, writing and files.',
    index: false,
  });
}

const CHAPTERS: ReadonlyArray<readonly [id: string, Copy]> = [
  ['principios', ['Princípios', 'Principles']],
  ['regra', ['A regra de leitura', 'The reading rule']],
  ['assinatura', ['A assinatura', 'The signature']],
  ['cor', ['Cor', 'Colour']],
  ['tipo', ['Tipografia', 'Typography']],
  ['numeros', ['Números e datas', 'Numbers and dates']],
  ['grelha', ['Grelha, filetes e espaço', 'Grid, rules and space']],
  ['instrumentos', ['Instrumentos', 'Instruments']],
  ['componentes', ['Componentes', 'Components']],
  ['graficos', ['Gráficos e tabelas', 'Charts and tables']],
  ['escrita', ['Escrita', 'Writing']],
  ['partilha', ['Partilha e redes', 'Sharing and social']],
  ['acessibilidade', ['Acessibilidade', 'Accessibility']],
  ['ficheiros', ['Ficheiros', 'Files']],
];
const chapterTitle = (id: string, pt: boolean) => tr(pt, CHAPTERS.find(([key]) => key === id)![1]);
const chapterNumber = (id: string) => CHAPTERS.findIndex(([key]) => key === id) + 1;

const LOGO_FILES: ReadonlyArray<readonly [string, Copy]> = [
  ['brand/estimador-logo.svg', ['Assinatura a tinta sobre fundo transparente', 'Signature in ink on transparent ground']],
  ['brand/estimador-logo-paper.svg', ['Assinatura branca sobre fundo transparente (para fundos escuros)', 'White signature on transparent ground (for dark grounds)']],
  ['brand/estimador-logo@4x.png', ['Assinatura em PNG (4×)', 'Signature as PNG (4×)']],
  ['brand/estimador-logo-paper@4x.png', ['Assinatura branca em PNG (4×)', 'White signature as PNG (4×)']],
  ['brand/estimador-mark.svg', ['Símbolo (48 × 24)', 'Mark (48 × 24)']],
  ['brand/estimador-mark-paper.svg', ['Símbolo branco', 'White mark']],
  ['brand/estimador-mark-small.svg', ['Símbolo reduzido (32 × 32, abaixo de 24 px)', 'Small mark (32 × 32, below 24px)']],
  ['brand/estimador-app-icon.svg', ['Ícone de app branco sobre tinta', 'App icon in white on ink']],
  ['brand/estimador-app-icon-512.png', ['Ícone de app em PNG (512 px)', 'App icon as PNG (512px)']],
];

const KIT: ReadonlyArray<readonly [string, string, Copy]> = [
  ['branding/profile-picture-1024.png', '1024 × 1024', ['Imagem de perfil, símbolo a tinta sobre amarelo', 'Profile picture, mark in ink on yellow']],
  ['branding/profile-header-1500x600.png', '1500 × 600', ['Cabeçalho para X e Bluesky', 'Header for X and Bluesky']],
  ['branding/linkedin-cover-2256x420.png', '2256 × 420', ['Capa para LinkedIn', 'LinkedIn cover']],
  ['branding/linkedin-post-light.png', '1200 × 1200', ['Publicação quadrada', 'Square post']],
  ['branding/post-1600x900-light.png', '1600 × 900', ['Publicação 16:9', '16:9 post']],
  ['branding/story-1080x1920-light.png', '1080 × 1920', ['Story', 'Story']],
];

/** One link preview per form of drawing, from the ones this build drew; the site's own where there are none (`npm run dev`). */
function currentPreviews(locale: string): Array<PreviewImage & { route: string }> {
  const drawn = Object.keys(readPreviews()?.[locale] ?? {});
  const shown = ['/', '/eleicoes/proximas-legislativas', '/eleicoes/proximas-legislativas/circulos', '/eleicoes/simulador', '/desporto/liga', '/desporto/liga/jogo-previsoes', '/populacao']
    .filter(route => drawn.includes(route));
  return [...shown.map(route => ({ route, ...resolvePreview(readPreviews(), locale, route) })), { route: '/sobre', ...siteImage(locale) }];
}

export default async function DesignSystemPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== 'en';
  const lang = pt ? 'pt' : 'en';
  const ex = <ExampleTag pt={pt} />;

  // Illustrative instruments: generic clubs, so a screenshot never reads as a forecast.
  const clubs = pt ? ['Clube A', 'Clube B', 'Clube C'] : ['Club A', 'Club B', 'Club C'];
  const bands = [
    { name: clubs[0], share: 0.48, now: 24, lo: 72, md: 81, hi: 90, hist: [0.48, 0.3, 0.14, 0.05, 0.02, 0.01] },
    { name: clubs[1], share: 0.31, now: 19, lo: 68, md: 78, hi: 87, hist: [0.31, 0.36, 0.2, 0.08, 0.03, 0.02] },
    { name: clubs[2], share: 0.2, now: 17, lo: 66, md: 76, hi: 85, hist: [0.2, 0.28, 0.33, 0.12, 0.05, 0.02] },
  ];
  const fixtures: CouponFixture[] = [
    {
      home: clubs[0], away: clubs[2], matchday: 9, kickoff: '2026-10-18T19:30:00Z', kickoffConfirmed: true,
      p_home: 0.52, p_draw: 0.26, p_away: 0.22,
      scenario: {
        home_team: clubs[0], away_team: clubs[2],
        conditionals: {
          H: { n_sims: 50000, teams: { [clubs[0]]: { p_champion: 0.55, p_top3: 0.9, p_relegation: 0 }, [clubs[2]]: { p_champion: 0.15, p_top3: 0.6, p_relegation: 0 } } },
          D: { n_sims: 50000, teams: { [clubs[0]]: { p_champion: 0.43, p_top3: 0.86, p_relegation: 0 }, [clubs[2]]: { p_champion: 0.2, p_top3: 0.65, p_relegation: 0 } } },
          A: { n_sims: 50000, teams: { [clubs[0]]: { p_champion: 0.39, p_top3: 0.82, p_relegation: 0 }, [clubs[2]]: { p_champion: 0.27, p_top3: 0.72, p_relegation: 0 } } },
        },
      },
    },
    {
      home: clubs[1], away: pt ? 'Clube D' : 'Club D', matchday: 9, kickoff: '2026-10-19T17:00:00Z', kickoffConfirmed: false,
      p_home: 0.71, p_draw: 0.18, p_away: 0.11, scenario: null,
    },
  ];

  const previews = currentPreviews(locale);
  const contentsCols = 'grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <PageHero
          measure="wide"
          eyebrow={pt ? 'Sistema de desenho' : 'Design system'}
          title={pt ? 'O estimador.pt desenha-se como um instrumento de medida' : 'estimador.pt is drawn as a measuring instrument'}
          lede={pt
            ? 'O site usa tinta preta sobre branco, linhas de 1 px entre secções, uma só forma para os dados e três marcas usadas da mesma maneira em todas as páginas. Esta página reúne as regras de desenho, escrita e componentes, com exemplos feitos pelos próprios componentes do site.'
            : 'The site uses black ink on white, 1px lines between sections, one shape for data and three marks used the same way on every page. This page brings together the design, writing and component rules, using the site’s own live components as examples.'}
          meta={<RevisedDate date={REVISED} locale={locale} />}
        />

        <div className={`${CONTAINER_CLASS} pb-24`}>
          <nav aria-label={pt ? 'Capítulos' : 'Chapters'} className="mt-2 border-t border-ink">
            <ol className={contentsCols}>
              {CHAPTERS.map(([id, title], i) => (
                <li key={id} className="border-b border-grid">
                  <a href={`#${id}`} className="flex min-h-11 items-center gap-3 text-sm no-underline hover:underline">
                    <span className="disp w-7 text-sm text-graphite">§{i + 1}</span>{tr(pt, title)}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* §1 Principles */}
          <Chapter id="principios" n={chapterNumber('principios')} title={chapterTitle('principios', pt)}
            lede={pt
              ? 'Oito regras decidem quase tudo no desenho das páginas. Antes de acrescentar um elemento, procura-se o que já faz esse trabalho.'
              : 'Eight rules settle almost every design choice on the site. Before adding an element, look for the one that already does the job.'}>
            <ol className="grid gap-x-10 border-t border-ink md:grid-cols-2">
              {([
                [['Cada secção é um instrumento.', 'Each section is an instrument.'], ['Abre com uma linha preta, o nome e a data. A página lê-se de cima para baixo como um painel de medida.', 'It opens with a black line, a name and a date. A page reads top to bottom like a panel of measurements.']],
                [['Os dados são quadrados.', 'Data is drawn as squares.'], ['Cada quadrado é uma coisa contada ou colocada: um resultado, um deputado, uma sondagem, uma pessoa em cem, o fim de uma linha. Não há círculos.', 'Each square is one thing counted or placed: a result, a seat, a poll, a person out of a hundred, the end of a line. There are no circles.']],
                [['Títulos com conclusões.', 'Headlines state findings.'], ['O título dá o resultado em palavras diretas. As contagens entram na frase seguinte. Só há perguntas quando se pergunta mesmo algo ao leitor.', 'The headline gives the result in plain words. The counts follow in the standfirst. Questions appear only when the page asks the reader something.']],
                [['A incerteza vê-se no desenho.', 'Uncertainty is drawn.'], ['Mostra-se com uma banda e o intervalo impresso ao lado, em vez de texto vago sobre cautela.', 'It is shown with a band and the printed range beside it, rather than vague hedging prose.']],
                [['Tinta sobre branco.', 'Ink on white.'], ['A página usa preto, branco e filetes cinzentos. A cor fica para os dados (clubes, partidos e séries). O amarelo marca apenas a margem do modelo.', 'The page uses black, white and grey rules. Colour belongs to the data (clubs, parties and series). Yellow marks the model’s margin and nothing else.']],
                [['Tudo tem data e fonte.', 'Everything is dated and sourced.'], ['As datas são absolutas, à hora de Lisboa. Cada gráfico inclui título, fonte, data, ligação à metodologia e tabela completa.', 'Dates are absolute, in Lisbon time. Every chart carries a title, a source, a date, a methodology link and a full table twin.']],
                [['Uma ação por secção.', 'One action per section.'], ['Cada bloco pede no máximo uma coisa ao leitor, como procurar a freguesia, escolher o clube ou abrir a metodologia.', 'Each block asks at most one thing of the reader, such as finding a parish, picking a club or opening the methodology.']],
                [['Sem enfeites.', 'No ornament.'], ['Não há pílulas, emblemas de clubes, etiquetas em maiúsculas espaçadas, sombras, cantos redondos, gradientes nem emoji. A única decoração é a aresta da régua no cabeçalho e no rodapé.', 'There are no pills, club crests, letter-spaced uppercase labels, shadows, rounded corners, gradients or emoji. The only decoration is the ruler edge in the header and footer.']],
              ] as const).map(([title, body], i) => (
                <li key={i} className="grid grid-cols-[32px_minmax(0,1fr)] border-b border-grid py-3.5">
                  <span className="disp text-base">{i + 1}</span>
                  <span><b className="font-semibold">{tr(pt, title)}</b> <span className="text-graphite">{tr(pt, body)}</span></span>
                </li>
              ))}
            </ol>
          </Chapter>

          {/* §2 The reading rule */}
          <Chapter id="regra" n={chapterNumber('regra')} title={chapterTitle('regra', pt)}
            lede={pt
              ? 'Três marcas cobrem tudo o que o site mede. Aparecem por completo no rodapé e em versão curta debaixo dos gráficos que as usam.'
              : 'Three marks cover everything the site measures. They appear in full in the footer and in short form under charts that use them.'}>
            <div className="grid gap-x-10 gap-y-8 md:grid-cols-3">
              <Specimen name={pt ? 'Quadrado preto' : 'Black square'} code="<NowGlyph />, IntervalBand now">
                <p className="flex items-center gap-3 text-base"><span className="inline-block size-4 bg-ink" aria-hidden="true" />{pt ? 'O que aconteceu.' : 'What happened.'}</p>
                <p className="mt-2 text-sm leading-[19px] text-graphite">{pt ? 'Os pontos de um clube até agora, o resultado de um jogo ou uma contagem já observada.' : 'A club’s points so far, a match result or a count already observed.'}</p>
              </Specimen>
              <Specimen name={pt ? 'Banda amarela' : 'Yellow band'} code="<IntervalBand />">
                <IntervalBand lo={35} md={52} hi={70} min={0} max={100} label={pt ? 'Exemplo de banda de 35 a 70, mediana 52' : 'Example band from 35 to 70, median 52'} />
                <p className="mt-2 text-sm leading-[19px] text-graphite">{pt ? 'A margem do modelo. Salvo indicação em contrário, marca um intervalo de 90%. Tem tampas finas a tinta e um traço para a mediana.' : 'The model’s margin. Unless labelled otherwise, it shows a 90% interval. It has thin ink caps and a tick for the median.'}</p>
              </Specimen>
              <Specimen name={pt ? 'Traço só' : 'Lone tick'} code="<NoMargin />">
                <NoMargin locale={locale} />
                <p className="mt-2 text-sm leading-[19px] text-graphite">{pt ? 'Uma única execução do modelo, sem margem de erro. Todos os números da população sintética trazem este sinal antes do primeiro valor.' : 'One run of the model, with no margin of error. Every synthetic-population figure carries this mark before the first value.'}</p>
              </Specimen>
            </div>
            <Part title={pt ? 'O quadrado' : 'The square'} note={pt ? 'A mesma forma serve para tudo o que se conta ou coloca. A cor diz o que é. Numa curva, como no parlamento, cada quadrado roda para ficar virado para o centro.' : 'The same shape is used for everything counted or placed. The colour says what it is. On a curve, as in the parliament chart, each square turns to face the centre.'}>
              <ul className="grid gap-x-10 border-t border-ink sm:grid-cols-2">
                {([
                  ['bg-ink', undefined, ['O que já aconteceu aparece a preto.', 'What has already happened is drawn in black.']],
                  ['', { backgroundColor: partyColors.PS }, ['Os dados aparecem na cor do partido, do clube ou da série.', 'The data is drawn in the colour of the party, club or series.']],
                  ['border-2 border-ink', undefined, ['O palpite ou a escolha do leitor aparece só com contorno.', 'The reader’s guess or pick is drawn in outline only.']],
                  ['border-2', { borderColor: partyColors.PS }, ['Um lugar em aberto aparece só com contorno na cor do partido.', 'An open seat is drawn in outline only, in the party’s colour.']],
                ] as const).map(([cls, style, text]) => (
                  <li key={text[0]} className="flex items-center gap-3 border-b border-grid py-3 text-sm">
                    <span className={`inline-block size-4 shrink-0 ${cls}`} style={style} aria-hidden="true" />{tr(pt, text)}
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                <Rules items={pt ? [
                  'Antes do nome de um partido, de um candidato ou de um clube vai um quadrado de 10 px na sua cor. Não se usam emblemas nem barras de cor.',
                  'A legenda usa os mesmos quadrados do gráfico. Se cada linha já traz o nome no fim, não há legenda.',
                  'Nenhum partido ou clube aparece a preto, para não se confundir com o que já aconteceu. O BE é bordô e os clubes que jogam de preto ficam a grafite.',
                  'Os mapas têm terra branca, contorno cinzento fino e quadrados por cima. O tracejado serve só para o mapa do tamanho das freguesias.',
                ] : [
                  'Before the name of a party, a candidate or a club goes a 10px square in their colour. There are no emblems and no coloured bars.',
                  'A key uses the same squares as the chart. If each line already has its name at the end, there is no key.',
                  'No party or club is drawn in black, so none is mistaken for what has already happened. BE is burgundy and clubs that play in black are graphite.',
                  'Maps have white land, a thin grey outline and squares on top. Hatching is only for the map of parish sizes.',
                ]} />
              </div>
            </Part>
            <Part title={pt ? 'A legenda' : 'The legend'} note={pt ? 'Completa no rodapé. Debaixo de um gráfico entra a versão curta, só com as marcas que esse gráfico usa.' : 'In full in the footer. Under a chart, the short version lists only the marks that chart uses.'}>
              <div className="grid gap-3 text-sm text-graphite">
                <ReadingRule locale={locale} />
                <ReadingRule locale={locale} variant="short" marks={['now', 'band']} />
              </div>
            </Part>
            <Part title={pt ? 'Variantes da banda' : 'Band variants'} note={pt ? 'Todas usam a escala da própria célula. Os limites min e max coincidem com a régua (Ruler) impressa por cima.' : 'All use the cell’s own scale. The min and max values match the Ruler printed above.'}>
              <div tabIndex={0} role="region" aria-label={pt ? 'Variantes da banda' : 'Band variants'} className="scroll-cue overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-ink text-left text-xs text-graphite">
                      <th scope="col" className="w-[38%] pb-1.5 pr-4 font-semibold">{pt ? 'Uso' : 'Use'}</th>
                      <th scope="col" className="pb-1.5 pr-4 font-semibold"><span className="block">{pt ? 'Pontos' : 'Points'}</span><Ruler min={0} max={100} minor={5} major={25} labels={[0, 25, 50, 75, 100]} className="mt-1" /></th>
                      <th scope="col" className="w-[28%] pb-1.5 font-semibold">{pt ? 'Propriedade' : 'Prop'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {([
                      [['Margem de 90%', '90% margin'], { lo: 62, md: 74, hi: 86 }, 'lo md hi'],
                      [['Com o que já aconteceu', 'With what happened'], { lo: 62, md: 74, hi: 86, now: 24 }, 'now'],
                      [['Com o resultado final', 'With the final outcome'], { lo: 62, md: 74, hi: 86, result: 79 }, 'result'],
                      [['Com um valor escolhido pelo leitor', 'With a value picked by the reader'], { lo: 40, md: 55, hi: 70, now: 58, pick: 47 }, 'pick'],
                      [['Atenuada (meio da tabela)', 'De-emphasised (mid-table)'], { lo: 40, md: 49, hi: 58, low: true }, 'low'],
                      [['Com uma linha de referência', 'With a reference line'], { lo: 30, md: 41, hi: 52, reference: 45 }, 'reference'],
                    ] as const).map(([label, props, code]) => (
                      <tr key={code} className="border-b border-grid">
                        <th scope="row" className="py-2 pr-4 text-left font-normal">{tr(pt, label)}</th>
                        <td className="py-2 pr-4"><IntervalBand min={0} max={100} {...props} /></td>
                        <td className="py-2 font-mono text-xs text-graphite">{code}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Part>
            <Part title={pt ? 'Regras' : 'Rules'}>
              <Rules items={pt ? [
                <>O amarelo (<code className="font-mono text-sm">--color-signal</code>, #ffd400) marca a margem do modelo e nada mais. Nunca se usa como destaque, botão, aviso ou cor de clube. Fora do site, é também o fundo dos perfis de X e LinkedIn. A versão atenuada (<code className="font-mono text-sm">--color-signal-low</code>) é a mesma banda com menos peso.</>,
                'A leitura nunca depende só do amarelo (contraste 1,4:1 sobre branco). As tampas a tinta, a mediana e o intervalo impresso ao lado transmitem o mesmo. Em cores forçadas, a banda desenha-se em CanvasText.',
                'Uma banda traz sempre o intervalo escrito ao lado ou na tabela gémea («82, 72–91»). Sem números, a banda seria apenas decoração.',
                'Quando várias linhas partilham um gráfico, a margem de cada uma é uma faixa clara na cor da própria linha. Essa faixa e a banda amarela são as duas únicas maneiras de desenhar uma margem.',
                'Não se desenham bandas quando a dispersão não representa incerteza do modelo. Os gráficos de título e despromoção da Liga não as levam, porque a variação entre blocos de 500 simulações não é uma margem de erro.',
                'A população sintética nunca leva banda, porque resulta de uma só execução. Traz o traço só e a nota de que as pessoas são inventadas antes do primeiro número.',
              ] : [
                <>The yellow (<code className="font-mono text-sm">--color-signal</code>, #ffd400) marks the model’s margin and nothing else. It is never used for highlights, buttons, warnings or club colours. Outside the site, it is also the background of the X and LinkedIn profiles. The low version (<code className="font-mono text-sm">--color-signal-low</code>) is the same band with less weight.</>,
                'Meaning never relies on yellow alone (1.4:1 contrast on white). The ink caps, the median tick and the printed range convey the same information. In forced colours, the band is drawn in CanvasText.',
                'A band always has its range written beside it or in the table twin (“82, 72–91”). Without numbers, a band is mere decoration.',
                'When several lines share a chart, each shows its margin as a pale tint of its own colour. That tint and the yellow band are the only two ways to draw a margin.',
                'No bands are drawn when the spread does not measure model uncertainty. The Liga title and relegation charts have none, because variation across 500-simulation blocks is not a margin of error.',
                'The synthetic population never carries a band, because it comes from a single run. It carries the lone tick and the note that the people are invented before the first figure.',
              ]} />
            </Part>
          </Chapter>

          {/* §3 The signature */}
          <Chapter id="assinatura" n={chapterNumber('assinatura')} title={chapterTitle('assinatura', pt)}
            lede={pt
              ? 'O símbolo desenha um intervalo como o resto do site: tampas quadradas nas hastes, uma banda de pontas retas e a ranhura da mediana ligeiramente à esquerda do centro. O nome usa IBM Plex Sans 700, com o .pt a cinzento. Há uma só cor e uma só assinatura. É a banda amarela das páginas desenhada a preto, com as mesmas pontas quadradas.'
              : 'The mark draws an interval the way the pages do: square caps on whiskers, a square-ended band and the median slot slightly left of centre. The name is set in IBM Plex Sans 700, with .pt in grey. There is one colour and one signature. It is the yellow band of the pages drawn in black, with the same square ends.'}>
            <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
              <Specimen name={pt ? 'Sobre branco' : 'On white'} code="<LogoHorizontal size={32} />">
                <div className="flex flex-col items-start gap-5 py-2">
                  <LogoHorizontal size={40} className="h-auto max-w-full" />
                  <LogoHorizontal size={24} />
                  <LogoHorizontal size={18} />
                </div>
              </Specimen>
              <Specimen name={pt ? 'Sobre tinta' : 'On ink'} code={'<LogoHorizontal tone="paper" />'}>
                <div className="flex flex-col items-start gap-5 bg-forest p-6">
                  <LogoHorizontal size={40} tone="paper" className="h-auto max-w-full" />
                  <LogoHorizontal size={24} tone="paper" />
                </div>
              </Specimen>
              <Specimen name={pt ? 'O símbolo' : 'The mark'} code="<Mark />, <MarkSmall />" note={pt ? 'Abaixo de 24 px usa-se o símbolo reduzido (32 × 32), com hastes mais curtas e banda mais alta, pensado para favicon e ícones de app.' : 'Below 24px, use the small mark (32 × 32). It has shorter whiskers and a taller band, built for favicons and app icons.'}>
                <div className="flex flex-wrap items-end gap-8">
                  <Mark height={48} color={BRAND.ink} />
                  <Mark height={24} color={BRAND.ink} />
                  <MarkSmall size={32} color={BRAND.ink} />
                  <MarkSmall size={16} color={BRAND.ink} />
                  <span className="inline-flex bg-forest p-2"><MarkSmall size={32} color={BRAND.paper} /></span>
                </div>
              </Specimen>
              <Specimen name={pt ? 'Em movimento' : 'In motion'} code="<MarkLoading />, .brand-link:hover" note={pt ? 'Ao passar o cursor pela assinatura, o intervalo abre duas unidades e fecha de novo. Quando algo está a carregar, a ranhura da mediana percorre a banda. Ambas as animações param com prefers-reduced-motion. Uma previsão já publicada nunca aparece «a estimar».' : 'On hover, the signature’s interval opens by two units and closes again. When something is loading, the median slot moves along the band. Both animations stop under prefers-reduced-motion. A published forecast is never shown as “estimating”.'}>
                <div className="flex items-center gap-8">
                  <a href="#assinatura" aria-label="estimador.pt" className="brand-link inline-flex"><LogoHorizontal size={28} /></a>
                  <MarkLoading height={28} color={BRAND.ink} label={pt ? 'A carregar' : 'Loading'} />
                </div>
              </Specimen>
            </div>
            <Part title={pt ? 'Construção' : 'Construction'} note={pt ? `O símbolo assenta numa grelha de 48 × 24 unidades. As tampas têm 2 × 10, as hastes 9 × 2, a banda 22 × 12 e a ranhura 2 × 8, entre as unidades 21 e 23 (o centro da banda fica na 24). Na assinatura, o nome começa na unidade 58 de uma caixa de ${WORDMARK_WIDTH} × 24. A geometria está em src/lib/brand/geometry.json e o nome em wordmark-paths.json. O comando npm run brand gera todos os ficheiros a partir daí.` : `The mark sits on a 48 × 24 unit grid. The caps are 2 × 10, the whiskers 9 × 2, the band 22 × 12 and the slot 2 × 8, from unit 21 to 23 (the centre of the band is 24). In the signature, the name starts at unit 58 of a ${WORDMARK_WIDTH} × 24 box. The geometry lives in src/lib/brand/geometry.json and the wordmark in wordmark-paths.json. Running npm run brand generates all files from them.`}>
              <MarkConstruction pt={pt} left={MARK_LEFT} band={MARK_BAND} right={MARK_RIGHT} />
            </Part>
            <Part title={pt ? 'Espaço e tamanhos' : 'Space and sizes'}>
              <Rules items={pt ? [
                'A margem livre à volta da assinatura é igual à altura da banda (12 unidades, metade da altura do símbolo) em todos os lados.',
                'O tamanho mínimo da assinatura é 18 px de altura no ecrã e 6 mm em impressão. Abaixo disso usa-se apenas o símbolo reduzido.',
                'No cabeçalho a assinatura tem 22 px de altura (18 px no telemóvel) e no rodapé tem 20 px. No cabeçalho liga sempre à página inicial, com o nome acessível «estimador.pt, página inicial».',
              ] : [
                'Keep clear space equal to the band’s height (12 units, half the mark’s height) on every side of the signature.',
                'The minimum height for the signature is 18px on screen and 6mm in print. Below that, use the small mark on its own.',
                'In the header the signature is 22px tall (18px on phones) and in the footer it is 20px. In the header it always links to the homepage, labelled “estimador.pt, home”.',
              ]} />
            </Part>
            <Part title={pt ? 'O que não fazer' : 'What not to do'}>
              <DoDont pt={pt} of={pt ? 'Assinatura' : 'Signature'} rows={pt ? [
                ['Tinta sobre branco, ou branco sobre tinta.', 'Usar amarelo, cor de clube ou de partido no símbolo.', 'O amarelo indica a margem do modelo. No símbolo, leria como dados.'],
                ['O nome desenhado a partir dos caminhos.', 'Escrever «estimador.pt» num tipo de letra do sistema ao lado do símbolo.', 'A assinatura não pode depender da fonte da página. O componente LogoHorizontal desenha caminhos.'],
                ['Uma única assinatura horizontal.', 'Criar versões empilhadas, em serifa ou com o nome de uma pessoa.', 'O site usa uma só assinatura. O nome do autor fica no rodapé e na página Sobre.'],
                ['Escalar mantendo a proporção.', 'Esticar, rodar, contornar ou acrescentar sombra.', 'O símbolo mantém sempre a sua geometria original.'],
              ] : [
                ['Ink on white, or white on ink.', 'Using yellow, a club colour or a party colour in the mark.', 'Yellow stands for the model’s margin. In the mark it would read as data.'],
                ['The name drawn from its paths.', 'Setting “estimador.pt” in a system font beside the mark.', 'The signature does not depend on the page’s font. LogoHorizontal draws vector paths.'],
                ['One horizontal signature.', 'Creating stacked, serif or named variants.', 'The site has one signature. The author’s name belongs in the footer and on About.'],
                ['Scaling in proportion.', 'Stretching, rotating, outlining or adding a drop shadow.', 'The mark always keeps its original geometry.'],
              ]} />
            </Part>
          </Chapter>

          {/* §4 Colour */}
          <Chapter id="cor" n={chapterNumber('cor')} title={chapterTitle('cor', pt)}
            lede={pt
              ? 'Branco, dois tons de tinta e dois cinzentos de linha constroem a página. O amarelo marca a margem do modelo e as restantes cores pertencem aos dados. Os tokens estão em src/app/globals.css e, para SVG, Plot e canvas, em BRAND (src/lib/brand). Os contrastes abaixo são calculados automaticamente.'
              : 'White, two inks and two line greys build the page. Yellow marks the model’s margin and all other colours belong to the data. The tokens live in src/app/globals.css and, for SVG, Plot and canvas, in BRAND (src/lib/brand). The contrast ratios below are calculated automatically.'}>
            <div className="grid gap-x-10 gap-y-10 lg:grid-cols-2">
              <Part title={pt ? 'Superfícies e filetes' : 'Surfaces and rules'} flush>
                <Swatch pt={pt} name={pt ? 'Papel' : 'Paper'} token="bg-paper" hex={BRAND.paper} use={pt ? 'O fundo de todas as páginas e painéis.' : 'The background of every page and panel.'} />
                <Swatch pt={pt} name={pt ? 'Campo' : 'Field'} token="bg-field" hex="#f4f4f4" use={pt ? 'Fundo ao passar o cursor e zonas rebaixadas.' : 'Hover states and sunken areas.'} />
                <Swatch pt={pt} name={pt ? 'Filete' : 'Rule'} token="border-rule" hex={BRAND.line} use={pt ? 'Linhas de 1 px que separam blocos.' : '1px lines that separate blocks.'} />
                <Swatch pt={pt} name={pt ? 'Grelha' : 'Grid'} token="border-grid" hex={BRAND.grid} use={pt ? 'Linhas horizontais de tabela e grelhas de gráfico.' : 'Table row lines and chart grids.'} />
              </Part>
              <Part title={pt ? 'Tinta' : 'Ink'} flush>
                <Swatch pt={pt} textual name={pt ? 'Tinta' : 'Ink'} token="text-ink, border-ink" hex={BRAND.ink} use={pt ? 'Texto principal, marcas, ações primárias, contornos dos controlos e a linha que abre cada secção.' : 'Primary text, marks, primary actions, control borders and the line that opens each section.'} />
                <Swatch pt={pt} textual name={pt ? 'Grafite' : 'Graphite'} token="text-graphite" hex={BRAND.muted} use={pt ? 'Texto secundário, etiquetas, texto de gráfico e o .pt da assinatura.' : 'Secondary text, labels, chart text and the .pt of the signature.'} />
                <Swatch pt={pt} textual name={pt ? 'Escala' : 'Scale'} token="--color-scale" hex={BRAND.faint} use={pt ? 'Marcas menores de régua e traços auxiliares. Nunca se usa em texto.' : 'Minor ruler ticks and auxiliary strokes. Never used for text.'} />
              </Part>
              <Part title={pt ? 'Sinal' : 'Signal'} flush>
                <Swatch pt={pt} name={pt ? 'Sinal' : 'Signal'} token="--color-signal" hex={BRAND.signal} use={pt ? 'A banda da margem do modelo e nada mais.' : 'The band of the model’s margin and nothing else.'} />
                <Swatch pt={pt} name={pt ? 'Sinal atenuado' : 'Low signal'} token="--color-signal-low" hex={BRAND.signalLow} use={pt ? 'A mesma banda com menos peso, usada no meio da tabela.' : 'The same band with less weight, used in mid-table rows.'} />
              </Part>
              <Part title={pt ? 'Subidas, descidas e avisos' : 'Rises, falls and warnings'} flush>
                <Rules items={pt ? [
                  <>Não há verde para subir nem vermelho para descer. A variação escreve-se com o sinal, a grafite: <span className="tnum text-graphite">{formatPp(0.031, locale)}, {formatPp(-0.018, locale)}</span>.</>,
                  <span key="w" className="block border-l border-ink pl-3">Um aviso é uma frase com uma linha preta de 1 px à esquerda, como esta.</span>,
                ] : [
                  <>There is no green for a rise and no red for a fall. A change is written with its sign, in graphite: <span className="tnum text-graphite">{formatPp(0.031, locale)}, {formatPp(-0.018, locale)}</span>.</>,
                  <span key="w" className="block border-l border-ink pl-3">A warning is a sentence with a 1px black line on the left, like this one.</span>,
                ]} />
              </Part>
            </div>
            <Part title={pt ? 'Cor dos dados' : 'Data colours'} note={pt ? 'Clubes e partidos têm paletas próprias. As séries genéricas são quatro, por ordem fixa, nunca repetidas nem usadas em texto. Quando a cor de um clube não atinge 3:1 sobre branco, a função teamColorOnPaper escurece-a até chegar lá. Assim, os amarelos do Estoril e do Arouca nunca se confundem com a banda do modelo.' : 'Clubs and parties keep their own colour maps. Generic series use four colours in a fixed order, never cycled and never used for text. When a club colour falls below 3:1 on white, teamColorOnPaper darkens it until it passes. That way, the yellows of Estoril and Arouca are never mistaken for the model’s band.'}>
              <div className="grid gap-x-10 gap-y-6 md:grid-cols-3">
                <div>
                  <p className="mb-2 text-sm font-semibold">{pt ? 'Séries (SERIES)' : 'Series (SERIES)'}</p>
                  <ul className="grid gap-1.5">
                    {SERIES.map((hex, i) => (
                      <li key={hex} className="flex items-center gap-3 text-sm"><span className="inline-block h-3 w-10" style={{ backgroundColor: hex }} aria-hidden="true" /><span className="font-mono text-xs text-graphite">{i + 1}, {hex}</span></li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold">{pt ? 'Clubes sobre branco' : 'Clubs on white'}</p>
                  <ul className="grid gap-1.5">
                    {['Porto', 'Sporting CP', 'Benfica', 'SC Braga', 'Estoril', 'Arouca'].map(team => (
                      <li key={team} className="flex items-center gap-3 text-sm"><span className="inline-block size-2.5" style={{ backgroundColor: teamColorOnPaper(team) }} aria-hidden="true" />{teamDisplayName(team)} <span className="font-mono text-xs text-graphite">{teamColorOnPaper(team)}</span></li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold">{pt ? 'Partidos (arquivo)' : 'Parties (archive)'}</p>
                  <ul className="grid gap-1.5">
                    {(['AD', 'PS', 'CH', 'IL', 'L', 'CDU', 'BE', 'PAN'] as const).map(party => (
                      <li key={party} className="flex items-center gap-3 text-sm"><span className="inline-block size-2.5" style={{ backgroundColor: partyColors[party] }} aria-hidden="true" />{party} <span className="font-mono text-xs text-graphite">{partyColors[party]}</span></li>
                    ))}
                  </ul>
                </div>
              </div>
            </Part>
          </Chapter>

          {/* §5 Type */}
          <Chapter id="tipo" n={chapterNumber('tipo')} title={chapterTitle('tipo', pt)}
            lede={pt
              ? 'O site usa um só tipo de letra, IBM Plex Sans, em seis tamanhos (12, 14, 16, 20, 28 e 44) e três pesos: 700 nos títulos e números em destaque; 600 nas partes de uma secção, nos nomes, nos botões e nos cabeçalhos de coluna; e 400 no resto. Os artigos usam o mesmo tipo de letra.'
              : 'The site uses one typeface, IBM Plex Sans, in six sizes (12, 14, 16, 20, 28 and 44) and three weights: 700 for headlines and display figures; 600 for the parts of a section, names, buttons and column headings; and 400 for the rest. Articles use the same typeface.'}>
            <div className="border-t border-ink pt-4">
              <p className="text-2xl font-bold tracking-[-0.01em]">Aa 0123456789</p>
              <p className="mt-3 text-base text-graphite">IBM Plex Sans, 400 600 700, <span className="tnum">1 234 567,89 −12,5% 72–91</span></p>
            </div>
            <Part title={pt ? 'Escala' : 'Scale'} note={pt ? 'As etiquetas usam minúsculas de frase a 12 px em grafite, sem maiúsculas espaçadas. Nenhum texto fica abaixo de 12 px, nem nos gráficos. No telemóvel, os três tamanhos de título descem um degrau: 44 passa a 28, 28 a 20 e 20 a 16. Todas as tabelas e elementos com .tnum usam algarismos tabulares.' : 'Labels use sentence case at 12px in graphite, with no letter-spaced uppercase. No text goes below 12px, charts included. On phones the three title sizes drop one step: 44 to 28, 28 to 20 and 20 to 16. All tables and .tnum elements use tabular figures.'}>
              <div tabIndex={0} role="region" aria-label={pt ? 'Escala tipográfica' : 'Type scale'} className="scroll-cue overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse">
                  <thead>
                    <tr className="border-b border-ink text-left text-xs text-graphite">
                      <th scope="col" className="w-[22%] pb-1.5 pr-4 font-semibold">{pt ? 'Papel' : 'Role'}</th>
                      <th scope="col" className="pb-1.5 pr-4 font-semibold">{pt ? 'Amostra' : 'Sample'}</th>
                      <th scope="col" className="w-[26%] pb-1.5 font-semibold">{pt ? 'Tamanho, peso, classe' : 'Size, weight, class'}</th>
                    </tr>
                  </thead>
                  <tbody className="align-baseline">
                    {([
                      [['Título de página', 'Page title'], <span key="s" className="block text-2xl font-bold">{pt ? 'As 3 092 freguesias' : 'All 3,092 parishes'}</span>, '44, 700, text-2xl'],
                      [['Número em destaque', 'Headline figure'], <span key="s" className="fig block text-2xl">51<span className="text-lg">%</span></span>, '44, 700, .fig'],
                      [['Secção', 'Section'], <span key="s" className="block text-xl font-bold">{pt ? 'O Porto é campeão em metade das simulações' : 'Porto win the title in half the simulations'}</span>, '28, 700, text-xl, ChannelHead'],
                      [['Parte de uma secção', 'Part of a section'], <span key="s" className="block text-lg font-semibold">{pt ? 'Despromoção direta (17.º e 18.º)' : 'Direct relegation (17th and 18th)'}</span>, '20, 600, text-lg, h3'],
                      [['Texto', 'Body text'], <span key="s" className="block max-w-[52ch] text-base">{pt ? 'O Porto vence em 25 335 das 50 000 simulações, numa previsão feita após 5 dos 9 jogos da jornada 8.' : 'Porto win in 25,335 of 50,000 simulations, in a forecast made after 5 of matchday 8’s 9 games.'}</span>, '16, 400, text-base'],
                      [['Tabela, data, botão', 'Table, date, button'], <span key="s" className="block text-sm"><span className="name-cut">Sporting</span> <span className="tnum">77, 68–84</span></span>, '14, 400 / 600, text-sm'],
                      [['Fonte, eixo, legenda', 'Source, axis, key'], <span key="s" className="block text-xs text-graphite">{pt ? 'Jogo, hora de Lisboa' : 'Match, Lisbon time'}</span>, '12, 400, text-xs'],
                    ] as const).map(([role, sample, spec], i) => (
                      <tr key={i} className="border-b border-grid">
                        <th scope="row" className="py-3 pr-4 text-left text-sm font-normal text-graphite">{tr(pt, role)}</th>
                        <td className="py-3 pr-4">{sample}</td>
                        <td className="py-3 font-mono text-xs text-graphite">{spec}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Part>
            <Part title={pt ? 'No código' : 'In code'}>
              <Rules items={pt ? [
                <>No CSS, <code className="font-mono text-sm">--font-sans</code> aplica-se ao texto e <code className="font-mono text-sm">--font-display</code> aos títulos (atualmente a mesma família), com <code className="font-mono text-sm">--display-weight</code> a 700.</>,
                <>SVG, Plot e canvas não leem variáveis CSS. Usam <code className="font-mono text-sm">FONT_STACK</code> e <code className="font-mono text-sm">DISPLAY_FONT_STACK</code> de src/lib/brand, que mudam em conjunto.</>,
                'As fontes são servidas pelo próprio site (@fontsource). Nenhuma visita faz pedidos a servidores externos de tipografia.',
              ] : [
                <>In CSS, <code className="font-mono text-sm">--font-sans</code> sets body text and <code className="font-mono text-sm">--font-display</code> sets headlines (currently the same family), with <code className="font-mono text-sm">--display-weight</code> at 700.</>,
                <>SVG, Plot and canvas cannot read CSS variables. They use <code className="font-mono text-sm">FONT_STACK</code> and <code className="font-mono text-sm">DISPLAY_FONT_STACK</code> from src/lib/brand, which change together.</>,
                'Fonts are self-hosted via @fontsource. No page view contacts an external font server.',
              ]} />
            </Part>
          </Chapter>

          {/* §6 Numbers and dates */}
          <Chapter id="numeros" n={chapterNumber('numeros')} title={chapterTitle('numeros', pt)}
            lede={pt
              ? 'Todos os números passam pelas mesmas funções de formatação, em português e em inglês. A tabela abaixo é gerada por essas funções durante a compilação da página.'
              : 'Every number goes through the same formatting helpers in Portuguese and English. The table below is generated by those helpers when the page builds.'}>
            <div tabIndex={0} role="region" aria-label={pt ? 'Formatos' : 'Formats'} className="scroll-cue overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-ink text-left text-xs text-graphite">
                    <th scope="col" className="pb-1.5 pr-4 font-semibold">{pt ? 'O quê' : 'What'}</th>
                    <th scope="col" className="pb-1.5 pr-4 font-semibold">{pt ? 'Função' : 'Function'}</th>
                    <th scope="col" className="pb-1.5 pr-4 text-right font-semibold">PT</th>
                    <th scope="col" className="pb-1.5 text-right font-semibold">EN</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    [['Parte de simulações', 'Share of simulations'], 'formatPercent', (l: string) => `${formatPercent(0.507, l)}, ${formatPercent(0.0612, l)}, ${formatPercent(0.0002, l)}, ${formatPercent(0.997, l)}`],
                    [['Probabilidade eleitoral', 'Election probability'], 'formatElectionProbability', (l: string) => `${formatElectionProbability(0.004, l)}, ${formatElectionProbability(0.997, l)}`],
                    [['Variação', 'Change'], 'formatPp', (l: string) => `${formatPp(0.037, l)}, ${formatPp(-0.008, l)}`],
                    [['Negativo', 'Negative'], 'formatSignedNumber, MINUS', (l: string) => formatSignedNumber(-2.5, l, 1)],
                    [['Contagem', 'Count'], 'formatCount', (l: string) => `${formatCount(3092, l === 'en' ? 'en' : 'pt')}, ${formatCount(10340441, l === 'en' ? 'en' : 'pt')}`],
                    [['Intervalo', 'Range'], pt ? 'meia-risca' : 'en dash', () => '72–91'],
                    [['Data e hora de uma leitura', 'A reading’s date and time'], 'formatReadingTime', (l: string) => formatReadingTime('2026-10-10T23:11:00Z', l)],
                    [['Ordinal', 'Ordinal'], 'ordinal', (l: string) => `${ordinal(5, l)}, ${ordinal(1, l, 'f')}`],
                    [['Jogo', 'Match'], 'matchLabel', () => matchLabel('Benfica', 'Vitória')],
                  ] as const).map(([what, fn, render]) => (
                    <tr key={fn} className="border-b border-grid">
                      <th scope="row" className="py-2 pr-4 text-left font-normal">{tr(pt, what)}</th>
                      <td className="py-2 pr-4 font-mono text-xs text-graphite">{fn}</td>
                      <td className="py-2 pr-4 text-right tnum">{render('pt')}</td>
                      <td className="py-2 text-right tnum">{render('en')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Part title={pt ? 'Regras' : 'Rules'}>
              <Rules items={pt ? [
                'Percentagens de simulações: números inteiros a partir de 10% e uma casa decimal abaixo disso. Nos extremos escreve-se «<0,1%» e «>99%». Nada diferente de zero aparece como 0% e nada incerto aparece como 100%.',
                'Probabilidades eleitorais: nos extremos escrevem-se por extenso, «menos de 1%» e «mais de 99%».',
                'O sinal de menos é sempre U+2212 (−), em texto, tabelas, rótulos de SVG e eixos. As variações em pontos percentuais (pp) levam sempre sinal.',
                'Contagens com quatro ou mais algarismos levam separador de milhares. Em português usa-se espaço inseparável («3 092»).',
                'As datas são absolutas e seguem a hora de Lisboa («11 out. 2026, 00:11»). Numa página estática não se escreve «hoje» nem «amanhã». O componente ClockSwitch atualiza o estado no relógio do leitor.',
              ] : [
                'Simulation shares use whole numbers from 10% and one decimal below it. At the extremes they print “<0.1%” and “>99%”. Nothing non-zero prints as 0% and nothing uncertain prints as 100%.',
                'Election probabilities use words at the extremes: “under 1%” and “over 99%”.',
                'The minus sign is always U+2212 (−), in text, tables, SVG labels and axes. Changes in percentage points (pp) always carry a sign.',
                'Counts of four digits or more take a thousands separator (“3,092” in English, a non-breaking space in Portuguese).',
                'Dates are absolute and use Lisbon time (“11 Oct 2026, 00:11”). Static pages never say “today” or “tomorrow”. ClockSwitch updates time-sensitive labels using the reader’s clock.',
              ]} />
            </Part>
          </Chapter>

          {/* §7 Grid, rules and space */}
          <Chapter id="grelha" n={chapterNumber('grelha')} title={chapterTitle('grelha', pt)}
            lede={pt
              ? 'Um único contentor alinha o cabeçalho, a navegação da secção, o topo da página e o corpo. As secções separam-se com linhas, sem caixas. Não há fundos de cartão, sombras nem cantos arredondados: todos os tokens --radius-* valem 0.'
              : 'A single container aligns the header, section tabs, hero and body. Lines separate sections, with no boxed cards. There are no card backgrounds, shadows or rounded corners: every --radius-* token is 0.'}>
            <Rules items={pt ? [
              <><code className="font-mono text-sm">CONTAINER_CLASS</code> (mx-auto w-full max-w-7xl px-4) enquadra toda a página. Quando uma coluna é mais estreita, alinha-se à esquerda dentro desse contentor e nunca numa segunda caixa centrada.</>,
              'As linhas têm 1 px e são três: border-ink abre cada secção e fecha o cabeçalho de uma tabela, border-rule separa blocos e border-grid fica dentro de tabelas e gráficos. Só uma linha de referência é tracejada.',
              'Os pontos de quebra são sm (640), md (768), lg (1024) e xl (1280). O contentor para nos 1280 px. Em ecrãs mais largos a página ganha margens laterais e mantém as mesmas colunas.',
              'A página inicial abre a toda a largura com a estimativa das próximas legislativas (conclusão, cem resultados possíveis e deputados ao lado a partir dos 900 px). Abaixo seguem a freguesia, a Liga e o jogo do dia, em três colunas a partir dos 1200 px, duas a partir dos 900 e uma abaixo disso. Os blocos lado a lado terminam na mesma linha, e cada modelo usa uma forma própria.',
              'Os alvos de toque têm pelo menos 44 px de altura (min-h-11). Botões e campos têm 44 px, etiqueta visível e corpo de 16 px abaixo dos 640 px.',
              'O elemento html tem scroll-padding-top de 5rem, para que as ligações internas não fiquem tapadas pelo cabeçalho.',
            ] : [
              <><code className="font-mono text-sm">CONTAINER_CLASS</code> (mx-auto w-full max-w-7xl px-4) frames the whole page. Narrower text columns align left inside it, never in a second centred box.</>,
              'There are three 1px lines: border-ink opens each section and closes a table header, border-rule separates blocks and border-grid stays inside tables and charts. Only a reference line is dashed.',
              'Breakpoints are sm (640), md (768), lg (1024) and xl (1280). The container stops at 1280px. On wider screens the page gains side margins rather than extra columns.',
              'The homepage opens at full width with the estimate for the next parliamentary election (finding, hundred possible outcomes and seats beside them from 900px). Below it sit the parish lookup, the Liga and the daily game: three columns from 1200px, two from 900px and one below that. Side-by-side blocks finish on one baseline, and each model has its own form.',
              'Tap targets are at least 44px tall (min-h-11). Buttons and inputs are 44px tall, with a visible label and 16px text below 640px.',
              'The html element sets scroll-padding-top to 5rem so anchor links do not land under the header.',
            ]} />
            <Part title={pt ? 'Anatomia de um instrumento' : 'Anatomy of an instrument'} note={pt ? 'A ordem mantém-se em todas as secções: cabeça (nome, série e data), conclusão, contagens, figura, legenda das marcas usadas e fonte. Quando há uma ação, entra no fim.' : 'Every section follows the same order: head (name, serial and date), finding, counts, figure, key to the marks used and source. If there is an action, it comes last.'}>
              <div className="max-w-[760px] border-t border-rule pt-5">
                <ChannelHead id="ds-anatomy" title="Liga Portugal" serial="J8" aside={pt ? <>previsão de <b className="font-semibold text-ink">11 out. 2026, 00:11</b></> : <>forecast of <b className="font-semibold text-ink">11 Oct 2026, 00:11</b></>} />
                <p className="disp mt-4 text-xl">{pt ? 'O Clube A é campeão em metade das simulações' : 'Club A win the title in half the simulations'}</p>
                <p className="mt-2 text-base leading-[22px]">{pt ? <>O Clube A vence em <b>24 000</b> das 50 000 simulações.</> : <>Club A win in <b>24,000</b> of 50,000 simulations.</>}</p>
                <div className="mt-4"><IntervalBand lo={72} md={81} hi={90} min={0} max={100} now={24} /></div>
                <p className="mt-3 text-xs text-graphite"><ReadingRule locale={locale} variant="short" marks={['now', 'band']} /></p>
                <p className="mt-1 text-xs text-graphite">{pt ? 'Modelo estimador.pt, 50 000 simulações.' : 'estimador.pt model, 50,000 simulations.'} <span className="ml-1">{ex}</span></p>
              </div>
            </Part>
            <Part title={pt ? 'A aresta da régua' : 'The ruler edge'} note={pt
              ? 'É a única decoração do site: graduações sobre um filete de tinta alinhadas com a coluna (marca fina a cada 8 px, média a cada 40 px e inteira a tinta a cada 80 px), sempre terminadas numa marca inteira. As marcas apontam para longe do conteúdo para não se confundirem com a escala de um gráfico. No cabeçalho sobem do filete só do lado do logótipo e param antes do menu. No rodapé descem da linha que o abre. Nunca levam números nem amarelo, ficam escondidas em cores forçadas e nunca aparecem ao lado de dados.'
              : 'This is the site’s only decoration: graduations on an ink rule aligned to the column (a fine tick every 8px, a longer one every 40px and a full ink tick every 80px), always ending on a full tick. The ticks point away from the content so they never look like a chart scale. In the header they rise from the rule on the logo’s side only and stop before the navigation. In the footer they hang from the line that opens it. They never carry numbers or yellow, hide in forced colours and never sit beside data.'}>
              <div className="grid gap-8 md:grid-cols-2">
                <Specimen name={pt ? 'Cabeçalho' : 'Header'} code={'<RulerEdge direction="up" />'}>
                  <div className="relative flex h-[60px] items-center border-b border-ink">
                    <RulerEdge direction="up" className="absolute bottom-0 left-0" />
                    <LogoHorizontal size={18} />
                  </div>
                </Specimen>
                <Specimen name={pt ? 'Rodapé' : 'Footer'} code={'<RulerEdge direction="down" />'}>
                  <div className="h-[52px]" aria-hidden="true" />
                  <div className="border-t border-ink"><RulerEdge direction="down" /></div>
                </Specimen>
              </div>
            </Part>
          </Chapter>

          {/* §8 Instruments */}
          <Chapter id="instrumentos" n={chapterNumber('instrumentos')} title={chapterTitle('instrumentos', pt)}
            lede={pt
              ? 'Componentes de src/components/instrument (todos correm no servidor) e os dois blocos específicos da Liga. Os exemplos usam clubes fictícios e valores ilustrativos.'
              : 'Components in src/components/instrument (all server-safe) and the two Liga-specific blocks. Examples use generic clubs and illustrative values.'}>
            <div className="grid gap-x-10 gap-y-10 lg:grid-cols-2">
              <Specimen name="ChannelHead" code={'<ChannelHead title serial aside />'} note={pt ? 'Cabeçalho h2 de uma secção, com série opcional («J8», «v1.2.0») e data à direita, por baixo de uma linha preta. É o único estilo de título de secção.' : 'An instrument’s h2 heading, with an optional serial (“J8”, “v1.2.0”) and the reading’s date on the right, under a black line. It is the only style of section heading.'}>
                <ChannelHead id="ds-channel" title={pt ? 'População sintética' : 'Synthetic population'} serial="v1.2.0" aside={pt ? 'datada de 11 de dezembro de 2026' : 'dated 11 December 2026'} />
              </Specimen>
              <Specimen name="Register" code={'<Register items />'} note={pt ? 'Lista de factos com filetes entre linhas, usada em vez de pílulas ou cadeias separadas por pontos a meio.' : 'A ruled definition list of facts, used instead of pills or strings separated by middle dots.'} example={ex}>
                <Register title={pt ? 'Ficha desta previsão' : 'This forecast'} items={[
                  { label: pt ? 'Modelo' : 'Model', value: pt ? 'Poisson bivariado com remates à baliza' : 'Bivariate Poisson with shots on target' },
                  { label: pt ? 'Simulações' : 'Simulations', value: pt ? '50 000 épocas' : '50,000 seasons' },
                  { label: pt ? 'Dados até' : 'Data to', value: pt ? '11 out. 2026, 00:11' : '11 Oct 2026, 00:11' },
                ]} />
              </Specimen>
              <Specimen name="Ruler, IntervalBand, PosHist" code={'<Ruler /> <IntervalBand /> <PosHist />'} note={pt ? 'A régua no cabeçalho da coluna usa os mesmos limites min e max das bandas por baixo. PosHist mostra as posições finais possíveis de um clube, do 1.º ao 18.º lugar.' : 'The ruler in the column head shares the same min and max as the bands below. PosHist shows where a club can finish, from 1st to 18th.'} example={ex}>
                <div tabIndex={0} role="region" aria-label="IntervalBand" className="scroll-cue overflow-x-auto">
                  <table className="w-full min-w-[480px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-ink text-left align-bottom text-xs text-graphite">
                        <th scope="col" className="pb-1 pr-3 font-semibold">{pt ? 'Clube' : 'Club'}</th>
                        <th scope="col" className="pb-1 pr-3 text-right font-semibold">{pt ? 'Título' : 'Title'}</th>
                        <th scope="col" className="w-[44%] pb-1 pr-3 font-semibold"><Ruler min={0} max={100} minor={5} major={25} labels={[0, 50, 100]} /><span className="sr-only">{pt ? 'Pontos' : 'Points'}</span></th>
                        <th scope="col" className="pb-1 font-semibold">{pt ? 'Posição' : 'Place'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bands.map(b => (
                        <tr key={b.name} className="border-b border-grid">
                          <th scope="row" className="name-cut py-2 pr-3 text-left">{b.name}</th>
                          <td className="py-2 pr-3 text-right"><span className="fig text-lg">{formatPercent(b.share, locale)}</span></td>
                          <td className="py-2 pr-3"><IntervalBand lo={b.lo} md={b.md} hi={b.hi} min={0} max={100} now={b.now} /></td>
                          <td className="py-2"><PosHist probs={[...b.hist, ...Array(12).fill(0)]} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Specimen>
              <Specimen name="ProbBar" code={'<ProbBar p />'} note={pt ? 'Barra a tinta sobre uma régua de 0 a 100, sem fundo cinzento. Usa-se na despromoção e noutras probabilidades isoladas.' : 'An ink bar on a 0–100 ruler, with no grey track. Used for relegation and standalone probabilities.'} example={ex}>
                <ul className="grid gap-2 text-sm">
                  {[[clubs[0], 0.53], [clubs[1], 0.36], [clubs[2], 0.08]].map(([name, p]) => (
                    <li key={name as string} className="grid grid-cols-[110px_160px_auto] items-center gap-3"><span className="name-cut">{name}</span><ProbBar p={p as number} width={150} /><span className="fig text-base">{formatPercent(p as number, locale)}</span></li>
                  ))}
                </ul>
              </Specimen>
              <Specimen name="Coupon" code={'<Coupon fixtures locale forecastTimestamp />'} note={pt ? 'Jogos por disputar, à hora de Lisboa. As probabilidades 1X2 aparecem em números inteiros, com a mais alta a negrito. Por baixo, mostra-se o impacto no clube que mais tem em jogo.' : 'Upcoming matches in Lisbon time. Match probabilities are whole numbers, with the likeliest outcome in bold. Below each match sits the swing for the club with most at stake.'} example={ex}>
                <Coupon fixtures={fixtures} locale={locale} forecastTimestamp="2026-10-10T23:11:00Z" />
              </Specimen>
              <Specimen name="ChartTabs" code={'<ChartTabs chart table />'} note={pt ? 'Separadores «Gráfico» e «Tabela» feitos só em CSS, sem JavaScript. A tabela apresenta todos os valores do gráfico e não apenas um resumo.' : '“Chart” and “Table” tabs built in CSS alone, with no JavaScript. The table gives the complete dataset, not a summary.'} example={ex}>
                <ChartTabs
                  id="ds-tabs"
                  locale={locale}
                  title={pt ? 'Despromoção direta (17.º e 18.º)' : 'Direct relegation (17th and 18th)'}
                  chart={<ul className="grid gap-2 py-2 text-sm">{[[clubs[0], 0.53], [clubs[1], 0.36]].map(([n, p]) => <li key={n as string} className="grid grid-cols-[110px_160px_auto] items-center gap-3"><span className="name-cut">{n}</span><ProbBar p={p as number} width={150} /><span className="fig text-base">{formatPercent(p as number, locale)}</span></li>)}</ul>}
                  table={<ChartTable caption={pt ? 'Exemplo de despromoção' : 'Relegation example'} columns={[pt ? 'Clube' : 'Club', pt ? 'Despromoção' : 'Relegation']} rows={[[clubs[0], formatPercent(0.53, locale)], [clubs[1], formatPercent(0.36, locale)]]} align={['left', 'right']} />}
                  note={pt ? 'Exemplo ilustrativo.' : 'Illustrative example.'}
                />
              </Specimen>
            </div>
          </Chapter>

          {/* §9 Components */}
          <Chapter id="componentes" n={chapterNumber('componentes')} title={chapterTitle('componentes', pt)}
            lede={pt
              ? 'Controlos de escolha, ações, ligações, secções expansíveis, estados vazios e indicadores de carregamento. Há seis tipos de controlo: botão, escolha, campo, cursor, secção expansível e ligação. Todos têm 44 px de altura, cantos retos, contorno preto de 1 px e o anel de foco global. Preto cheio significa a ação principal ou a opção escolhida.'
              : 'Choice controls, actions, links, disclosures, empty states and loading marks. There are six kinds of control: button, choice, field, slider, disclosure and link. All are 44px tall, with square corners, a 1px black border and the global focus ring. Solid black means the main action or the chosen option.'}>
            <div className="grid gap-x-10 gap-y-10 lg:grid-cols-2">
              <Specimen name="ChoiceGroup" code={'<ChoiceGroup label options value onChange />, choiceClass(selected), CHOICE_GROUP_CLASS, <ChoiceCheck />'} note={pt ? 'Serve para escolher uma opção e alterar o conteúdo no mesmo sítio. As caixas quadradas partilham uma moldura a tinta. A opção ativa aparece a tinta com visto, para não depender só da cor. Botões usam aria-pressed e ligações usam aria-current. A leitura atualizada fica ao lado.' : 'Used to pick one option and update the view in place. Square boxes share one ink frame. The selected option uses solid ink and a check mark, so selection never relies on fill alone. Buttons use aria-pressed and links use aria-current. The updated readout sits beside it.'}>
                <ChoiceSpecimen pt={pt} />
              </Specimen>
              <Specimen name="Action" code={'<Action variant="primary | secondary | text" />'} note={pt ? 'Cada secção leva no máximo uma ação primária, quadrada e com 44 px de altura. A variante secundária tem moldura («Copiar link», «Download»). A variante de texto aparece sublinhada («Limpar», «Mostrar sem adivinhar»).' : 'Each section takes at most one primary action, square and 44px tall. Secondary actions carry a rule (“Copy link”, “Download”). Text actions are underlined (“Clear”, “Show without guessing”).'}>
                <div className="flex flex-wrap items-center gap-3">
                  <Action href="/populacao" locale={locale}>{pt ? 'Procurar a freguesia' : 'Find the parish'}</Action>
                  <Action href="/desporto/liga" locale={locale} variant="secondary" arrow>{pt ? 'Ver a Liga' : 'See the Liga'}</Action>
                  <Action href="/metodologia" locale={locale} variant="text" arrow>{pt ? 'Como funciona' : 'How it works'}</Action>
                </div>
              </Specimen>
              <Specimen name="TextLink" code={'<TextLink href />'} note={pt ? 'Ligações isoladas a tinta, sempre sublinhadas e com alvo de toque de 44 px.' : 'Standalone ink links, underlined at rest, with a 44px tap target.'}>
                <TextLink href="/sobre#reutilizar" locale={locale}>{pt ? 'Reutilizar e citar' : 'Reuse and cite'}</TextLink>
              </Specimen>
              <Specimen name="Disclosure" code={'<Disclosure summary />'} note={pt ? 'Abrir e fechar conteúdo adicional com um <details> nativo. O resumo tem 44 px, seta à esquerda e texto em minúsculas de frase.' : 'Show and hide extra content with a native <details> element. The summary is 44px tall, with a left chevron and sentence-case text.'}>
                <Disclosure summary={pt ? 'Como se calcula a margem' : 'How the margin is computed'}>
                  <p className="text-sm leading-[21px]">{pt ? 'A margem é o intervalo central de 90% das épocas simuladas: 5% das épocas acabam abaixo dela e 5% acima.' : 'The margin is the central 90% interval of the simulated seasons: 5% of seasons end below it and 5% above.'}</p>
                </Disclosure>
              </Specimen>
              <Specimen name="PageHero" code={'<PageHero back eyebrow title lede meta />'} note={pt ? 'Abre todas as páginas com o nome da secção, o título, a entrada e a linha de meta (data de revisão ou versão). A ligação de regresso mostra uma seta e o nome da secção acima («← Liga Portugal»), nunca «Voltar à…». Não leva ícones, fundos nem ilustrações.' : 'Opens every page with the section name, title, standfirst and meta line (revision date or release). The back link is an arrow and the parent name (“← Liga Portugal”), never “Back to…”. It carries no icon, background fill or illustration.'}>
                <p className="text-sm text-graphite"><RevisedDate date={REVISED} locale={locale} /></p>
              </Specimen>
              <Specimen name="EmptyStateMark" code={'<EmptyStateMark size="sm | lg" />'} note={pt ? 'Marca para estados sem leitura: mostra a régua com a banda em contorno tracejado. Usa-se em estados vazios, recusados ou de erro, e em tamanho maior na página 404. Nunca aparece ao lado de um número.' : 'Mark for states with no reading: the ruler with a dashed band outline. Used for empty, refused and error states, and larger on the 404 page. Never placed beside a number.'}>
                <div className="flex items-center gap-4">
                  <EmptyStateMark />
                  <p className="text-sm">{pt ? 'Ainda não há artigos publicados.' : 'No articles published yet.'}</p>
                </div>
              </Specimen>
              <Specimen name={pt ? 'Campo de procura' : 'Search field'} code="input, 44px, label" note={pt ? 'Etiqueta visível por cima, caixa com contorno preto, 44 px de altura e texto de 16 px no telemóvel.' : 'Visible label above, black-bordered box, 44px tall, with 16px text on phones.'}>
                <label className="block max-w-[420px]">
                  <span className="mb-1.5 block text-sm font-semibold">{pt ? 'Procura a tua freguesia' : 'Find your parish'}</span>
                  <input type="search" placeholder={pt ? 'Freguesia ou concelho' : 'Parish or municipality'} className="h-11 w-full border border-ink bg-paper px-3 text-base placeholder:text-graphite" />
                </label>
              </Specimen>
              <Specimen name={pt ? 'Cursor' : 'Slider'} code={'<input type="range" className="square-range" />'} note={pt ? 'Há um só cursor em todo o site: uma linha preta e um quadrado só com contorno, porque o valor é do leitor.' : 'There is one slider across the site: a black line and a hollow square, because the value is the reader’s.'}>
                <label className="block max-w-[420px]">
                  <span className="mb-1.5 block text-sm font-semibold">{pt ? 'Valor de exemplo' : 'Example value'}</span>
                  <input type="range" min={0} max={100} defaultValue={40} className="square-range" />
                </label>
              </Specimen>
              <Specimen name={pt ? 'Ícones' : 'Icons'} code="lucide-react, 16px" note={pt ? 'São oito, com 16 px, dentro de um controlo ou ao lado de uma palavra. A seta de regresso é a mesma, virada ao contrário. Se o texto já diz tudo («Copiar link»), não há ícone. No mapa, o zoom usa os sinais + e −.' : 'There are eight of them, at 16px, inside a control or beside a word. The back arrow is the same one, mirrored. If the text already says it all (“Copy link”), there is no icon. The map’s zoom uses the characters + and −.'}>
                <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  {([
                    [Menu, ['menu', 'menu']], [X, ['fechar', 'close']], [ChevronDown, ['abrir', 'open']], [ArrowRight, ['seguir', 'go']], [ArrowLeft, ['voltar', 'back']],
                    [ArrowUpRight, ['outro site', 'another site']], [Search, ['procurar', 'search']], [Check, ['escolhido', 'chosen']], [Lock, ['fechado', 'locked']],
                  ] as const).map(([Icon, text]) => (
                    <li key={text[1]} className="inline-flex items-center gap-2"><Icon className="h-4 w-4" aria-hidden="true" />{tr(pt, text)}</li>
                  ))}
                </ul>
              </Specimen>
            </div>
            <Part title={pt ? 'Uma forma para cada tarefa' : 'One form for each job'} note={pt ? 'O leitor aprende uma vez o que cada controlo faz. Se duas formas fizerem o mesmo, ou se a mesma forma tiver dois papéis, o leitor tem de adivinhar.' : 'A reader learns once what each control does. If two forms do the same job, or one form does two jobs, the reader has to guess.'}>
              <Rules items={pt ? [
                <><b className="font-semibold">Escolher uma vista no mesmo sítio:</b> usa ChoiceGroup, ou choiceClass, CHOICE_GROUP_CLASS e ChoiceCheck em marcação própria. A opção ativa aparece a tinta com visto. Botões levam aria-pressed e ligações levam aria-current. O sublinhado nunca indica seleção. Nos gráficos arquivados não há filtros de escolha múltipla: desenham-se todas as séries e a tabela gémea completa os dados.</>,
                <><b className="font-semibold">Abrir outra página:</b> usa sublinhado, reservado a ligações, cabeçalho e separadores de secção.</>,
                <><b className="font-semibold">Escolher numa lista longa</b> (clubes ou dias): usa um select nativo que atua logo ao mudar, sem botão «Ver» nem «Ir», acompanhado de uma linha a dizer o que acontece. Para freguesias usa-se o campo de procura.</>,
                <><b className="font-semibold">Definir um número:</b> usa o cursor.</>,
                <><b className="font-semibold">Mostrar mais conteúdo:</b> usa Disclosure e apenas Disclosure.</>,
                <><b className="font-semibold">Executar uma ação:</b> usa Action. «Copiar link» é uma ação secundária. «Limpar» é uma ação de texto, nunca uma etiqueta cinzenta com ícone.</>,
                <><b className="font-semibold">Mostrar um palpite ou cenário do leitor:</b> desenha-se oco, só em contorno, nunca a preto cheio. O preto cheio significa sempre o que já aconteceu.</>,
                <><b className="font-semibold">Atualizar uma leitura:</b> o resultado fica ao lado do controlo que o altera (ou logo abaixo no telemóvel), dentro de uma zona anunciada a leitores de ecrã (aria-live) presente desde o carregamento inicial.</>,
                <><b className="font-semibold">Linguagem de incerteza:</b> bandas, «intervalo de 90%» e probabilidades pertencem apenas aos modelos do site. Um palpite do leitor nunca leva banda.</>,
              ] : [
                <><b className="font-semibold">Choose a view in place:</b> use ChoiceGroup, or choiceClass, CHOICE_GROUP_CLASS and ChoiceCheck for custom markup. The chosen option sits in solid ink with a check mark. Buttons use aria-pressed and links use aria-current. An underline never means selected. Archived charts have no multi-select filters: every series is drawn and the table twin carries the full figures.</>,
                <><b className="font-semibold">Navigate elsewhere:</b> use an underline, reserved for links, the header and section tabs.</>,
                <><b className="font-semibold">Pick from a long list</b> (clubs or days): use a native select that updates on change, with no “See” or “Go” button, and a line stating what will happen. Parishes use the search field.</>,
                <><b className="font-semibold">Set a number:</b> use the slider.</>,
                <><b className="font-semibold">Show more content:</b> use Disclosure and nothing else.</>,
                <><b className="font-semibold">Take an action:</b> use Action. “Copy link” is a secondary action. “Clear” is a text action, never a grey label with an icon.</>,
                <><b className="font-semibold">Show a reader’s guess or scenario:</b> draw it hollow, in outline, never in solid black. Solid black always means what has already happened.</>,
                <><b className="font-semibold">Update a readout:</b> place the result beside the control that changes it (or directly below on phones), inside an aria-live region present from the initial render.</>,
                <><b className="font-semibold">Language of uncertainty:</b> bands, “90% interval” and probabilities belong only to the site’s models. A reader’s guess never carries a band.</>,
              ]} />
              <div className="mt-6">
                <DoDont pt={pt} of={pt ? 'Componentes' : 'Components'} rows={pt ? [
                  ['A vista escolhida numa caixa a tinta, com visto.', 'A vista escolhida sublinhada ou a negrito.', 'O sublinhado é das ligações. Quem carrega nele espera ir para outra página.'],
                  ['Todas as linhas desenhadas, cada uma com o nome no fim.', 'Um filtro que esconde quatro de cinco candidatos.', 'Um arquivo não pede ao leitor que escolha o que ver antes de poder ler.'],
                  ['O palpite em quadrados ocos.', 'O palpite em quadrados pretos cheios.', 'O preto cheio representa o que já aconteceu. Um palpite ainda não aconteceu.'],
                  ['A leitura ao lado do mapa, visível logo após o toque.', 'A leitura 1 000 px abaixo, inserida só quando tem conteúdo.', 'O resultado de um toque deve ver-se e ouvir-se onde o toque aconteceu.'],
                ] : [
                  ['The chosen view in an ink box, checked.', 'The chosen view underlined or in bold.', 'Underlines belong to links. A reader clicks one expecting to go to another page.'],
                  ['Every line drawn, each named at its end.', 'A filter that hides four of five candidates.', 'An archive does not ask the reader to pick what to show before they can read it.'],
                  ['The guess as hollow squares.', 'The guess as solid black squares.', 'Solid black means what has already happened. A guess has not happened.'],
                  ['The readout beside the map, in view right after the tap.', 'The readout 1,000px below, inserted only once it has content.', 'What a tap changes should be seen and heard where the tap happened.'],
                ]} />
              </div>
            </Part>
          </Chapter>

          {/* §10 Charts and tables */}
          <Chapter id="graficos" n={chapterNumber('graficos')} title={chapterTitle('graficos', pt)}
            lede={pt
              ? 'Um gráfico só está pronto quando tem título, fonte e tabela gémea. Os gráficos seguem as mesmas três marcas do site e usam IBM Plex Sans em grafite.'
              : 'A chart is not finished without a title, a source and a table twin. Charts use the same three marks as the rest of the site and IBM Plex Sans in graphite.'}>
            <Rules items={pt ? [
              'Moldura: título, linha de fonte (fonte, data e ligação à metodologia) e tabela gémea (ChartTable ou ChartTabs). Numa previsão arquivada, a fonte indica as simulações e a data («Modelo estimador.pt, 9 000 simulações. Previsão de 16 de maio de 2025»).',
              'As linhas são retas entre pontos, com 2 px, e acabam num quadrado com o nome ao lado. As barras são pretas ou na cor do partido ou do clube, sobre uma escala fina, sem fundo cinzento.',
              'Todos os gráficos feitos com Observable Plot passam por quietPlot() antes de entrar na página. O título e a tabela gémea dão acesso aos dados a quem usa leitor de ecrã. O texto dos eixos usa FURNITURE.font e FURNITURE.axis.',
              'A tabela gémea inclui todos os pontos do gráfico, com bandas e quantis em colunas próprias. Nas séries da Liga, as jornadas aparecem da mais recente para a mais antiga.',
              'Em tabelas largas no telemóvel, a primeira coluna e o cabeçalho ficam fixos com a sombra .scroll-cue. As restantes zonas de deslocação horizontal levam tabIndex 0, role region e aria-label. Os números alinham-se à direita e o texto à esquerda.',
              'Os gráficos de título e despromoção da Liga não levam bandas de probabilidade. Os intervalos de 90% mantêm-se nos pontos finais previstos.',
              'Nenhum texto num gráfico desce abaixo de 12 px. As séries genéricas seguem a ordem de SERIES. Clubes e partidos usam as suas paletas.',
            ] : [
              'Frame: title, source line (source, date and methodology link) and table twin (ChartTable or ChartTabs). An archived forecast names its simulations and date (“estimador.pt model, 9,000 simulations. Forecast of 16 May 2025”).',
              'Lines are straight between points, 2px wide, and end in a square with the name beside it. Bars are black or in the colour of the party or club, on a thin scale with no grey track.',
              'Every Observable Plot chart passes through quietPlot() before rendering. The title and table twin provide the accessible version. Axis text uses FURNITURE.font and FURNITURE.axis.',
              'The table twin holds every point shown in the chart, with bands and quantiles in their own columns. Liga probability tables list matchdays newest first.',
              'In wide tables on phones, the first column and header stay sticky with the .scroll-cue shadow. Other horizontally scrollable regions take tabIndex 0, role region and an aria-label. Figures align right and text aligns left.',
              'Liga title and relegation charts carry no probability bands. The 90% intervals stay on final predicted points.',
              'No text in a chart goes below 12px. Generic series follow the order of SERIES. Clubs and parties use their own colour maps.',
            ]} />
          </Chapter>

          {/* §11 Writing */}
          <Chapter id="escrita" n={chapterNumber('escrita')} title={chapterTitle('escrita', pt)}
            lede={pt
              ? 'A linha de apresentação, o descritor e a biografia estão definidos uma única vez em src/lib/brand/descriptor.json e reutilizados em todo o site. No texto, a voz segue frases curtas, factos primeiro e incerteza medida e datada.'
              : 'The one-liner, descriptor and bio live in a single place (src/lib/brand/descriptor.json) and feed every surface. Across the site, copy uses short sentences, puts findings first and states uncertainty with numbers and dates.'}>
            <Register items={[
              { label: pt ? 'Linha' : 'Line', value: BRAND_LINE[lang] },
              { label: pt ? 'Descritor' : 'Descriptor', value: <span className="font-normal">{BRAND_DESCRIPTOR[lang]}</span> },
              { label: pt ? 'Biografia' : 'Bio', value: <span className="font-normal">{BRAND_BIO[lang]}</span> },
            ]} className="max-w-[860px]" />
            <Part title={pt ? 'Voz' : 'Voice'}>
              <DoDont pt={pt} of={pt ? 'Voz' : 'Voice'} rows={pt ? [
                ['O Porto é campeão em metade das simulações', 'Quem vai ganhar a Liga?', 'O título diz o resultado. As perguntas ficam para quando se pergunta mesmo algo ao leitor.'],
                ['82 pontos, 72–91 (90%)', 'Cerca de 80 pontos, com alguma incerteza', 'A incerteza desenha-se e mede-se em números, sem adjetivos vagos.'],
                ['11 out. 2026, 00:11', 'Hoje à noite', 'Uma página estática não sabe que dia é.'],
                ['Procura a tua freguesia', 'Procure a sua freguesia', 'O site trata o leitor por tu.'],
                ['Publicamos os ficheiros', 'O produtor empacota o bundle', 'Quem publica é o estimador.pt («nós»), sem jargão técnico interno.'],
                ['Liga Portugal', 'Desporto, campeonato português', 'A secção tem um só nome nas duas línguas.'],
                ['Dados e modelos sobre Portugal.', 'Os melhores dados sobre Portugal.', 'Sem adjetivos de venda, pontos de exclamação nem emoji.'],
                ['Estimativa de 24 nov. 2026, com sondagens até 23 nov.', 'Estimativa de 24 nov. 2026 / sondagens até 23 nov.', 'Não se usam pontos a meio nem barras entre palavras. Usa uma frase, uma vírgula ou outra linha.'],
              ] : [
                ['Porto win the title in half the simulations', 'Who will win the league?', 'A headline states the result. Questions appear only when the page asks the reader something.'],
                ['82 points, 72–91 (90%)', 'Around 80 points, with some uncertainty', 'Uncertainty is drawn and printed as a range, not hedged in prose.'],
                ['11 Oct 2026, 00:11', 'Tonight', 'A static page does not know what day it is.'],
                ['Favourite, colour, matchday', 'Favorite, color, game week', 'English follows British spelling and usage.'],
                ['We publish the files', 'The producer packages the bundle', 'The publisher is estimador.pt (“we”), with no internal pipeline jargon.'],
                ['Liga Portugal', 'The Liga, Portuguese league', 'One name for the section. “The Liga” reads as Spain’s league.'],
                ['Data and models on Portugal.', 'Amazing data on Portugal.', 'No promotional adjectives, exclamation marks or emoji.'],
                ['Estimate of 24 Nov 2026, with polls up to 23 Nov', 'Estimate of 24 Nov 2026 / polls up to 23 Nov', 'No middle dots or slashes between phrases. Use a sentence, a comma or a new line.'],
              ]} />
            </Part>
            <Part title={pt ? 'Mais regras' : 'More rules'}>
              <Rules items={pt ? [
                'Minúsculas de frase em títulos, etiquetas e botões.',
                'Português de Portugal. Os termos comuns em inglês ficam em inglês: download, link, checksums, online, email, feed e app.',
                'Em português, os clubes levam sempre artigo: «o Porto», «do Benfica», «no Casa Pia» (teamWithArticle).',
                'O impacto de um jogo diz-se do lado do clube: «Título do Porto: 55% se ganhar, 43% se empatar, 39% se perder». Abaixo de 5 pp escreve-se «Pouco em jogo».',
                'Os títulos de página passam por siteTitle(), que junta o sufixo « | estimador.pt» uma única vez.',
              ] : [
                'Sentence case in headlines, labels and buttons.',
                'Portuguese uses European Portuguese. Common English tech words stay in English: download, link, checksums, online, email, feed and app.',
                'Match stakes are framed from the club’s side: “Porto’s title chance: 55% if they win, 43% if they draw, 39% if they lose”. Below 5 pp, the card prints “Little at stake”.',
                'Page titles pass through siteTitle(), which appends “ | estimador.pt” once.',
              ]} />
            </Part>
          </Chapter>

          {/* §12 Sharing and social */}
          <Chapter id="partilha" n={chapterNumber('partilha')} title={chapterTitle('partilha', pt)}
            lede={pt
              ? 'Cada ligação partilhada mostra a conclusão da página, um só desenho e a assinatura, para se perceber sem abrir. O desenho é o que melhor responde à pergunta da página, e cada página tem o seu. As imagens são geradas por npm run og a partir dos dados publicados, em cada publicação do site. O kit social é gerado por npm run brand. São sempre brancas e sem versão escura.'
              : 'Each shared link shows the page’s finding, one drawing and the signature, so it can be understood without opening it. The drawing is the one that best answers the page’s question, and each page has its own. The images are drawn by npm run og from the published data every time the site is published. The social kit is generated by npm run brand. They are always white, with no dark version.'}>
            <div className="grid gap-6 md:grid-cols-2">
              {previews.map(preview => (
                <figure key={preview.route} className="border-t border-rule pt-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a static export with unoptimized images */}
                  <img src={preview.path} alt={preview.alt} {...PREVIEW_SIZE} loading="lazy" className="h-auto w-full border border-rule" />
                  <figcaption className="mt-2 font-mono text-xs text-graphite">{preview.route}</figcaption>
                </figure>
              ))}
            </div>
            <Part title={pt ? 'Kit social' : 'Social kit'}>
              <ul className="grid gap-x-8 border-t border-ink sm:grid-cols-2">
                {KIT.map(([file, size, label]) => (
                  <li key={file} className="flex items-center justify-between gap-3 border-b border-grid py-2 text-sm">
                    <a href={`/${file}`} download className="min-h-11 content-center">{tr(pt, label)}</a>
                    <span className="text-xs text-graphite tnum">{size}</span>
                  </li>
                ))}
              </ul>
            </Part>
          </Chapter>

          {/* §13 Accessibility */}
          <Chapter id="acessibilidade" n={chapterNumber('acessibilidade')} title={chapterTitle('acessibilidade', pt)}>
            <Rules items={pt ? [
              'Todo o texto cumpre pelo menos o nível AA: tinta 18,9:1 e grafite 6,5:1. A cor --color-scale nunca serve para texto.',
              'O significado nunca depende só da cor. A banda tem tampas, mediana e intervalo impresso. As variações têm sinal. As cores de clube entram em quadrados e barras, nunca em texto.',
              'Em cores forçadas, as bandas, as marcas e o estado vazio passam a CanvasText. A opção escolhida (choiceClass) mantém um contorno do sistema e o visto, porque o preenchimento a tinta desaparece.',
              'Cada página tem um único elemento main (id main-content, tabIndex −1), aberto antes do PageHero. A ligação «saltar para o conteúdo» aponta para ele.',
              'O anel de foco global de globals.css aplica-se a todos os elementos interativos e nunca é removido.',
              'As transições duram entre 140 e 300 ms. Com prefers-reduced-motion, todas as animações param.',
              'Cada gráfico inclui título e tabela gémea completa. O SVG do Plot fica oculto aos leitores de ecrã (quietPlot).',
            ] : [
              'All text meets at least AA contrast: ink is 18.9:1 and graphite is 6.5:1. --color-scale is never used for text.',
              'Meaning never depends on colour alone. Bands have caps, a median tick and a printed range. Changes carry a sign. Club colours appear in swatches and bars, never in text.',
              'In forced colours, bands, marks and the empty state render in CanvasText. Selected options (choiceClass) keep a system outline and check mark, because the solid ink fill disappears.',
              'Each page has a single main element (id main-content, tabIndex −1), opened before PageHero. The skip link targets it.',
              'The global focus ring from globals.css applies to every interactive element and is never removed.',
              'Transitions run between 140 and 300ms. Under prefers-reduced-motion, all animations stop.',
              'Every chart carries a title and a complete table twin. The Plot SVG is hidden from screen readers (quietPlot).',
            ]} />
          </Chapter>

          {/* §14 Files */}
          <Chapter id="ficheiros" n={chapterNumber('ficheiros')} title={chapterTitle('ficheiros', pt)}
            lede={pt
              ? 'A assinatura e o símbolo estão prontos a descarregar. A marca estimador.pt fica fora da licença CC BY-NC dos dados. Pode ser usada para referir o site, mas não como marca de outro projeto.'
              : 'The signature and mark are ready to download. The estimador.pt brand stays outside the data’s CC BY-NC licence. It may be used to refer to the site, not as the mark of another project.'}>
            <ul className="grid gap-x-8 border-t border-ink sm:grid-cols-2">
              {LOGO_FILES.map(([file, label]) => (
                <li key={file} className="flex items-center justify-between gap-3 border-b border-grid py-2 text-sm">
                  <a href={`/${file}`} download className="min-h-11 content-center">{tr(pt, label)}</a>
                  <span className="font-mono text-xs text-graphite">{file.split('/').pop()}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-graphite">
              <span className="inline-flex items-center gap-2"><NowGlyph />{pt ? 'o que aconteceu' : 'what happened'}</span>
              <span className="inline-flex items-center gap-2"><BandGlyph />{pt ? 'a margem do modelo' : 'the model’s margin'}</span>
              <span className="inline-flex items-center gap-2"><TickGlyph />{pt ? 'uma execução, sem margem' : 'one run, no margin'}</span>
            </p>
          </Chapter>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
