import type { ReactNode } from 'react';
import { BRAND } from '@/lib/brand';
import { DEEMPHASIS, SERIES, formatValue } from '@/components/viz/theme';
import { ChartTable } from '@/components/viz/ChartTable';
import {
  AGE_BANDS, ARRANGEMENTS, CANDIDATES as EX_ALL, CARE_HOME, ELDERS_ALONE_RANGE, SAMPLE, SIZE_LABELS, TARGET, TARGET_HOUSEHOLDS, TARGET_PEOPLE,
  ageBand, agesOf, eldersAlone, methodExample, type Counts,
} from '@/lib/population/method-example';
import type { PopulationReleaseInfo } from '@/types/population';
import { HouseGlyph, type HouseState } from './HouseGlyph';
import { TickGlyph } from '@/components/instrument/glyphs';

/**
 * The methodology's fixed drawings: why the population is needed (the same
 * tables fit different parishes; the public sample has no parish), then one
 * figure per step that follows the same invented parish as the story
 * (24 households the generator proposes, two small tables to match) from the
 * first guess to the published file and the opening question's answer, and
 * the size bands each parish is put in. They are the story's twin, with its tables,
 * and what a reader without scripts sees. The figures are
 * server-rendered HTML with small SVG glyphs, so their words stay real text at
 * every width; every figure with numbers has its table beside it or a table
 * twin under it. Nothing here is from the published population: the example
 * says so in each figure's note.
 */
type Locale = 'pt' | 'en';

// Server-only: computed once per build (milliseconds); never import this module from a client component.
const EX = methodExample();

const people = (n: number, pt: boolean) => (pt ? `${n} ${n === 1 ? 'pessoa' : 'pessoas'}` : `${n} ${n === 1 ? 'person' : 'people'}`);
const households = (n: number, pt: boolean) => (pt ? `${n} ${n === 1 ? 'agregado' : 'agregados'}` : `${n} ${n === 1 ? 'household' : 'households'}`);
const one = (v: number, locale: Locale) => formatValue(Math.round(v * 10) / 10, locale);
const two = (v: number, locale: Locale) => (locale === 'pt' ? v.toFixed(2).replace('.', ',') : v.toFixed(2));

/** The note under every example figure: what is invented, and what it stands for. */
function exampleNote(locale: Locale, figure: 'why' | 'steps' = 'steps'): string {
  if (figure === 'why') {
    return locale === 'pt'
      ? 'Freguesia inventada. Nas freguesias reais, as tabelas vêm dos Censos 2021 do INE.'
      : 'Invented parish. Real parishes use tables from INE’s 2021 Census.';
  }
  return locale === 'pt'
    ? 'Freguesia inventada. Nas freguesias reais, as tabelas vêm dos Censos 2021 do INE e geram-se milhares de candidatos.'
    : 'Invented parish. Real parishes use tables from INE’s 2021 Census and thousands of candidates.';
}

function Frame({ id, title, lede, note, children, twin }: { id?: string; title: string; lede?: ReactNode; note?: string; children: ReactNode; twin?: ReactNode }) {
  return (
    <figure id={id} className="not-prose my-8 min-w-0 border-t border-ink pt-3 font-sans">
      <figcaption className="mb-5">
        <span className="block text-[17px] font-semibold leading-6 text-ink">{title}</span>
        {lede && <span className="mt-1 block max-w-[68ch] text-[14px] leading-5 text-graphite">{lede}</span>}
      </figcaption>
      {children}
      {note && <p className="mb-0 mt-5 max-w-[68ch] text-[12.5px] leading-[18px] text-graphite">{note}</p>}
      {twin}
    </figure>
  );
}

/** The four age colours, named, with the heights children take. */
function AgeKey({ locale }: { locale: Locale }) {
  return (
    <ul className="mt-4 flex list-none flex-wrap gap-x-4 gap-y-1 pl-0 text-[12.5px] text-graphite" aria-label={locale === 'pt' ? 'Cores das idades' : 'Age colours'}>
      {AGE_BANDS[locale].map((band, i) => (
        <li key={band} className="m-0 inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block size-2.5" style={{ background: SERIES[i] }} />
          {band}
        </li>
      ))}
    </ul>
  );
}

/** One household with its ages under it. */
function Home({ ages, state, weight, prior, maxWeight, label }: { ages: number[]; state?: HouseState; weight?: number; prior?: number; maxWeight?: number; label?: string }) {
  const barMax = 60;
  return (
    <li className="m-0 flex w-[74px] flex-col items-center gap-1">
      <HouseGlyph ages={ages} state={state} />
      <span className={`text-center text-[11px] leading-[14px] tabular-nums ${state === 'masked' || state === 'faded' ? 'text-graphite' : 'text-ink'}`}>
        {ages.join(', ')}
      </span>
      {weight !== undefined && maxWeight !== undefined && (
        <span aria-hidden="true" className="relative mt-0.5 block h-[12px]" style={{ width: barMax }}>
          <span className="absolute left-0 top-[3px] block h-[6px] bg-ink" style={{ width: Math.max(1, (weight / maxWeight) * barMax) }} />
          {prior !== undefined && <span className="absolute top-0 block h-[12px] w-[1.5px] bg-graphite" style={{ left: (prior / maxWeight) * barMax }} />}
        </span>
      )}
      {label && <span className="text-[11px] leading-[14px] text-graphite">{label}</span>}
    </li>
  );
}

