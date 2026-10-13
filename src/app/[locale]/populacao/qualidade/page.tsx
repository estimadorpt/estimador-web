import { setRequestLocale } from '@/i18n/request-locale';
import { Header } from '@/components/Header';
import { Link } from '@/i18n/routing';
import { SiteFooter } from '@/components/SiteFooter';
import { PageHero } from '@/components/PageHero';
import { Action } from '@/components/brand/Action';
import { NoMargin } from '@/components/instrument';
import { DataCard } from '@/components/viz/DataCard';
import { Disclosure } from '@/components/viz/Disclosure';
import { QualityBadge } from '@/components/population/QualityBadge';
import { PopulationSectionNav } from '@/components/population/SectionNav';
import { FitBars } from '@/components/population/quality/FitBars';
import { PopulationUnavailable, Section, StatusItem } from '@/components/population/quality/parts';
import {
  ACCIDENTAL_MATCHES,
  FIT_EXPLAINED,
  FITTED_TABLES,
  GLOSSARY,
  LIMITATIONS,
  REPLACED,
  PRIVACY_FINDINGS,
  RELEASE_GATES,
  SCORED_ONLY_TABLES,
  SIZE_BAND,
  constraintLabel,
  formatCount,
  formatDay,
  formatFit,
} from '@/components/population/quality/copy';
import { POPULATION_DOWNLOADS, POPULATION_PUBLISHED, POPULATION_RELEASE, POPULATION_ROUTES } from '@/lib/config/population';
import { bandNote, HONESTY, SIZE_BAND_ORDER, type Locale } from '@/lib/population/labels';
import { loadPopulationMeta, loadPopulationScorecard } from '@/lib/utils/population-data-loader';
import { createPageMetadata } from '@/lib/metadata';

/**
 * The page's finding, read from the scorecard: the release passed its gates
 * (headline.passes_gate with status "ok", as the gates item below says), or,
 * without that, a plain statement of what the page is.
 */
function qualityFinding(passed: boolean, locale: Locale): { title: string; metaTitle: string } {
  const pt = locale === 'pt';
  if (passed) {
    return pt
      ? { title: `A versão ${POPULATION_RELEASE} passou os critérios de publicação`, metaTitle: `A versão ${POPULATION_RELEASE} passou os critérios de publicação` }
      : { title: `Release ${POPULATION_RELEASE} passed its publication gates`, metaTitle: `Release ${POPULATION_RELEASE} passed its publication gates` };
  }
  return pt
    ? { title: `A qualidade da versão ${POPULATION_RELEASE}, medida contra o INE`, metaTitle: `A qualidade da população sintética ${POPULATION_RELEASE}` }
    : { title: `The quality of release ${POPULATION_RELEASE}, measured against INE`, metaTitle: `The quality of the synthetic population ${POPULATION_RELEASE}` };
}

const releasePassed = (scorecard: { headline: { passes_gate: boolean }; status: string } | null) =>
  Boolean(scorecard && scorecard.headline.passes_gate && scorecard.status === 'ok');

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  const scorecard = await loadPopulationScorecard();
  return createPageMetadata({
    locale,
    path: POPULATION_ROUTES.quality,
    title: qualityFinding(releasePassed(scorecard), pt ? 'pt' : 'en').metaTitle,
    description: pt
      ? `Critérios de publicação, ajuste às tabelas do INE por tamanho de freguesia, a dimensão e o erro de cada freguesia, privacidade e limitações conhecidas da versão ${POPULATION_RELEASE}.`
      : `Release gates, fit to INE’s tables by parish size, each parish’s size and error, privacy and the known limitations of release ${POPULATION_RELEASE}.`,
  });
}

