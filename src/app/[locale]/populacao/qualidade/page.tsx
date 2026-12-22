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
} from '@/components/population/quality/copy';
import { POPULATION_DOWNLOADS, POPULATION_PUBLISHED, POPULATION_RELEASE, POPULATION_ROUTES } from '@/lib/config/population';
import { bandNote, errorPoints, formatErrorPercent, HONESTY, SIZE_BAND_ORDER, type Locale } from '@/lib/population/labels';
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
      ? `Critérios de publicação, ajuste às tabelas do INE, dimensão e erro de cada freguesia, privacidade e limitações conhecidas da versão ${POPULATION_RELEASE}.`
      : `Release gates, fit to INE’s tables by parish size, each parish’s size and error, privacy and the known limitations of release ${POPULATION_RELEASE}.`,
  });
}

export default async function PopulationQuality({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = raw === 'en' ? 'en' : 'pt';
  setRequestLocale(locale);
  const pt = locale === 'pt';
  const [scorecard, meta] = await Promise.all([loadPopulationScorecard(), loadPopulationMeta()]);

  // No band verdict (MR2-02, round-1 M-15): the July pre-registered ranges were
  // set for an out-of-fit check with an earlier engine, and the errors on this
  // page are in-sample. From v1.1 the scorecard no longer carries them
  // (DECISIONS §26 D6), and the size bands' notes are the release's own.

  const source = pt
    ? `Avaliação da versão ${POPULATION_RELEASE}, Censos 2021 (INE)`
    : `Evaluation of release ${POPULATION_RELEASE}, 2021 Census (INE)`;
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
        eyebrow={pt ? `População sintética, versão ${POPULATION_RELEASE}` : `Synthetic population, release ${POPULATION_RELEASE}`}
        title={qualityFinding(passed, locale).title}
        lede={pt
          ? 'O que verificámos antes de publicar, a que distância a população ficou das tabelas do INE, o teste de privacidade e os pontos fracos dos dados.'
          : 'What we checked before publishing, how far the population is from INE’s tables, the privacy test and the weak points of the data.'}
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
                <p className="mb-1 font-semibold">{pt ? 'Uma só execução do modelo' : 'A single run of the model'}</p>
                <p>{scorecard.honesty_notes[2]?.[locale]}</p>
                <p className="mt-1.5">
                  {pt
                    ? 'Lê cada número por si. Não ordenes freguesias nem tires conclusões de diferenças pequenas entre elas.'
                    : 'Read each figure on its own. Do not rank parishes or draw conclusions from small differences between them.'}
                </p>
                {/* The scorecard's other notes, verbatim; they are written for the producer's general format (intervals, status codes). */}
                <Disclosure className="mt-2" summary={pt ? 'Notas da ficha de avaliação (texto original)' : 'Scorecard notes (original wording)'}>
                  <p className="mb-2">
                    {pt
                      ? 'Estas notas servem para qualquer versão e contam com várias execuções do modelo. Esta versão tem uma, por isso não há intervalos. «R=1» quer dizer uma execução; «ok» quer dizer que passou a avaliação e a auditoria de privacidade.'
                      : 'These notes are written for any release and expect several model runs. This release has one, so there are no intervals. “R=1” means one run; “ok” means it passed the evaluation and the privacy audit.'}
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
                  {pt ? 'Se um falhar, a versão não é publicada.' : 'If one fails, the release is not published.'}
                </StatusItem>
                <StatusItem
                  tone="caveat"
                  label={pt ? 'Execuções do modelo' : 'Model runs'}
                  value={scorecard.provenance.n_replicates === 1 ? (pt ? 'Uma única execução' : 'A single run') : formatCount(scorecard.provenance.n_replicates, locale)}
                >
                  {pt ? 'Com uma só, não há intervalos para mostrar.' : 'With only one, there are no intervals to show.'}
                </StatusItem>
                <StatusItem
                  tone={scorecard.privacy.status === 'pass' ? 'pass' : 'caveat'}
                  label={pt ? 'Auditoria de privacidade' : 'Privacy audit'}
                  value={scorecard.privacy.status === 'pass' ? (pt ? 'Aprovada' : 'Passed') : (pt ? 'Por confirmar' : 'Not confirmed')}
                >
                  {pt
                    ? 'Feita sobre toda a população publicada.'
                    : 'Run on the whole published population.'}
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
                  subtitle={pt ? 'Mediana das freguesias de cada dimensão, em percentagem de uma célula média. A escala é a do gráfico seguinte.' : 'Median of the parishes of each size, as a share of an average cell. Same scale as the next chart.'}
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
                      display: formatErrorPercent(stratum.person_srmse_median.value, locale),
                    }))}
                  />
                </DataCard>
                <DataCard
                  title={pt ? 'Erro típico, por tabela' : 'Typical error, by table'}
                  subtitle={pt ? 'Mediana de todas as freguesias, para cada uma das 12 tabelas de pessoas, em percentagem de uma célula média.' : 'Median of all parishes, for each of the 12 person tables, as a share of an average cell.'}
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
                      display: formatErrorPercent(table.srmse_median.value, locale),
                    }))}
                  />
                </DataCard>
              </div>
              <p className="mt-4 max-w-3xl text-sm leading-relaxed text-graphite">
                {pt
                  ? 'Nas freguesias pequenas o erro é maior porque cada pessoa pesa mais em cada tabela.'
                  : 'The error is larger in small parishes because each person weighs more in every table.'}
              </p>
              <div id="tabelas" className="mt-8 border-t border-rule pt-3">
                <h3 className="text-[19px] leading-6 text-ink">{pt ? 'As tabelas usadas' : 'The tables used'}</h3>
                <div className={SCORED_ONLY_TABLES.length > 0 ? 'mt-3 grid gap-6 md:grid-cols-2' : 'mt-3'}>
                  <div>
                    <p className="text-[12px] text-graphite">{pt ? 'Usadas no ajuste e avaliadas' : 'Fitted and scored'}</p>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink">
                      {FITTED_TABLES.map(item => <li key={item.en}>{item[locale]}</li>)}
                    </ul>
                  </div>
                  {SCORED_ONLY_TABLES.length > 0 && <div>
                    <p className="text-[12px] text-graphite">{pt ? 'Só avaliadas, fora do ajuste' : 'Scored only, not fitted'}</p>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink">
                      {SCORED_ONLY_TABLES.map(item => <li key={item.en}>{item[locale]}</li>)}
                    </ul>
                  </div>}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-graphite">
                  {pt
                    ? 'A ficha de avaliação só traz a mediana das 12 tabelas de pessoas; a das tabelas de trabalho e de atividade dos agregados está na ficha do modelo. A idade ano a ano é medida à parte e não conta para o erro típico. O erro de cada freguesia, e a tabela em que ficou pior, estão no ficheiro de qualidade.'
                    : 'The scorecard only gives the median of the 12 person tables; those of the work and household-activity tables are in the model card. Single-year age is measured apart and does not count towards the typical error. Each parish’s error, and its worst table, are in the quality file.'}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-graphite">
                  {pt
                    ? <>O modelo viu todas estas tabelas. O erro mede se conseguiu reproduzi-las; não mede se acerta no que o INE não publica (ver <a href="#retrodicao" className="font-semibold text-ink underline underline-offset-4">«A verificação fora do ajuste»</a>).</>
                    : <>The model saw all of these tables. The error measures whether it could reproduce them, not whether it is right about what INE does not publish (see <a href="#retrodicao" className="font-semibold text-ink underline underline-offset-4">“The out-of-fit check”</a>).</>}
                </p>
              </div>
            </Section>

            <Section
              id="dimensao"
              title={pt ? 'A dimensão e o erro de cada freguesia' : 'Each parish’s size and error'}
              lede={<p>{pt
                ? 'Quanto mais pequena a freguesia, mais longe o modelo fica das tabelas do INE. As notas vêm com os dados desta versão.'
                : 'The smaller the parish, the further the model is from INE’s tables. The notes come with this release’s data.'}</p>}
            >
              {/* The four cards hold the same four rows (band, count, the release's note, and
                  the band's measured error beside its run-to-run spread), on one subgrid from
                  md, so their hairlines line up and they end together. Smallest first: the
                  natural order of the bands, never an order by error. The two figures sit side
                  by side with no verdict on them: the reader compares (DECISIONS §28). */}
              <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-4">
                {SIZE_BAND_ORDER.map(band => {
                  const entry = meta.size_bands?.[band];
                  const measured = entry?.person_srmse_median;
                  const spread = entry?.run_to_run_spread;
                  return (
                    <div key={band} className="flex flex-col border-t border-ink pt-3 md:row-span-4 md:grid md:grid-rows-subgrid">
                      <QualityBadge kind={band} locale={locale} className="self-start justify-self-start text-[15px]" />
                      <div className="mt-3">
                        <p className="fig text-3xl text-ink">{formatCount(meta.counts.size_bands?.[band] ?? 0, locale)}</p>
                        <p className="text-sm text-graphite">{pt ? 'freguesias' : 'parishes'}</p>
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-ink">{bandNote(meta.size_bands, band, locale)}</p>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 border-t border-grid pt-3 text-sm leading-relaxed text-graphite">
                        <div>
                          <dt>{pt ? 'Erro típico (mediana)' : 'Typical error (median)'}</dt>
                          <dd className="fig mt-0.5 text-xl text-ink">{measured ? formatErrorPercent(measured.median, locale) : '—'}</dd>
                          <dd className="mt-0.5">
                            {measured
                              ? (pt
                                ? `de uma célula média; metade das freguesias entre ${formatErrorPercent(measured.q25, locale)} e ${formatErrorPercent(measured.q75, locale)}`
                                : `of an average cell; half the parishes between ${formatErrorPercent(measured.q25, locale)} and ${formatErrorPercent(measured.q75, locale)}`)
                              : (pt ? 'sem erro medido nesta versão' : 'no measured error in this release')}
                          </dd>
                        </div>
                        <div>
                          <dt>{pt ? 'Muda entre treinos' : 'Moves between trainings'}</dt>
                          <dd className="fig mt-0.5 text-xl text-ink">{spread ? errorPoints(spread.median, locale).digits : '—'}</dd>
                          <dd className="mt-0.5">
                            {spread
                              ? (pt
                                ? `${errorPoints(spread.median, locale).unit}, medido em ${formatCount(spread.parishes, locale)} freguesias de teste`
                                : `${errorPoints(spread.median, locale).unit}, measured on ${formatCount(spread.parishes, locale)} test parishes`)
                              : (pt ? 'não medido' : 'not measured')}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  );
                })}
              </div>
              <p className="mt-6 max-w-3xl text-sm leading-relaxed text-ink">{meta.one_run?.[locale]}</p>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-graphite">
                {pt
                  ? '«Muda entre treinos» vem de um teste com uma configuração anterior do modelo, treinada duas vezes em algumas freguesias de cada dimensão: é quanto o erro de uma freguesia mudou de um treino para o outro. Com o modelo desta versão não repetimos o treino, só a geração, em 24 freguesias com menos de 10 000 residentes. O erro mudou 1,7 pontos percentuais nas de menos de 500 residentes, 0,7 nas de 500 a 1 999 e 0,2 nas de 2 000 a 10 000 (medianas). Em algumas freguesias pequenas mudou tanto como o próprio erro. Um novo treino mudaria provavelmente mais, e não medimos as freguesias com mais de 10 000 residentes.'
                  : '“Moves between trainings” comes from a test with an earlier configuration of the model, trained twice on some parishes of each size: it is how much a parish’s error moved from one training to the other. With this release’s model we did not repeat the training, only the generation, on 24 parishes under 10,000 residents. The error moved by 1.7 percentage points under 500 residents, 0.7 at 500 to 1,999 and 0.2 at 2,000 to 10,000 (medians). In some small parishes it moved by as much as the error itself. Another training would probably move it more, and we did not measure parishes over 10,000 residents.'}
              </p>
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
                ? 'Os registos são gerados: não têm nomes, moradas nem ligação a quem respondeu aos Censos. O modelo aprendeu com o Ficheiro de Uso Público dos Censos 2021, uma amostra anónima do INE. A auditoria testa se os dados publicados revelam alguma coisa sobre quem está nessa amostra.'
                : 'The records are generated: they carry no names, no addresses and no link to anyone who answered the Census. The model learned from the Census 2021 Public Use File, an anonymous sample published by INE. The audit tests whether the published data reveal anything about the people in that sample.'}</p>}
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
                ? <>Isto é o que sabemos que está mal ou por confirmar nesta versão. A <a href={POPULATION_DOWNLOADS.modelCard} className="font-semibold text-ink underline underline-offset-4">ficha do modelo</a> traz a lista completa, e as correções ficam nas <a href={POPULATION_DOWNLOADS.errata} className="font-semibold text-ink underline underline-offset-4">erratas</a>.</>
                : <>This is what we know to be wrong or unconfirmed in this release. The <a href={POPULATION_DOWNLOADS.modelCard} className="font-semibold text-ink underline underline-offset-4">model card</a> gives the full list, and corrections go in the <a href={POPULATION_DOWNLOADS.errata} className="font-semibold text-ink underline underline-offset-4">errata</a>.</>}</p>}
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
                      ? 'Ainda não comparámos a população gerada com números do INE que o modelo não usou, porque isso pede um apuramento à parte. A ficha de avaliação marca esta verificação como «ainda não disponível». O resultado sairá com uma versão nova da população.'
                      : 'We have not yet compared the generated population with INE figures the model did not use, because that needs a separate tabulation. The scorecard marks this check “not yet available”. The result will come with a new release of the population.')
                    : (pt ? `Estado na ficha de avaliação: ${scorecard.retrodiction.status}.` : `Status in the scorecard: ${scorecard.retrodiction.status}.`)}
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