function Pool({ children, label }: { children: ReactNode; label: string }) {
  return <ul aria-label={label} className="m-0 flex list-none flex-wrap gap-x-1.5 gap-y-4 pl-0">{children}</ul>;
}

/** A table's rows as bars: the generated count (before in grey, after in ink) against the table's count, a black square. */
function TableBars({ title, labels, target, before, after, locale }: { title: string; labels: readonly string[]; target: readonly number[]; before?: number[]; after: number[]; locale: Locale }) {
  const pt = locale === 'pt';
  const max = Math.max(...target, ...(before ?? []), ...after) * 1.05;
  const at = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="min-w-0">
      <p className="mb-2 text-[13px] font-semibold text-ink">{title}</p>
      <ul className="m-0 list-none space-y-2.5 pl-0">
        {labels.map((label, i) => (
          <li key={label} className="m-0 grid grid-cols-[5.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-[12.5px]">
            <span className="text-ink">{label}</span>
            <span className="relative block h-[18px] border-l border-ink">
              {before && <span className="absolute left-0 top-[2px] block h-[5px]" style={{ width: at(before[i]), background: DEEMPHASIS }} />}
              <span className="absolute left-0 top-[9px] block h-[7px] bg-ink" style={{ width: at(after[i]) }} />
              <span className="absolute top-[4px] block size-[10px] -translate-x-1/2 border border-paper bg-ink" style={{ left: at(target[i]) }} />
            </span>
            <span className="text-right tabular-nums text-ink">{target[i]}</span>
          </li>
        ))}
      </ul>
      <p className="mb-0 mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-graphite">
        <span className="inline-flex items-center gap-1"><span aria-hidden="true" className="inline-block size-2 bg-ink" />{pt ? 'tabela (número à direita)' : 'table (number on right)'}</span>
        {before && <span className="inline-flex items-center gap-1"><span aria-hidden="true" className="inline-block h-1 w-3" style={{ background: DEEMPHASIS }} />{pt ? 'antes' : 'before'}</span>}
        <span className="inline-flex items-center gap-1"><span aria-hidden="true" className="inline-block h-1.5 w-3 bg-ink" />{before ? (pt ? 'depois' : 'after') : (pt ? 'escolhidos' : 'chosen')}</span>
      </p>
    </div>
  );
}