export default async function PopulationQuality({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = raw === 'en' ? 'en' : 'pt';
  setRequestLocale(locale);
  const pt = locale === 'pt';
  const [scorecard, meta] = await Promise.all([loadPopulationScorecard(), loadPopulationMeta()]);
  // The run-to-run spread was measured on a test bed, a few parishes per band: its size, from the release's own record.
  const bedParishes = meta
    ? SIZE_BAND_ORDER.reduce((sum, band) => sum + (meta.size_bands?.[band]?.run_to_run_spread?.parishes ?? 0), 0)
    : 0;
  // Said only when the release's own record shows it: under 500 residents the spread is at least half the band's typical error.
  const smallSpread = meta?.size_bands?.lt_500?.run_to_run_spread;
  const smallBarelyReproducible = Boolean(smallSpread && smallSpread.median >= 0.5 * smallSpread.typical_error);

  // No band verdict (MR2-02, round-1 M-15): the July pre-registered ranges were
  // set for an out-of-fit check with an earlier engine, and the errors on this
  // page are in-sample. From v1.1 the scorecard no longer carries them
  // (DECISIONS §26 D6), and the size bands' notes are the release's own.

  const source = pt
    ? `Avaliação da versão ${POPULATION_RELEASE} · Censos 2021 (INE)`
    : `Evaluation of release ${POPULATION_RELEASE} · 2021 Census (INE)`;
  // The release's own date ("datada de", as on /dados); GitHub's upload day is said only there (FR3-09).
  const updated = pt ? `Versão de ${formatDay(POPULATION_PUBLISHED, locale)}` : `Release dated ${formatDay(POPULATION_PUBLISHED, locale)}`;
  // One scale for the two fit charts, so equal bars mean equal errors side by side (METH3-08).
  const fitValues = scorecard
    ? [...scorecard.strata.map(stratum => stratum.person_srmse_median.value), ...scorecard.constraints.map(table => table.srmse_median.value)]
    : [];
  const fitTop = Math.max(...fitValues, 0.0001);

  const passed = releasePassed(scorecard);
  const privacyPassed = scorecard?.privacy.status === 'pass';

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <PopulationSectionNav current="quality" locale={locale} />
      <PageHero
        measure="wide"
        compact
        back={{ href: POPULATION_ROUTES.hub, label: pt ? 'População sintética' : 'Synthetic population', locale }}
        eyebrow={pt ? `População sintética · versão ${POPULATION_RELEASE}` : `Synthetic population · release ${POPULATION_RELEASE}`}
        title={qualityFinding(passed, locale).title}
        lede={pt
          ? 'O que verificámos antes de publicar, quão perto a população gerada fica das tabelas dos Censos, o que fizemos pela privacidade e onde os dados são mais fracos.'
          : 'What we checked before publishing, how close the generated population comes to the Census tables, what we did for privacy, and where the data are weakest.'}
        meta={<><span>{pt ? 'Censos 2021 (INE)' : '2021 Census (INE)'}</span><span>{updated}</span></>}
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12"><div className="max-w-5xl space-y-12">
        {!scorecard || !meta ? (
          <PopulationUnavailable locale={locale} />
        ) : (
          <>
            {/* One model run, so no margin: the sign and the caveat come before the first figure. */}
            <p className="flex max-w-3xl flex-col gap-1">
              <NoMargin locale={locale} />
              <span className="text-sm text-ink">{HONESTY.synthetic[locale]}</span>
            </p>

            <section aria-labelledby="estado-title" className="space-y-6">
              <h2 id="estado-title" className="border-b border-ink pb-2 text-[26px] leading-7 text-ink md:text-[28px] md:leading-8">
                {pt ? 'Critérios de publicação' : 'Release gates'}
              </h2>
              <div role="note" className="max-w-3xl border-l-2 border-ink pl-4 text-sm leading-relaxed text-ink">
                <p className="mb-1 font-semibold">{pt ? 'Antes de ler qualquer número.' : 'Before reading any figure.'}</p>
                <p>{scorecard.honesty_notes[2]?.[locale]}</p>
                <p className="mt-1.5">
                  {pt
                    ? 'Na prática: lê cada número por si, sem o ordenar nem o comparar com outro como se a diferença fosse certa.'
                    : 'In practice: read each figure on its own, without ranking it or comparing it with another as if the difference were certain.'}
                </p>
                {/* The scorecard's other notes, verbatim; they are written for the producer's general format (intervals, status codes). */}
                <Disclosure className="mt-2" summary={pt ? 'Notas da ficha de avaliação (texto original)' : 'Scorecard notes (original wording)'}>
                  <p className="mb-2">
                    {pt
                      ? 'Escritas para o formato geral da ficha, que prevê várias execuções do modelo. Nesta versão, com uma só execução, não há intervalos; «R=1» quer dizer uma execução, e o estado «ok» quer dizer que a avaliação e a auditoria de privacidade foram aprovadas.'
                      : 'Written for the scorecard’s general format, which expects several model runs. In this release, with a single run, there are no intervals; “R=1” means one run, and the “ok” status means the evaluation and the privacy audit passed.'}
                  </p>
                  <ul className="mb-1 list-disc space-y-1 pl-5">
                    {scorecard.honesty_notes.slice(0, 2).map(note => <li key={note.en}>{note[locale]}</li>)}
                  </ul>
                </Disclosure>
              </div>
              <div className="grid gap-x-8 gap-y-5 md:grid-cols-3">
                <StatusItem
                  tone={scorecard.headline.passes_gate && scorecard.status === 'ok' ? 'pass' : 'caveat'}
                  label={pt ? 'Critérios de publicação' : 'Release gates'}
                  value={scorecard.headline.passes_gate && scorecard.status === 'ok' ? (pt ? 'Aprovados' : 'Passed') : (pt ? 'Por confirmar' : 'Not confirmed')}
                >
                  {pt ? 'Decisões que bloqueiam a publicação se falharem.' : 'Fail-closed decisions the release depends on.'}
                </StatusItem>
                <StatusItem
                  tone="caveat"
                  label={pt ? 'Execuções do modelo' : 'Model runs'}
                  value={scorecard.provenance.n_replicates === 1 ? (pt ? 'Uma única execução' : 'A single run') : formatCount(scorecard.provenance.n_replicates, locale)}
                >
                  {pt ? 'Sem amplitude entre execuções: nada aqui é um intervalo, nem uma ordenação.' : 'No across-run range: nothing here is an interval, nor a ranking.'}
                </StatusItem>
                <StatusItem
                  tone={scorecard.privacy.status === 'pass' ? 'pass' : 'caveat'}
                  label={pt ? 'Auditoria de privacidade' : 'Privacy audit'}
                  value={scorecard.privacy.status === 'pass' ? (pt ? 'Aprovada' : 'Passed') : (pt ? 'Por confirmar' : 'Not confirmed')}
                >
                  {pt
                    ? `Auditoria nacional, feita sobre a população da versão 1.0.0, a mesma da versão ${POPULATION_RELEASE}.`
                    : `A national audit, run on the release 1.0.0 population, which release ${POPULATION_RELEASE} keeps unchanged.`}
                </StatusItem>
              </div>
              <div className="border-t border-rule pt-3">
                <h3 className="text-[19px] leading-6 text-ink">{pt ? 'Os critérios que decidem a publicação' : 'The gates the release depends on'}</h3>
                <p className="mt-1 text-sm text-graphite">{pt ? `Da ficha do modelo, versão ${POPULATION_RELEASE}` : `From the model card, release ${POPULATION_RELEASE}`}</p>
                <ul className="mt-4 space-y-2.5">
                  {RELEASE_GATES.map(gate => (
                    <li key={gate.en} className="flex gap-2.5 text-[15px] leading-relaxed text-ink">
                      <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
                      <span>{gate[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <Section
              id="ajuste"
              title={pt ? 'O ajuste às tabelas do INE' : 'The fit to INE’s tables'}
              lede={<p>{FIT_EXPLAINED[locale]}</p>}
            >
              {/* Stacked, each at its own height: 4 bars beside 12 left the shorter card
                  stretched around a blank band. One above the other, the two share the
                  card width, so the same bar length is the same error in both. */}
              <div className="grid gap-6">
                <DataCard
                  title={pt ? 'Erro do ajuste, por tamanho de freguesia' : 'Fit error, by parish size'}
                  subtitle={pt ? 'Mediana entre freguesias, todas as células das 12 tabelas de pessoas; classes pelos residentes do INE; mesma escala do gráfico abaixo' : 'Median across parishes, all cells of the 12 person tables; bands by INE’s residents; same scale as the chart below'}
                  source={source}
                  updated={updated}
                  methodologyHref={POPULATION_ROUTES.methodology}
                  methodologyLabel={pt ? 'Metodologia' : 'Methodology'}
                  locale={locale}
                >
                  <FitBars
                    caption={pt ? 'Erro do ajuste face às tabelas do INE, por tamanho de freguesia' : 'Fit error against INE’s tables, by parish size'}
                    columns={[pt ? 'Tamanho' : 'Size', pt ? 'Erro do ajuste' : 'Fit error']}
                    noteColumn={pt ? 'Freguesias' : 'Parishes'}
                    max={fitTop}
                    rows={scorecard.strata.map(stratum => ({
                      key: stratum.key,
                      label: SIZE_BAND[stratum.key]?.[locale] ?? (pt ? stratum.label : stratum.label_en),
                      note: pt ? `${formatCount(stratum.n_parishes, locale)} freguesias` : `${formatCount(stratum.n_parishes, locale)} parishes`,
                      value: stratum.person_srmse_median.value,
                      display: formatFit(stratum.person_srmse_median.value, locale),
                    }))}
                  />
                </DataCard>
                <DataCard
                  title={pt ? 'Erro típico, por tabela' : 'Typical error, by table'}
                  subtitle={pt ? 'Mediana entre freguesias do erro de cada uma das 12 tabelas de pessoas usadas no ajuste (as de agregados não têm mediana publicada); mesma escala do gráfico acima' : 'Median across parishes of the error of each of the 12 fitted person tables (the household tables have no published median); same scale as the chart above'}
                  source={source}
                  updated={updated}
                  methodologyHref={POPULATION_ROUTES.methodology}
                  methodologyLabel={pt ? 'Metodologia' : 'Methodology'}
                  locale={locale}
                >
                  <FitBars
                    caption={pt ? 'Erro típico face às tabelas do INE, por tabela' : 'Typical error against INE’s tables, by table'}
                    columns={[pt ? 'Tabela' : 'Table', pt ? 'Erro típico' : 'Typical error']}
                    max={fitTop}
                    rows={scorecard.constraints.map(table => ({
                      key: table.key,
                      label: constraintLabel(table.key, { pt: table.label, en: table.label_en }, locale),
                      value: table.srmse_median.value,
                      display: formatFit(table.srmse_median.value, locale),
                    }))}
                  />
                </DataCard>
              </div>
              <p className="mt-4 max-w-3xl text-sm leading-relaxed text-graphite">
                {pt
                  ? 'Com poucas pessoas, cada uma pesa mais em cada tabela: por isso a página de cada freguesia mostra no topo a sua dimensão e o seu erro típico, ao lado da mediana da sua dimensão.'
                  : 'With few people, each one weighs more in every table: that is why every parish page shows its size and its typical error at the top, beside the median for its size.'}
              </p>
              <div id="tabelas" className="mt-8 border-t border-rule pt-3">
                <h3 className="text-[19px] leading-6 text-ink">{pt ? 'As tabelas usadas' : 'The tables used'}</h3>
                <div className="mt-3 grid gap-6 md:grid-cols-2">
                  <div>
                    <p className="text-[12px] text-graphite">{pt ? 'Usadas no ajuste e avaliadas' : 'Fitted and scored'}</p>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink">
                      {FITTED_TABLES.map(item => <li key={item.en}>{item[locale]}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="text-[12px] text-graphite">{pt ? 'Só avaliadas, fora do ajuste' : 'Scored only, not fitted'}</p>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink">
                      {SCORED_ONLY_TABLES.map(item => <li key={item.en}>{item[locale]}</li>)}
                    </ul>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-graphite">
                  {pt
                    ? 'A ficha de avaliação publica a mediana só das 12 tabelas de pessoas do gráfico. A idade ano a ano também é medida, à parte: não é uma das 21 tabelas da cobertura nem das 12 tabelas de pessoas do ajuste, e não entra no erro típico nem na «pior tabela» de cada freguesia. O ficheiro de qualidade traz, para cada freguesia, o seu erro típico, a pior das 12 tabelas e o seu erro (worst_constraint); a página de dados diz que tabela é cada código.'
                    : 'The scorecard publishes a median only for the 12 person tables in the chart. Single-year age is also measured, apart: it is not one of the 21 coverage tables nor of the 12 fitted person tables, and it counts towards neither a parish’s typical error nor its “worst table”. The quality file gives, for each parish, its typical error, the worst of the 12 tables and that table’s error (worst_constraint); the data page says which table each code is.'}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-graphite">
                  {pt
                    ? <>Os erros dos gráficos são medidos nas tabelas usadas no ajuste: dizem quão perto o ajuste chegou. A ficha do modelo refere uma verificação independente, com uma tabela de agregados deixada de fora do ajuste, mas não publica o seu erro (ver <a href="#retrodicao" className="font-semibold text-ink underline underline-offset-4">«A verificação fora do ajuste»</a>).</>
                    : <>The errors in the charts are measured on the tables used in the fit: they say how close the fit came. The model card mentions an independent check, with a household table held out of the fit, but does not publish its error (see <a href="#retrodicao" className="font-semibold text-ink underline underline-offset-4">“The out-of-fit check”</a>).</>}
                </p>
              </div>
            </Section>

            <Section
              id="dimensao"
              title={pt ? 'A dimensão e o erro de cada freguesia' : 'Each parish’s size and error'}
              lede={<p>{pt
                ? 'Todas as freguesias são publicadas, e todas respondem com os seus próprios números; a página de cada uma mostra no topo a sua dimensão, pelos residentes que o INE contou, e o seu erro típico, ao lado da mediana da sua dimensão. A dimensão diz com que cuidado ler os números, mas não esconde nada. As notas e os erros abaixo vêm com os dados desta versão e foram medidos nas suas freguesias.'
                : 'Every parish is published, and every parish answers with its own figures; each parish page shows at the top its size, by the residents INE counted, and its typical error, beside the median for its size. The size says how carefully to read the numbers, but it hides nothing. The notes and errors below come with this release’s data and were measured on its parishes.'}</p>}
            >
              {/* The four cards hold the same five rows (band, count, the release's note,
                  the band's measured error, the run-to-run spread), on one subgrid from md,
                  so their hairlines line up and they end together. Smallest first: the
                  natural order of the bands, never an order by error. */}
              <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-4">
                {SIZE_BAND_ORDER.map(band => {
                  const entry = meta.size_bands?.[band];
                  const measured = entry?.person_srmse_median;
                  const spread = entry?.run_to_run_spread;
                  return (
                    <div key={band} className="flex flex-col border-t border-ink pt-3 md:row-span-5 md:grid md:grid-rows-subgrid">
                      <QualityBadge kind={band} locale={locale} className="self-start justify-self-start text-[15px]" />
                      <div className="mt-3">
                        <p className="fig text-3xl text-ink">{formatCount(meta.counts.size_bands?.[band] ?? 0, locale)}</p>
                        <p className="text-sm text-graphite">{pt ? 'freguesias' : 'parishes'}</p>
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-ink">{bandNote(meta.size_bands, band, locale)}</p>
                      <p className="mt-3 border-t border-grid pt-3 text-sm leading-relaxed text-graphite">
                        {measured
                          ? (pt
                            ? <>Erro típico, mediana das freguesias: <span className="fig text-ink">{formatFit(measured.median, locale)}</span> (metade entre {formatFit(measured.q25, locale)} e {formatFit(measured.q75, locale)}).</>
                            : <>Typical error, median across parishes: <span className="fig text-ink">{formatFit(measured.median, locale)}</span> (half between {formatFit(measured.q25, locale)} and {formatFit(measured.q75, locale)}).</>)
                          : (pt ? 'Sem erro medido nesta versão.' : 'No measured error in this release.')}
                      </p>
                      <p className="mt-3 border-t border-grid pt-3 text-sm leading-relaxed text-graphite">
                        {spread
                          ? (pt
                            ? <>Treinado de novo, o modelo muda o erro de uma freguesia em cerca de <span className="fig text-ink">{formatFit(spread.median, locale)}</span> (medido em {formatCount(spread.parishes, locale)} freguesias de teste).</>
                            : <>Trained again, the model moves a parish’s error by about <span className="fig text-ink">{formatFit(spread.median, locale)}</span> (measured on {formatCount(spread.parishes, locale)} test parishes).</>)
                          : null}
                      </p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-6 max-w-3xl text-sm leading-relaxed text-ink">{meta.one_run?.[locale]}</p>
              {bedParishes > 0 && (
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-graphite">
                  {pt
                    ? `A variação entre treinos foi medida num conjunto de teste de ${formatCount(bedParishes, locale)} freguesias, treinando o modelo duas vezes com sementes diferentes; não é uma medida do país inteiro.${smallBarelyReproducible ? ' Abaixo de 500 residentes, é quase do tamanho do próprio erro: duas freguesias pequenas com erros parecidos não se distinguem.' : ''}`
                    : `The run-to-run variation was measured on a test set of ${formatCount(bedParishes, locale)} parishes, training the model twice with different seeds; it is not a measurement of the whole country.${smallBarelyReproducible ? ' Under 500 residents it is almost as large as the error itself: two small parishes with similar errors cannot be told apart.' : ''}`}
                </p>
              )}
              {meta.counts.suppressed_cells > 0 && meta.minimum_cell > 0 ? (
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-graphite">
                  {pt
                    ? `Em qualquer dimensão, uma categoria com menos de ${meta.minimum_cell} pessoas ou agregados gerados aparece como «Suprimido», nunca como zero.`
                    : `At any size, a category with fewer than ${meta.minimum_cell} generated people or households shows as “Suppressed”, never as zero.`}
                </p>
              ) : (
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-graphite">{HONESTY.zero[locale]}</p>
              )}
              <p className="mt-4 max-w-3xl text-sm leading-relaxed text-graphite">
                {REPLACED[locale]}{' '}
                <Link href={`${POPULATION_ROUTES.data}#versao`} locale={locale} className="font-semibold text-ink underline underline-offset-4">
                  {pt ? 'O que mudou entre elas' : 'What changed between them'}
                </Link>
              </p>
            </Section>

            <Section
              id="glossario"
              title={pt ? 'Glossário' : 'Glossary'}
            >
              <dl className="divide-y divide-grid border-y border-ink">
                {GLOSSARY.map(entry => (
                  <div key={entry.term.en} className="grid gap-2 py-4 md:grid-cols-[240px_1fr]">
                    <dt className="font-semibold text-ink">{entry.term[locale]}</dt>
                    <dd className="leading-relaxed text-ink">{entry.body[locale]}</dd>
                  </div>
                ))}
              </dl>
            </Section>

            <Section
              id="privacidade"
              title={privacyPassed
                ? (pt ? 'A auditoria de privacidade foi aprovada' : 'The privacy audit passed')
                : (pt ? 'Privacidade' : 'Privacy')}
              lede={<p>{pt
                ? 'Os registos são gerados: não têm nomes nem moradas, e não há uma ligação registo a registo a quem respondeu. A auditoria nacional de privacidade, feita sobre a população publicada, foi aprovada. A amostra de que se fala é o Ficheiro de Uso Público dos Censos 2021, de onde o modelo aprendeu as relações entre atributos.'
                : 'The records are generated: they carry no names or addresses, and there is no record-to-record link to respondents. The national privacy audit, run on the published population, passed. The sample referred to is the Census 2021 Public Use File, from which the model learned how attributes relate.'}</p>}
            >
              <dl className="divide-y divide-grid border-y border-ink">
                {PRIVACY_FINDINGS.map(finding => (
                  <div key={finding.title.en} className="grid gap-2 py-5 md:grid-cols-[240px_1fr]">
                    <dt className="font-semibold text-ink">{finding.title[locale]}</dt>
                    <dd className="leading-relaxed text-ink">{finding.body[locale]}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 max-w-3xl leading-relaxed text-ink">
                <strong>{ACCIDENTAL_MATCHES[locale]}</strong>
              </p>
            </Section>

            <Section
              id="limitacoes"
              title={pt ? 'Onde os dados são mais fracos' : 'Where the data are weakest'}
              lede={<p>{pt
                ? <>Limitações conhecidas da população gerada (a mesma da versão 1.0.0 à {POPULATION_RELEASE}), declaradas em vez de escondidas. A <a href={POPULATION_DOWNLOADS.modelCard} className="font-semibold text-ink underline underline-offset-4">ficha do modelo</a> remete o plano para as resolver para a próxima versão (a 1.1, uma versão corrigida da população sintética de 2021); cada correção fica registada nas <a href={POPULATION_DOWNLOADS.errata} className="font-semibold text-ink underline underline-offset-4">erratas</a>.</>
                : <>Known limitations of the generated population (the same from release 1.0.0 to {POPULATION_RELEASE}), declared rather than hidden. The <a href={POPULATION_DOWNLOADS.modelCard} className="font-semibold text-ink underline underline-offset-4">model card</a> leaves the plan to remove them to the next release (1.1, a corrected synthetic population for 2021); every correction is recorded in the <a href={POPULATION_DOWNLOADS.errata} className="font-semibold text-ink underline underline-offset-4">errata</a>.</>}</p>}
            >
              <ol className="grid gap-x-8 gap-y-6 md:grid-cols-2">
                {LIMITATIONS.map(limitation => (
                  <li key={limitation.title.en} className="border-t border-rule pt-3">
                    <h3 className="text-base font-semibold text-ink">{limitation.title[locale]}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink">{limitation.body[locale]}</p>
                  </li>
                ))}
              </ol>
              {/* The out-of-fit check is not published yet: one paragraph here, not an empty section (FRESH-13). */}
              <div id="retrodicao" className="mt-8 max-w-3xl border-t border-rule pt-3 text-sm leading-relaxed text-ink">
                <h3 className="text-base font-semibold text-ink">{pt ? 'A verificação fora do ajuste' : 'The out-of-fit check'}</h3>
                <p className="mt-2">
                  {scorecard.retrodiction.status === 'unavailable'
                    ? (pt
                      ? 'Ainda não se sabe: comparar a população gerada com números que o modelo não usou (a retrodição) aguarda um apuramento separado, e a ficha de avaliação marca-a como «ainda não disponível». Quando for feita, sai com uma versão nova da população.'
                      : 'Not yet known: comparing the generated population with figures the model did not use (retrodiction) awaits a separate tabulation, and the scorecard marks it “not yet available”. When it is done, it comes with a new release of the population.')
                    : (pt ? `Estado na ficha de avaliação: ${scorecard.retrodiction.status}.` : `Status in the scorecard: ${scorecard.retrodiction.status}.`)}
                </p>
                <p className="mt-2">
                  {pt
                    ? 'Antes de gerar esta população, registámos intervalos de erro para essa verificação fora do ajuste, com a versão anterior do modelo. Os erros desta página são medidos nas tabelas do ajuste, por isso não se comparam com esses intervalos, e a página não diz se ficaram «dentro» ou «abaixo» deles.'
                    : 'Before generating this population, we registered error ranges for that out-of-fit check, with the earlier version of the model. The errors on this page are measured on the fitted tables, so they do not compare with those ranges, and the page does not say whether they landed “inside” or “below” them.'}
                </p>
              </div>
            </Section>


            <section aria-label={pt ? 'Para saber mais' : 'Further reading'} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-rule pt-8">
              <Action href={POPULATION_ROUTES.methodology} locale={locale} arrow>{pt ? 'Como foi feita a população' : 'How the population was made'}</Action>
              <Action external href={POPULATION_DOWNLOADS.modelCard} variant="text" arrow>{pt ? 'Ficha do modelo (GitHub, em inglês)' : 'Model card (GitHub)'}</Action>
              <Action href={POPULATION_ROUTES.data} locale={locale} variant="text" arrow>{pt ? 'Fazer download dos dados' : 'Download the data'}</Action>
            </section>
          </>
        )}
      </div></div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