/** The parish's two invented tables, as tables. */
function ParishTables({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const th = 'border-b border-ink py-1 text-[12px] font-semibold text-graphite';
  const td = 'border-b border-grid py-1';
  const table = (caption: string, head: [string, string], labels: readonly string[], values: readonly number[], total: string) => (
    <table className="w-full border-collapse text-[13px] tabular-nums">
      <caption className="mb-1 text-left text-[13px] font-semibold text-ink">{caption}</caption>
      <thead><tr><th scope="col" className={`${th} text-left`}>{head[0]}</th><th scope="col" className={`${th} text-right`}>{head[1]}</th></tr></thead>
      <tbody>
        {labels.map((label, i) => (
          <tr key={label}><th scope="row" className={`${td} text-left font-normal text-ink`}>{label}</th><td className={`${td} text-right ${values[i] === 0 ? 'font-semibold' : ''}`}>{values[i]}</td></tr>
        ))}
        <tr><th scope="row" className="py-1 text-left font-normal text-graphite">Total</th><td className="py-1 text-right text-graphite">{total}</td></tr>
      </tbody>
    </table>
  );
  return (
    <div className="grid items-start gap-5 sm:grid-cols-2">
      {table(pt ? 'Agregados por número de pessoas' : 'Households by number of people', pt ? ['Pessoas', 'Agregados'] : ['People', 'Households'], SIZE_LABELS[locale], TARGET.sizes, String(TARGET_HOUSEHOLDS))}
      {table(pt ? 'Pessoas por idade' : 'People by age', pt ? ['Idade', 'Pessoas'] : ['Age', 'People'], AGE_BANDS[locale], TARGET.ages, String(TARGET_PEOPLE))}
    </div>
  );
}

function Arrow({ children }: { children: ReactNode }) {
  return (
    <p className="my-4 flex items-center gap-2 text-[13px] text-graphite">
      <svg width="14" height="22" viewBox="0 0 14 22" aria-hidden="true" focusable="false" className="shrink-0"><path d="M7 0 V20 M1 14 L7 20 L13 14" stroke={BRAND.ink} strokeWidth="1.5" fill="none" /></svg>
      <span>{children}</span>
    </p>
  );
}

/* ------------------------------------------------------------------ why */

const ELDERS = TARGET.ages[3];
const ALONE = TARGET.sizes[0];
/** The opening question's answer in a set of households: people of 65 or over living alone. */
const aloneIn = (homes: number[][]) => eldersAlone(homes);
const isElderAlone = (ages: number[]) => ages.length === 1 && ageBand(ages[0]) === 3;

/** The question as the two tables leave it: the margins known, the inside not. */
function CrossTable({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const th = 'border-b border-ink px-2 py-1 text-right text-[12px] font-semibold text-graphite';
  const td = 'border-b border-grid px-2 py-1 text-right';
  const unknown = <><span aria-hidden="true" className="font-bold text-graphite">?</span><span className="sr-only">{pt ? 'desconhecido' : 'unknown'}</span></>;
  const rows: Array<[string, ReactNode, ReactNode, number]> = [
    [pt ? 'Vivem sozinhas' : 'Live alone', unknown, unknown, ALONE],
    [pt ? 'Não vivem sozinhas' : 'Do not live alone', unknown, unknown, TARGET_PEOPLE - ALONE],
  ];
  return (
    <table className="mt-6 w-full max-w-[30rem] border-collapse text-[13px] tabular-nums">
      <caption className="mb-1 text-left text-[13px] font-semibold text-ink">{pt ? `Quantas das ${ELDERS} pessoas com 65 ou mais anos vivem sozinhas?` : `How many of the ${ELDERS} people aged 65 or over live alone?`}</caption>
      <thead>
        <tr>
          <th scope="col" className="border-b border-ink py-1 pl-0 pr-2 text-left text-[12px] font-semibold text-graphite"><span className="sr-only">{pt ? 'Pessoas' : 'People'}</span></th>
          <th scope="col" className={th}>{pt ? '65 ou mais' : '65 or over'}</th>
          <th scope="col" className={th}>{pt ? 'Menos de 65' : 'Under 65'}</th>
          <th scope="col" className={`${th} pr-0`}>Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, a, b, total]) => (
          <tr key={label}>
            <th scope="row" className="border-b border-grid py-1 pl-0 pr-2 text-left font-normal text-ink">{label}</th>
            <td className={td}>{a}</td><td className={td}>{b}</td><td className={`${td} pr-0 font-semibold`}>{total}</td>
          </tr>
        ))}
        <tr>
          <th scope="row" className="py-1 pl-0 text-left font-normal text-graphite">Total</th>
          <td className="px-2 py-1 text-right font-semibold">{ELDERS}</td>
          <td className="px-2 py-1 text-right font-semibold">{TARGET_PEOPLE - ELDERS}</td>
          <td className="py-1 pl-2 pr-0 text-right text-graphite">{TARGET_PEOPLE}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** The same tables, three parishes: the 23 people in the 10 homes three ways, each giving both tables. */
export function FigureWhy({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const ways = [
    { key: 'real', homes: agesOf(ARRANGEMENTS.real), name: pt ? 'Freguesia inicial' : 'Starting parish' },
    { key: 'none', homes: agesOf(ARRANGEMENTS.none), name: pt ? 'Outra arrumação' : 'Second arrangement' },
    { key: 'three', homes: agesOf(ARRANGEMENTS.three), name: pt ? 'Terceira arrumação' : 'Third arrangement' },
  ];
  const counts = ways.map(w => aloneIn(w.homes)).sort((a, b) => a - b);
  const list = pt ? `${counts[0]}, ${counts[1]} ou ${counts[2]}` : `${counts[0]}, ${counts[1]} or ${counts[2]}`;
  return (
    <Frame
      id="figura-porque"
      title={pt ? `As mesmas tabelas permitem ${list} pessoas com 65 ou mais anos a viver sozinhas` : `The same tables allow ${list} people aged 65 or over to live alone`}
      lede={pt
        ? `Estas duas tabelas do INE registam ${ALONE} pessoas a viver sozinhas e ${ELDERS} com 65 ou mais anos, sem cruzar os dois dados. As mesmas ${TARGET_PEOPLE} pessoas distribuem-se pelas ${TARGET_HOUSEHOLDS} casas de várias maneiras que produzem totais idênticos.`
        : `These two INE tables record ${ALONE} people living alone and ${ELDERS} aged 65 or over, without crossing the two. The same ${TARGET_PEOPLE} people fit into the ${TARGET_HOUSEHOLDS} homes in several ways that yield identical totals.`}
      note={exampleNote(locale, 'why')}
      twin={(
        <ChartTable
          summaryLabel={pt ? 'Ver as três arrumações em tabela' : 'View the three arrangements as a table'}
          caption={pt ? 'Três arrumações possíveis nas mesmas casas, com tabelas idênticas' : 'Three arrangements in the same homes matching the same tables'}
          columns={pt ? ['Arrumação', 'Idades por casa', '65+ a viver sozinhas'] : ['Arrangement', 'Ages by home', '65+ living alone']}
          align={[undefined, 'left', 'right']}
          rows={ways.map(w => [w.name, w.homes.map(h => h.join(', ')).join(' | '), aloneIn(w.homes)])}
        />
      )}
    >
      <ParishTables locale={locale} />
      <CrossTable locale={locale} />
      {ways.map(w => (
        <div key={w.key} className="mt-6">
          <p className="mb-2 text-[13px] text-ink"><span className="font-semibold">{w.name}</span>{pt ? `, ${aloneIn(w.homes)} com 65 ou mais anos a viver sozinhas` : `, ${aloneIn(w.homes)} aged 65 or over living alone`}</p>
          <Pool label={pt ? `${w.name}, com as ${TARGET_HOUSEHOLDS} casas e as idades de cada morador; o telhado escuro marca pessoas de 65 ou mais anos a viver sozinhas` : `${w.name}, showing the ${TARGET_HOUSEHOLDS} homes and their ages; a filled roof marks someone aged 65 or over living alone`}>
            {w.homes.map((ages, i) => <Home key={i} ages={ages} state={isElderAlone(ages) ? 'chosen' : 'plain'} label={isElderAlone(ages) ? (pt ? 'sozinha, 65+' : 'alone, 65+') : undefined} />)}
          </Pool>
        </div>
      ))}
      <AgeKey locale={locale} />
    </Frame>
  );
}

/** The public sample: whole households, from anywhere in the country, with no parish. */
export function FigureSample({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  return (
    <Frame
      id="figura-amostra"
      title={pt ? 'A amostra pública mostra casas inteiras, sem a freguesia' : 'The public sample shows whole households, without parishes'}
      lede={pt
        ? 'O Ficheiro de Uso Público dos Censos 2021 reúne cerca de 1 em cada 20 agregados do país, mantendo juntas as respostas de cada casa, mas indicando apenas a região (NUTS II).'
        : 'The 2021 Census Public Use File covers about 1 in 20 households nationwide, keeping each home’s answers together while naming only the region (NUTS II).'}
      note={pt
        ? `Amostra inventada com ${SAMPLE.length} agregados. Os registos reais do INE não podem ser redistribuídos.`
        : `Invented sample of ${SAMPLE.length} households. INE’s sample records cannot be redistributed.`}
    >
      <Pool label={pt ? `${SAMPLE.length} agregados inventados com as idades dos moradores` : `${SAMPLE.length} invented households showing each person’s age`}>
        {SAMPLE.map((ages, i) => <Home key={i} ages={ages} />)}
      </Pool>
      <AgeKey locale={locale} />
    </Frame>
  );
}

/** The opening question, answered by counting the chosen households. */
export function FigureAnswer({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const { lo, hi } = ELDERS_ALONE_RANGE;
  const real = aloneIn(agesOf(ARRANGEMENTS.real));
  const generated = aloneIn(EX.chosen.map(i => EX.kept[i]));
  const W = 320;
  const x = (v: number) => 12 + ((v - lo) / Math.max(1, hi - lo)) * (W - 40);
  const ry = 22;
  return (
    <Frame
      id="figura-resposta"
      title={pt ? `Na população sintética, ${generated} das ${ELDERS} pessoas com 65 ou mais anos vivem sozinhas` : `In the synthetic population, ${generated} of the ${ELDERS} people aged 65 or over live alone`}
      lede={pt
        ? `As tabelas apenas limitavam o resultado entre ${lo} e ${hi}, enquanto na freguesia inicial o valor era ${real}. O modelo devolve uma configuração compatível com as tabelas, que pode diferir da realidade.`
        : `The tables only bounded the figure between ${lo} and ${hi}, whereas the starting parish had ${real}. The model returns one arrangement consistent with the tables, which can differ from reality.`}
      note={exampleNote(locale)}
      twin={(
        <ChartTable
          summaryLabel={pt ? 'Ver em tabela' : 'View as a table'}
          caption={pt ? 'Pessoas com 65 ou mais anos a viver sozinhas no exemplo' : 'People aged 65 or over living alone in the example'}
          columns={pt ? ['', 'Pessoas'] : ['', 'People']}
          align={[undefined, 'right']}
          rows={[
            [pt ? 'Intervalo permitido pelas tabelas' : 'Range allowed by the tables', pt ? `${lo} a ${hi}` : `${lo} to ${hi}`],
            [pt ? 'Freguesia inicial' : 'Starting parish', real],
            [pt ? 'População sintética (uma execução)' : 'Synthetic population (one run)', generated],
          ]}
        />
      )}
    >
      <svg width={W} height={44} viewBox={`0 0 ${W} 44`} aria-hidden="true" focusable="false" className="block overflow-visible">
        <line x1={0} x2={W} y1={ry} y2={ry} stroke={BRAND.ink} strokeWidth={1} />
        {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map(v => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={ry} y2={ry + 5} stroke={BRAND.ink} strokeWidth={1} />
            <text x={x(v)} y={ry + 18} fontSize={12} fill={BRAND.muted} textAnchor="middle" fontFamily="inherit">{v}</text>
          </g>
        ))}
        <rect x={x(real) - 5} y={ry - 5} width={10} height={10} fill={BRAND.ink} stroke={BRAND.paper} strokeWidth={1.5} />
        <rect x={x(generated) - 1} y={ry - 13} width={2} height={18} fill={BRAND.ink} />
      </svg>
      <ul className="m-0 mt-3 list-none space-y-1 pl-0 text-[13px] text-ink">
        <li className="m-0 flex items-center gap-2">
          <span aria-hidden="true" className="inline-flex w-[26px] shrink-0 justify-center"><span className="inline-block size-2.5 bg-ink" /></span>
          <span>{pt ? 'Freguesia inicial: ' : 'Starting parish: '}<b className="tabular-nums">{real}</b></span>
        </li>
        <li className="m-0 flex items-center gap-2">
          <TickGlyph />
          <span>{pt ? 'População sintética: ' : 'Synthetic population: '}<b className="tabular-nums">{generated}</b><span className="text-graphite">{pt ? ', uma execução' : ', one run'}</span></span>
        </li>
      </ul>
    </Frame>
  );
}

/* ------------------------------------------------------------------ step 1 */

/** A household written one attribute at a time; the next choice reads everything already written. */
export function FigureLearn({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const rows: string[][] = pt
    ? [['Homem', '44 anos', 'Secundário', 'Empregado'], ['Mulher', '41 anos', 'Licenciatura', 'Empregada'], ['Homem']]
    : [['Man', '44', 'Secondary', 'Employed'], ['Woman', '41', 'Degree', 'Employed'], ['Man']];
  const options = AGE_BANDS[locale].map((band, i) => [band, [0.66, 0.24, 0.08, 0.02][i]] as [string, number]);
  const box = 'inline-flex min-h-8 items-center border border-rule px-2 text-[13px] text-ink';
  return (
    <Frame
      id="figura-aprender"
      title={pt ? 'Cada agregado constrói-se um atributo de cada vez' : 'Each household is built one attribute at a time'}
      lede={pt
        ? 'Treinado uma única vez na amostra pública dos Censos 2021, o gerador escolhe cada novo atributo a partir de tudo o que já escreveu sobre o agregado.'
        : 'Trained once on the 2021 Census public sample, the generator picks each new attribute from everything it has already written about the household.'}
      note={pt
        ? 'Agregado e barras ilustrativos. O gerador real produz idades ano a ano e mais atributos por pessoa, como estado civil, profissão e local de trabalho.'
        : 'Illustrative household and probabilities. The real generator produces single-year ages and further fields such as marital status, occupation and workplace.'}
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_15rem]">
        <ol className="m-0 list-none space-y-2 pl-0" aria-label={pt ? 'Agregado, pessoa a pessoa' : 'Household, person by person'}>
          {rows.map((row, i) => (
            <li key={i} className="m-0 flex flex-wrap items-center gap-1.5">
              <span className="w-full text-[12.5px] text-graphite sm:w-[4.5rem]">{pt ? `Pessoa ${i + 1}` : `Person ${i + 1}`}</span>
              {row.map((value, j) => (
                <span key={j} className="inline-flex items-center gap-1.5">
                  <span className={box}>{value}</span>
                  {(j < row.length - 1 || i < rows.length - 1) && <span aria-hidden="true" className="text-graphite">›</span>}
                </span>
              ))}
              {i === rows.length - 1 && <span className={`${box} border-dashed border-ink font-semibold`}>{pt ? 'idade?' : 'age?'}</span>}
            </li>
          ))}
        </ol>
        <div className="border-l border-ink pl-4">
          <p className="mb-2 text-[13px] font-semibold text-ink">{pt ? 'Idade provável da pessoa 3, depois das duas primeiras' : 'Likely age of person 3, given the first two'}</p>
          <ul className="m-0 list-none space-y-1.5 pl-0">
            {options.map(([band, p], i) => (
              <li key={band} className="m-0 grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-2 text-[12.5px] text-ink">
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block size-2.5" style={{ background: SERIES[i] }} />{band}</span>
                <span className="block h-[7px] bg-ink" style={{ width: `${p * 100}%`, minWidth: 2 }} />
              </li>
            ))}
          </ul>
          <p className="mb-0 mt-2 text-[12px] leading-4 text-graphite">
            {pt ? 'O caso mais provável é um filho. Como o modelo sorteia com estas probabilidades, gera com frequência uma criança e, noutras vezes, outra pessoa.' : 'A child is the likeliest outcome. Drawing from these probabilities, the model often produces a child and occasionally someone else.'}
          </p>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ step 2 */

/** The parish's tables, the 24 candidates, and the three the tables rule out. */
export function FigureCandidates({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const masked = EX_ALL.length - EX.kept.length;
  return (
    <Frame
      id="figura-candidatos"
      title={pt ? `Dos ${EX_ALL.length} agregados propostos, ${masked} caem logo na máscara` : `Of ${EX_ALL.length} proposed households, ${masked} fail the mask at once`}
      lede={pt
        ? 'Depois de ler as tabelas da freguesia, o gerador propõe candidatos. Como a tabela regista zero agregados de 5 ou mais pessoas, a máscara exclui logo quem tem esse tamanho.'
        : 'After reading the parish tables, the generator proposes candidates. Because the size table lists zero households of 5 or more people, the mask drops any candidate that large immediately.'}
      note={exampleNote(locale)}
    >
      <ParishTables locale={locale} />
      <Arrow>{pt ? 'o gerador lê as tabelas e propõe candidatos' : 'the generator reads the tables and proposes candidates'}</Arrow>
      <Pool label={pt ? 'Os 24 agregados candidatos e as idades de cada morador' : 'The 24 candidate households and each person’s age'}>
        {EX_ALL.map((ages, i) => <Home key={i} ages={ages} state={ages.length >= 5 ? 'masked' : 'plain'} label={ages.length >= 5 ? (pt ? 'fora' : 'out') : undefined} />)}
      </Pool>
      <AgeKey locale={locale} />
    </Frame>
  );
}

/** The kept candidates' weights after the reweighting, and both tables before and after. */
export function FigureTilt({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const maxW = Math.max(...EX.after);
  const prior = EX.before[0];
  const rows = (labels: readonly string[], target: readonly number[], c0: Counts, c1: Counts, key: 'sizes' | 'ages') =>
    labels.map((label, i) => [label, target[i], one(c0[key][i], locale), one(c1[key][i], locale)]);
  const sizeLabels = SIZE_LABELS[locale].slice(0, 4);
  return (
    <Frame
      id="figura-pesos"
      title={pt ? 'Os pesos ajustam-se o mínimo possível até as somas baterem certo' : 'Weights shift as little as possible until the totals match'}
      lede={pt
        ? 'Todos os candidatos partem do mesmo peso, marcado pelo traço fino. Como saíram demasiado jovens, os agregados com pessoas de 65 ou mais anos ganham peso e os casais novos perdem.'
        : 'Every candidate starts with the same weight, shown by the thin tick. Because the pool came out too young, households with someone aged 65 or over gain weight while young couples lose it.'}
      note={exampleNote(locale)}
      twin={(<>
        <ChartTable
          summaryLabel={pt ? 'Ver pesos em tabela' : 'View weights as a table'}
          caption={pt ? 'Peso de cada candidato antes e depois do ajuste' : 'Each candidate’s weight before and after fitting'}
          columns={pt ? ['Candidato', 'Idades', 'Peso antes', 'Peso depois'] : ['Candidate', 'Ages', 'Weight before', 'Weight after']}
          align={[undefined, 'left', 'right', 'right']}
          rows={EX.kept.map((ages, i) => [i + 1, ages.join(', '), two(EX.before[i], locale), two(EX.after[i], locale)])}
        />
        <ChartTable
          summaryLabel={pt ? 'Ver somas em tabela' : 'View sums as a table'}
          caption={pt ? 'Somas do exemplo antes e depois dos pesos' : 'Example parish totals before and after weighting'}
          columns={pt ? ['Célula', 'Tabela', 'Antes', 'Depois'] : ['Cell', 'Table', 'Before', 'After']}
          rows={[...rows(sizeLabels, TARGET.sizes, EX.countsBefore, EX.countsAfter, 'sizes'), ...rows(AGE_BANDS[locale], TARGET.ages, EX.countsBefore, EX.countsAfter, 'ages')]}
        />
      </>)}
    >
      <Pool label={pt ? `Os ${EX.kept.length} candidatos restantes e o peso de cada um` : `The ${EX.kept.length} remaining candidates and their weights`}>
        {EX.kept.map((ages, i) => <Home key={i} ages={ages} weight={EX.after[i]} prior={prior} maxWeight={maxW} />)}
      </Pool>
      <p className="mb-0 mt-3 text-[12px] text-graphite">
        <span aria-hidden="true" className="mr-1 inline-block h-1 w-6 align-middle bg-ink" />{pt ? 'peso após o ajuste; o traço fino marca o peso inicial, igual para todos' : 'weight after fitting; the thin tick marks the equal starting weight'}
      </p>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <TableBars title={pt ? 'Pessoas por idade' : 'People by age'} labels={AGE_BANDS[locale]} target={TARGET.ages} before={EX.countsBefore.ages} after={EX.countsAfter.ages} locale={locale} />
        <TableBars title={pt ? 'Agregados por número de pessoas' : 'Households by number of people'} labels={sizeLabels} target={TARGET.sizes.slice(0, 4)} before={EX.countsBefore.sizes.slice(0, 4)} after={EX.countsAfter.sizes.slice(0, 4)} locale={locale} />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ step 3 */

export function FigureChoose({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const chosen = new Set(EX.chosen);
  const sizeLabels = SIZE_LABELS[locale].slice(0, 4);
  return (
    <Frame
      id="figura-escolha"
      title={pt ? `Ficam ${households(TARGET_HOUSEHOLDS, pt)} inteiros e ${people(TARGET_PEOPLE, pt)}` : `${TARGET_HOUSEHOLDS} whole households remain, totalling ${TARGET_PEOPLE} people`}
      lede={pt
        ? 'Não existe 0,4 de um agregado. Escolhem-se agregados inteiros, cada um dentro ou fora, para ficar tão perto quanto possível das tabelas. Numa freguesia tão pequena testam-se todas as combinações e uma acerta nas duas tabelas, algo que nem sempre acontece numa freguesia real.'
        : 'You cannot keep 0.4 of a household. Whole households are picked, either in or out, to come as close to the tables as possible. In a parish this small every combination can be tested, and one matches both tables exactly, which does not always hold in a real parish.'}
      note={exampleNote(locale)}
      twin={(
        <ChartTable
          summaryLabel={pt ? 'Ver agregados escolhidos em tabela' : 'View chosen households as a table'}
          caption={pt ? 'Agregados escolhidos no exemplo' : 'Households chosen in the example parish'}
          columns={pt ? ['Agregado', 'Pessoas', 'Idades'] : ['Household', 'People', 'Ages']}
          align={[undefined, 'right', 'left']}
          rows={EX.chosen.map((i, n) => [n + 1, EX.kept[i].length, EX.kept[i].join(', ')])}
        />
      )}
    >
      <Pool label={pt ? `Os ${EX.kept.length} candidatos, com telhado escuro nos escolhidos` : `The ${EX.kept.length} candidates, with filled roofs on those chosen`}>
        {EX.kept.map((ages, i) => <Home key={i} ages={ages} state={chosen.has(i) ? 'chosen' : 'faded'} label={chosen.has(i) ? (pt ? 'escolhido' : 'chosen') : undefined} />)}
      </Pool>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <TableBars title={pt ? 'Pessoas por idade' : 'People by age'} labels={AGE_BANDS[locale]} target={TARGET.ages} after={EX.countsChosen.ages} locale={locale} />
        <TableBars title={pt ? 'Agregados por número de pessoas' : 'Households by number of people'} labels={sizeLabels} target={TARGET.sizes.slice(0, 4)} after={EX.countsChosen.sizes.slice(0, 4)} locale={locale} />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ step 4 */

export function FigureCollective({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const filled = 'inline-block size-3 shrink-0 bg-ink';
  const imputed = 'inline-block size-3 shrink-0 border border-ink bg-[repeating-linear-gradient(45deg,var(--color-ink)_0_1px,transparent_1px_4px)]';
  const empty = 'inline-block size-3 shrink-0 border border-dashed border-ink';
  const fields: Array<[string, string, string]> = pt
    ? [
      ['Sexo e idade', 'das contagens do INE', filled],
      ['Escolaridade', 'imputada de registos semelhantes', imputed],
      ['Núcleo familiar e trabalho', 'vazios', empty],
    ]
    : [
      ['Sex and age', 'from INE counts', filled],
      ['Education', 'imputed from similar records', imputed],
      ['Family nucleus and work', 'empty', empty],
    ];
  const chosen = EX.chosen.map(i => EX.kept[i]);
  return (
    <Frame
      id="figura-coletivos"
      title={pt ? 'Os moradores do lar seguem o mesmo modelo e a conta do INE' : 'Care-home residents come from the same model, matching INE’s count'}
      lede={pt
        ? `O INE regista ${people(CARE_HOME.length, pt)} no lar desta freguesia. O modelo gera-as uma a uma, com o tipo de alojamento, para se juntarem aos ${households(TARGET_HOUSEHOLDS, pt)} escolhidos.`
        : `INE counts ${CARE_HOME.length} people in this parish’s care home. The model generates them one by one with their type of quarters, alongside the ${TARGET_HOUSEHOLDS} chosen households.`}
      note={exampleNote(locale)}
    >
      <div className="flex flex-wrap items-end gap-x-1.5 gap-y-4">
        <ul aria-label={pt ? 'Agregados escolhidos' : 'Chosen households'} className="m-0 flex list-none flex-wrap gap-x-1.5 gap-y-4 pl-0">
          {chosen.map((ages, i) => <Home key={i} ages={ages} state="chosen" />)}
        </ul>
        <span aria-hidden="true" className="px-1 pb-6 text-[22px] leading-none text-ink">+</span>
        <ul aria-label={pt ? 'Lar' : 'Care home'} className="m-0 list-none pl-0">
          <li className="m-0 flex flex-col items-center gap-1">
            <HouseGlyph ages={CARE_HOME.map(p => p.age)} kind="collective" state="chosen" />
            <span className="text-[11px] leading-[14px] tabular-nums text-ink">{CARE_HOME.map(p => p.age).join(', ')}</span>
            <span className="text-[11px] font-semibold leading-[14px] text-ink">{pt ? 'lar' : 'care home'}</span>
          </li>
        </ul>
      </div>
      <dl className="mt-6 grid gap-2 border-t border-grid pt-3 text-[13px]">
        {fields.map(([field, how, mark]) => (
          <div key={field} className="grid grid-cols-[1rem_minmax(0,1fr)] items-baseline gap-x-2 sm:grid-cols-[1rem_minmax(0,13rem)_minmax(0,1fr)]">
            <span aria-hidden="true" className={`${mark} translate-y-[2px]`} />
            <dt className="font-semibold text-ink">{field}</dt>
            <dd className="col-start-2 m-0 text-ink sm:col-start-auto">{how}</dd>
          </div>
        ))}
      </dl>
    </Frame>
  );
}

/* ------------------------------------------------------------------ step 5 */

const SHOWN_COLUMNS: Array<['persons' | 'households', string]> = [
  ['persons', 'freguesia'], ['persons', 'sex'], ['persons', 'age'], ['persons', 'age_5y'],
  ['persons', 'education_level_code'], ['persons', 'employment_status_code'], ['households', 'hh_size'], ['persons', 'is_institutional'],
];

const PROVENANCE_WORD: Record<string, Record<Locale, string>> = {
  G: { pt: 'gerada', en: 'generated' },
  D: { pt: 'derivada', en: 'derived' },
  C: { pt: 'tornada coerente', en: 'made consistent' },
  X: { pt: 'do código geográfico', en: 'from the geographic code' },
  flag: { pt: 'indicador', en: 'flag' },
};

export function FigurePublish({ locale, release }: { locale: Locale; release: PopulationReleaseInfo }) {
  const pt = locale === 'pt';
  const columns = SHOWN_COLUMNS
    .map(([table, name]) => ({ table, name, provenance: release.column_dictionary[table]?.[name]?.provenance }))
    .filter((c): c is { table: 'persons' | 'households'; name: string; provenance: string } => typeof c.provenance === 'string');
  const residents = TARGET_PEOPLE + CARE_HOME.length;
  return (
    <Frame
      id="figura-publicar"
      title={pt ? 'Origem de cada coluna e escalão da freguesia' : 'Where each column comes from, and the parish’s size bracket'}
      lede={pt
        ? 'Amostra de colunas dos ficheiros de pessoas e agregados com a origem registada no dicionário. Os campos internos do modelo não são publicados.'
        : 'Sample columns from the person and household files with their dictionary origin. Internal model fields are omitted.'}
      note={pt
        ? 'Colunas e origens do dicionário desta versão. A freguesia de exemplo é inventada.'
        : 'Columns and origins from this release’s dictionary. The example parish is invented.'}
    >
      <table className="w-full border-collapse text-[13px]">
        <caption className="sr-only">{pt ? 'Colunas publicadas e origem' : 'Published columns and origin'}</caption>
        <thead>
          <tr className="border-b border-ink">
            <th scope="col" className="py-1 pr-3 text-left text-[12px] font-semibold text-graphite">{pt ? 'Coluna (ficheiro)' : 'Column (file)'}</th>
            <th scope="col" className="py-1 text-left text-[12px] font-semibold text-graphite">{pt ? 'Origem' : 'Origin'}</th>
          </tr>
        </thead>
        <tbody>
          {columns.map(c => (
            <tr key={`${c.table}.${c.name}`} className="border-b border-grid align-baseline">
              <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                <code className="break-all text-[12.5px] text-ink">{c.name}</code>{' '}
                <span className="text-[12px] text-graphite">({c.table === 'persons' ? (pt ? 'pessoas' : 'persons') : (pt ? 'agregados' : 'households')})</span>
              </th>
              <td className="py-1.5 text-ink">
                <b className="mr-1.5 font-semibold tabular-nums">{c.provenance}</b>
                <span className="text-graphite">{c.provenance.split('/').map(p => PROVENANCE_WORD[p]?.[locale] ?? p).join(pt ? ', depois ' : ', then ')}</span>
              </td>
            </tr>
          ))}
          <tr className="border-b border-grid align-baseline">
            <th scope="row" className="py-1.5 pr-3 text-left font-normal text-graphite line-through">{pt ? 'ligações aos registos da amostra' : 'links to sample records'}</th>
            <td className="py-1.5 text-ink">{pt ? 'retiradas' : 'removed'}</td>
          </tr>
          <tr className="align-baseline">
            <th scope="row" className="py-1.5 pr-3 text-left font-normal text-graphite line-through">{pt ? 'ligações entre cônjuges' : 'links between spouses'}</th>
            <td className="py-1.5 text-ink">{pt ? 'não incluídas' : 'not included'}</td>
          </tr>
        </tbody>
      </table>
      <p className="mb-0 mt-5 border-l-2 border-ink pl-3 text-[14px] text-ink">
        {pt
          ? <>Com {people(residents, pt)}, a freguesia de exemplo cai no escalão de <b className="font-semibold">menos de 500 residentes</b>, onde o erro típico é maior.</>
          : <>With {residents} residents, the example parish falls in the <b className="font-semibold">under 500 residents</b> bracket, where typical errors are largest.</>}
      </p>
    </Frame>
  );
}


