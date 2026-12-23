import { setRequestLocale } from '@/i18n/request-locale';
import type { ReactNode } from 'react';
import { Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import { PageHero } from '@/components/PageHero';
import { Action } from '@/components/brand/Action';
import { QualityBadge } from '@/components/population/QualityBadge';
import { PopulationSectionNav } from '@/components/population/SectionNav';
import { PopulationUnavailable, Section } from '@/components/population/quality/parts';
import { CONSTRAINT_LABEL, GITHUB_PUBLISHED, INTENDED_USES, NON_USES, formatCount, superseded, formatDay, generatedGap } from '@/components/population/quality/copy';
import { ColumnDictionary, PROVENANCE_CODES } from '@/components/population/data/ColumnDictionary';
import { DESCRIPTION_OVERRIDES } from '@/components/population/data/dictionary';
import { CopyButton } from '@/components/population/data/CopyButton';
import { formatBytes } from '@/components/population/data/format';
import { LICENCE_URL, POPULATION_DOWNLOADS, POPULATION_RELEASE, POPULATION_ROUTES } from '@/lib/config/population';
import { HONESTY, SIZE_BAND_ORDER, type Locale } from '@/lib/population/labels';
import { SHORT_ATTRIBUTION } from '@/lib/population/cite';
import { Disclosure } from '@/components/viz/Disclosure';
import { loadPopulationMeta, loadPopulationPlaces, loadPopulationRelease } from '@/lib/utils/population-data-loader';
import { createPageMetadata } from '@/lib/metadata';
import { jsonLd, populationDatasetJsonLd } from '@/lib/structured-data';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: POPULATION_ROUTES.data,
    title: pt ? 'Dados abertos da população sintética' : 'Synthetic population open data',
    description: pt
      ? `Descarrega a População Sintética de Portugal v${POPULATION_RELEASE} sob licença CC BY-NC 4.0, com dicionário de colunas, ficheiro de qualidade e checksums.`
      : `Download the Synthetic Population of Portugal v${POPULATION_RELEASE} under CC BY-NC 4.0, with the column dictionary, quality file and checksums.`,
  });
}

const FILE_COPY: Record<string, { pt: string; en: string }> = {
  package: {
    pt: 'Pacote completo com microdados por distrito e nacionais, qualidade, metadados, documentação e checksums.',
    en: 'Full package with district and national microdata, quality, metadata, documentation and checksums.',
  },
  persons: { pt: 'Ficheiro nacional de pessoas (Parquet).', en: 'National persons file (Parquet).' },
  households: { pt: 'Ficheiro nacional de agregados (Parquet).', en: 'National households file (Parquet).' },
  quality: { pt: 'Qualidade por freguesia, uma linha por freguesia (CSV).', en: 'Quality by parish, one row per parish (CSV).' },
  metadata: {
    pt: 'Dicionário de colunas, mapas de códigos e proveniência (JSON).',
    en: 'Column dictionary, code label maps and provenance (JSON).',
  },
  checksums: { pt: 'Checksums SHA-256 de cada ficheiro dentro do pacote.', en: 'SHA-256 checksums for every file inside the package.' },
  sums: { pt: 'Checksums SHA-256 dos ficheiros publicados nesta versão.', en: 'SHA-256 checksums for the files published in this release.' },
  // From v1.2: the layer files beside the population, one row per person, joined on
  // (freguesia, synthetic_hh_id, person_row). Listed only once the release ships them.
  census_facts: {
    pt: 'Factos dos Censos (origem, migração e frequência escolar) com um valor por pessoa, correspondente ao primeiro de cinco sorteios (Parquet). As páginas de freguesia mostram a média dos cinco, disponível no ficheiro por freguesia. Contados neste ficheiro, os valores diferem em regra menos de meio ponto percentual, mas variam vários pontos em freguesias pequenas (até 12 pontos na residência em 2019).',
    en: 'Census facts (origin, migration and schooling) with one value per person, the first of five draws (Parquet). Parish pages show the mean of the five draws, held in the parish file. Counted from this file, figures usually differ by under half a percentage point, though by several points in small parishes (up to 12 points for residence in 2019).',
  },
  census_facts_parish: {
    pt: 'Factos dos Censos por freguesia, com a percentagem de cada categoria e o mínimo e o máximo dos cinco sorteios (Parquet).',
    en: 'Census facts by parish, giving each category’s share along with the lowest and highest of the five draws (Parquet).',
  },
  income: { pt: 'Rendimento bruto declarado em 2021 por pessoa (Parquet).', en: 'Gross declared income for 2021 per person (Parquet).' },
  vote: {
    pt: 'Voto por pessoa, incluindo casais, a partir do Estudo Eleitoral Português (Parquet).',
    en: 'Vote per person, including couples, from the Portuguese Election Study (Parquet).',
  },
  attitudes: {
    pt: 'Vinte atitudes a partir do European Social Survey, cada uma classificada pelo seu grau de informação (Parquet).',
    en: 'Twenty attitudes from the European Social Survey, each labelled by how informative it is (Parquet).',
  },
};

type QualitySource = 'ine' | 'generated' | 'evaluation' | 'geographic' | 'release';

const QUALITY_SOURCE: Record<QualitySource, { pt: string; en: string }> = {
  ine: { pt: 'INE', en: 'INE' },
  generated: { pt: 'Gerado', en: 'Generated' },
  evaluation: { pt: 'Avaliação', en: 'Evaluation' },
  geographic: { pt: 'Geográfico', en: 'Geographic' },
  release: { pt: 'Versão', en: 'Release' },
};

/** quality.csv, column by column (pt-synthpop package; the producer's packager writes it). */
const QUALITY_COLUMNS: Array<{ name: string; source: QualitySource; meaning: { pt: string; en: string } }> = [
  { name: 'freguesia', source: 'geographic', meaning: { pt: 'Código DICOFRE da freguesia (6 caracteres, CAOP 2021). Deve ser lido como texto.', en: 'Parish DICOFRE code (6 characters, CAOP 2021). Read it as text.' } },
  { name: 'freguesia_name', source: 'geographic', meaning: { pt: 'Nome da freguesia em maiúsculas.', en: 'Parish name in capitals.' } },
  { name: 'municipio, municipio_name', source: 'geographic', meaning: { pt: 'Código do concelho (DDCC00) e nome segundo o INE (2021).', en: 'Municipality code (DDCC00) and INE’s 2021 name.' } },
  { name: 'district, nuts2', source: 'geographic', meaning: { pt: 'Distrito (2 dígitos) e região NUTS II de 2013, corrigida na versão 1.0.3.', en: 'District (2 digits) and 2013 NUTS II region, corrected in 1.0.3.' } },
  { name: 'population', source: 'generated', meaning: { pt: 'Pessoas geradas na freguesia, incluindo quem vive em alojamentos coletivos. Somadas todas as freguesias, dão o total de pessoas da versão.', en: 'People generated in the parish, including residents of collective quarters. Summing all parishes gives the release total.' } },
  { name: 'census_population', source: 'ine', meaning: { pt: 'Habitantes segundo o INE (total da tabela por sexo e idade dos Censos 2021). É a contagem oficial usada no site.', en: 'Residents according to INE (total of the 2021 Census sex × age table). This is the official count used on the site.' } },
  { name: 'publication_population', source: 'evaluation', meaning: { pt: 'A menor das duas contagens anteriores. Desde a versão 1.2 não decide a dimensão, que passa a usar a contagem do INE. As colunas population e census_population não coincidem em todas as freguesias (ver números abaixo da tabela), e o pacote não regista o motivo freguesia a freguesia.', en: 'The smaller of the two counts above. From release 1.2 it no longer sets the size band, which uses INE’s count. population and census_population do not match in every parish (see the figures under the table), and the package does not record the reason parish by parish.' } },
  { name: 'n_households', source: 'generated', meaning: { pt: 'Agregados privados gerados mais uma unidade por cada pessoa em alojamento coletivo. Os agregados privados obtêm-se subtraindo n_institutional_persons a n_households.', en: 'Generated private households plus one unit per resident of collective living quarters. Private households equal n_households minus n_institutional_persons.' } },
  { name: 'n_institutional_persons', source: 'generated', meaning: { pt: 'Pessoas em alojamentos coletivos, geradas com o resto da população e iguais às contagens do INE.', en: 'People in collective living quarters, generated with the rest of the population and matching INE’s counts.' } },
  { name: 'pct_children_u15', source: 'generated', meaning: { pt: 'Proporção, de 0 a 1, de pessoas geradas com menos de 15 anos.', en: 'Share, from 0 to 1, of generated people aged under 15.' } },
  { name: 'size_band, size_band_label', source: 'ine', meaning: { pt: 'Dimensão da freguesia pelos habitantes segundo o INE, com os códigos lt_500 (menos de 500), 500_2k (500 a 1 999), 2k_10k (2 000 a 10 000) e gt_10k (mais de 10 000), mais a etiqueta curta («<500», «500–2k»…). Substitui as classes A, B e C das versões 1.0.', en: 'Parish size band by INE’s resident count, coded lt_500 (under 500), 500_2k (500 to 1,999), 2k_10k (2,000 to 10,000) or gt_10k (over 10,000), alongside its short label (“<500”, “500–2k”…). Replaces the A, B and C grades of the 1.0 releases.' } },
  { name: 'reliability_note_pt, reliability_note_en', source: 'evaluation', meaning: { pt: 'Nota de leitura da faixa de dimensão, em português e em inglês, igual para todas as freguesias da mesma faixa e com o erro típico medido nesta versão.', en: 'Reading note for the size band, in Portuguese and English, shared by every parish in the band and giving the typical error measured in this release.' } },
  { name: 'person_srmse_median', source: 'evaluation', meaning: { pt: 'Erro típico da freguesia, calculado como a mediana dos 12 erros (SRMSE) das tabelas de pessoas do ajuste (0 significa coincidência exata e o site escreve 0,017 como 1,7% de uma célula média). Fica vazio se a freguesia não foi avaliada. Como resulta de uma única execução, não serve para ordenar freguesias. O gráfico por dimensão na página de qualidade mostra a mediana desta coluna em cada faixa.', en: 'The parish’s typical error, calculated as the median of the 12 SRMSE values across the fitted person tables (0 is an exact match, and the site writes 0.017 as 1.7% of an average cell). Empty if the parish was not scored. Because it comes from a single run, it cannot be used to rank parishes. The size-band chart on the quality page plots its median in each band.' } },
  { name: 'worst_constraint, worst_constraint_srmse', source: 'evaluation', meaning: { pt: 'A tabela de pessoas com maior erro entre as mesmas 12 e o valor desse erro. A correspondência de cada código está listada abaixo da tabela.', en: 'The person table with the largest error among the same 12, and that error’s value. Each code is listed under the table.' } },
  { name: 'published, suppression_reason', source: 'release', meaning: { pt: 'Indica se a freguesia consta dos microdados (true em todas, pois nenhuma é suprimida) e o motivo caso não conste (vazio em todas).', en: 'Whether the parish is included in the microdata (true for all, as none is suppressed) and the reason when it is not (empty for all).' } },
  { name: 'engine, model_version, run_date', source: 'release', meaning: { pt: 'Gerador usado (engine), versão do modelo e data de início da execução nacional, que terminou no dia da versão.', en: 'Generator used (engine), model version and the date the national run started (it finished on the release date).' } },
];

function Code({ children, label }: { children: string; label: string }) {
  return (
    // A scrollable region: focusable so a keyboard can scroll it, and named so a screen reader says what it holds.
    <pre role="region" aria-label={label} tabIndex={0} className="scroll-cue overflow-x-auto border-l-2 border-ink bg-field p-4 font-mono text-[13px] leading-relaxed text-ink [--scroll-cue-ground:var(--color-field)]">
      <code>{children}</code>
    </pre>
  );
}

/**
 * Rows divided by hairlines, with no rule above or below: the section's own
 * top rule is the divider, so a rule closing the list here drew a second one
 * with an empty band between them (UXD2-13, UXM2-22).
 */
function Facts({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="divide-y divide-grid">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 py-4 md:grid-cols-[220px_1fr] md:gap-4">
          <dt className="font-semibold text-ink">{label}</dt>
          <dd className="leading-relaxed text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const link = 'font-semibold text-ink underline underline-offset-4';

export default async function PopulationData({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = raw === 'en' ? 'en' : 'pt';
  setRequestLocale(locale);
  const pt = locale === 'pt';
  const [release, meta, places] = await Promise.all([loadPopulationRelease(), loadPopulationMeta(), loadPopulationPlaces()]);
  // INE's residents, summed from places.json (census_population): the national side of the generated-vs-INE gap.
  const ineResidents = places?.parishes.reduce((sum, row) => sum + row[5], 0) ?? null;
  const pkg = POPULATION_DOWNLOADS.files.find(file => file.key === 'package');
  const personsFile = `pt-synthpop-v${POPULATION_RELEASE}-persons.parquet`;
  const householdsFile = `pt-synthpop-v${POPULATION_RELEASE}-households.parquet`;
  // Pinned to the release's tag, like the model card and the errata.
  const citationUrl = `${POPULATION_DOWNLOADS.repository}/blob/v${POPULATION_RELEASE}/CITATION.cff`;
  // The release's cite line with a versioned locator (the release tag page).
  const citeWithLocator = release ? `${release.attribution.cite_as} ${POPULATION_DOWNLOADS.release}` : '';
  // How many dictionary rows carry the site's wording (both tables).
  const revisedColumns = release
    ? (['persons', 'households'] as const).reduce((sum, table) => sum + Object.keys(release.column_dictionary[table]).filter(name => DESCRIPTION_OVERRIDES[`${table}.${name}`]).length, 0)
    : 0;

  // Private households only, like the site's household questions: a collective
  // living quarter (is_institutional = 1) is one "household" of up to hundreds
  // of residents, and hh_size_bin files it under "5" (PRO2-02).
  const duckdb = `-- DuckDB: ${pt ? 'pessoas por tamanho do agregado numa freguesia' : 'persons by household size in one parish'}
SELECT h.hh_size_bin, count(*) AS ${pt ? 'pessoas' : 'persons'}
FROM '${personsFile}' AS p
JOIN '${householdsFile}' AS h
  USING (freguesia, synthetic_hh_id)
WHERE p.freguesia = '060318'
  -- ${pt ? 'só agregados privados, como no site: os alojamentos coletivos' : 'private households only, as on the site: collective quarters'}
  -- ${pt ? '(is_institutional = 1) têm uma linha por pessoa e cairiam todos em «1»' : '(is_institutional = 1) have one row per resident and would all fall under "1"'}
  AND h.is_institutional = 0
GROUP BY h.hh_size_bin
ORDER BY h.hh_size_bin;`;

  const card = `-- DuckDB: ${pt ? 'reproduz um cartão do site, «Pessoas com 65+ que vivem sozinhas»' : 'reproduces a card on the site, “People aged 65+ living alone”'}
-- ${pt ? 'em Moreira de Cónegos (030831); deve dar 0,149, o 14,9% da página' : 'in Moreira de Cónegos (030831); it should return 0.149, the page’s 14.9%'}
SELECT avg(CASE WHEN h.hh_size = 1 THEN 1 ELSE 0 END) AS ${pt ? 'vivem_sozinhas' : 'living_alone'}
FROM '${personsFile}' AS p
JOIN '${householdsFile}' AS h
  USING (freguesia, synthetic_hh_id)
WHERE p.freguesia = '030831'
  AND p.age >= 65
  AND h.is_institutional = 0;`;

  const python = `# Python (pandas + pyarrow)
import pandas as pd

persons = pd.read_parquet("${personsFile}")
households = pd.read_parquet("${householdsFile}")

# ${pt ? 'synthetic_hh_id só é único dentro de cada freguesia' : 'synthetic_hh_id is unique only within a parish'}
merged = persons.merge(
    households, on=["freguesia", "synthetic_hh_id"], suffixes=("", "_hh")
)

# ${pt ? 'só agregados privados, como no site (os alojamentos coletivos têm is_institutional = 1)' : 'private households only, as on the site (collective quarters have is_institutional = 1)'}
private = merged[merged["is_institutional_hh"] == 0]`;

  const verify = `# ${pt ? '1. Verifica os ficheiros descarregados contra SHA256SUMS' : '1. Check the downloaded files against SHA256SUMS'}
sha256sum -c SHA256SUMS --ignore-missing

# ${pt ? '2. Verifica o conteúdo do pacote na pasta com checksums.sha256' : '2. Check the package contents in the folder holding checksums.sha256'}
sha256sum -c checksums.sha256

# ${pt ? '3. Confirma que a lista de checksums é a publicada. Deve imprimir' : '3. Check that the checksums list is the published one. It should print'}
# ${release?.checksums_sha256 ?? ''}
sha256sum checksums.sha256`;

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <PopulationSectionNav current="data" locale={locale} />
      <PageHero
        measure="wide"
        compact
        back={{ href: POPULATION_ROUTES.hub, label: pt ? 'População sintética' : 'Synthetic population', locale }}
        eyebrow={pt ? `População sintética, dados da versão ${POPULATION_RELEASE}` : `Synthetic population, data for release ${POPULATION_RELEASE}`}
        title={pt ? 'Microdados abertos para uso não comercial' : 'Open microdata for non-commercial use'}
        lede={pt
          ? 'O pacote completo sai sob licença CC BY-NC 4.0, com pessoas e agregados gerados por um modelo a partir dos Censos 2021 do INE.'
          : 'The full package is published under CC BY-NC 4.0, with people and households generated by a model from INE’s 2021 Census.'}
        actions={pkg && <Action external href={pkg.url} arrow>{pt ? 'Descarregar pacote completo' : 'Download full package'}</Action>}
        meta={pkg && <span>{pkg.name}, {formatBytes(pkg.bytes, locale)}, GitHub</span>}
      />
      {release && (
        // schema.org Dataset, so dataset search can list the release.
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(populationDatasetJsonLd(locale, release)) }} />
      )}

      <div className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12"><div className="max-w-5xl space-y-12">
        {!release || !meta ? (
          <PopulationUnavailable locale={locale} />
        ) : (
          <>
            <Section id="versao" title={pt ? 'Versão publicada' : 'Published release'}>
              <Facts rows={[
                [pt ? 'Versão' : 'Release', <>
                  {release.name} {release.version}, {pt ? 'de' : 'dated'} {formatDay(release.published, locale)}
                  {GITHUB_PUBLISHED[release.version] && GITHUB_PUBLISHED[release.version] !== release.published && (
                    pt ? ` (publicada no GitHub a ${formatDay(GITHUB_PUBLISHED[release.version], locale)})` : ` (published on GitHub on ${formatDay(GITHUB_PUBLISHED[release.version], locale)})`
                  )}
                </>],
                [pt ? 'Ano de referência' : 'Reference year', pt ? '2021, a partir dos Censos 2021 do INE.' : '2021, based on INE’s 2021 Census.'],
                [pt ? 'Modelo' : 'Model', <><span>{pt ? 'Versão' : 'Version'} {release.engine} ({pt ? 'uma única execução' : 'single run'}). </span>{/* The 64-digit hash on its own lines, two rows of 32, never one orphan digit (VUXD-08). */}<span className="mt-1 block font-mono text-[13px]">sha256 <span className="block max-w-[32ch] break-all">{release.model_sha256}</span></span></>],
                // What the hash identifies, and that it cannot be looked up yet (PRO3-11).
                [pt ? 'Código' : 'Code', <span key="c">{pt ? 'Revisão ' : 'Revision '}<span className="font-mono text-[13px]">{release.code_commit.slice(0, 7)}</span>{pt ? ' (repositório ainda privado).' : ' (repository not yet public).'}</span>],
                [pt ? 'Versões anteriores' : 'Previous releases', <>
                  {pt ? 'A versão 1.2.0 substituiu a 1.0.3, de 5 de outubro de 2026, com uma população gerada de raiz. ' : 'Release 1.2.0 replaced 1.0.3, dated 5 October 2026, with a population generated from scratch. '}
                  {/* The history, said once on the site (UXD-24): the other trust pages link here. */}
                  <Disclosure className="mt-2" summary={pt ? 'O que mudou entre versões' : 'What changed between releases'}>
                    <p className="mt-1">
                      {superseded(meta.recipe_order)[locale]}{' '}
                      {pt
                        ? <>Os ficheiros das versões 1.0.0, 1.0.1 e 1.0.3 continuam arquivados no GitHub, na <a className={link} href={POPULATION_DOWNLOADS.releases}>lista de versões</a>; a 1.0.2 e a 1.1 não chegaram a ser publicadas lá.</>
                        : <>The files for releases 1.0.0, 1.0.1 and 1.0.3 remain on GitHub in the <a className={link} href={POPULATION_DOWNLOADS.releases}>list of releases</a>; 1.0.2 and 1.1 were never published there.</>}
                    </p>
                  </Disclosure>
                </>],
              ]} />
            </Section>

            <Section
              id="licenca"
              title={pt ? 'Licença e condições de uso' : 'Licence and conditions of use'}
              lede={<p>{pt
                ? <>A população sintética sai sob licença <a className={link} href="https://creativecommons.org/licenses/by-nc/4.0/deed.pt">CC BY-NC 4.0</a>. Podes usá-la, adaptá-la e redistribuí-la para fins não comerciais se incluíres a atribuição abaixo. Os dados do INE (quadros publicados e Ficheiro de Uso Público dos Censos 2021) estão sob <a className={link} href="https://creativecommons.org/licenses/by/4.0/deed.pt">CC BY 4.0</a>. Estes ficheiros não são microdados oficiais do INE.</>
                : <>The synthetic population is published under <a className={link} href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>. You may use, adapt and redistribute it for non-commercial purposes if you include the attribution below. The underlying INE data (2021 Census tables and Public Use File) are under <a className={link} href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. These files are not official INE microdata.</>}</p>}
            >
              {/* Two ruled columns (stacked below md), as on the methodology page: no card. */}
              <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
                {[
                  { title: pt ? 'Serve para' : 'Suitable for', items: INTENDED_USES },
                  { title: pt ? 'Não serve para' : 'Not suitable for', items: NON_USES },
                ].map(group => (
                  <div key={group.title} className="border-t border-ink pt-2">
                    <h3 className="text-base font-semibold text-ink">{group.title}</h3>
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink">
                      {group.items.map(item => <li key={item.en}>{item[locale]}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </Section>

            <Section id="unidades" title={pt ? 'O que representa cada linha' : 'What each row represents'} lede={<p>{HONESTY.synthetic[locale]}</p>}>
              <Facts rows={[
                [pt ? 'Pessoas' : 'Persons', pt
                  ? `${formatCount(release.counts.persons, locale)} linhas, uma por pessoa gerada, incluindo quem vive em alojamentos coletivos (is_institutional = 1).`
                  : `${formatCount(release.counts.persons, locale)} rows, one per generated person, including residents of collective quarters (is_institutional = 1).`],
                [pt ? 'Agregados' : 'Households', pt
                  ? (release.counts.collective_residents != null && release.counts.private_households != null
                    ? `${formatCount(release.counts.households, locale)} linhas, repartidas por ${formatCount(release.counts.private_households, locale)} agregados privados gerados (is_institutional = 0) e uma linha por cada uma das ${formatCount(release.counts.collective_residents, locale)} pessoas geradas em alojamentos coletivos (is_institutional = 1). As perguntas do site sobre agregados contam apenas os agregados privados.`
                    : `${formatCount(release.counts.households, locale)} linhas, uma por agregado gerado. Cada alojamento coletivo conta como um agregado (is_institutional = 1). As perguntas do site sobre agregados contam apenas os agregados privados (is_institutional = 0).`)
                  : (release.counts.collective_residents != null && release.counts.private_households != null
                    ? `${formatCount(release.counts.households, locale)} rows, split between ${formatCount(release.counts.private_households, locale)} generated private households (is_institutional = 0) and one row for each of the ${formatCount(release.counts.collective_residents, locale)} generated residents of collective quarters (is_institutional = 1). The site’s household questions count private households only.`
                    : `${formatCount(release.counts.households, locale)} rows, one per generated household. Each collective living quarter counts as one household (is_institutional = 1). The site’s household questions count private households only (is_institutional = 0).`)],
                [pt ? 'Ligação' : 'Join', pt
                  ? 'Pessoas e agregados ligam-se por (freguesia, synthetic_hh_id), porque o identificador do agregado só é único dentro de cada freguesia.'
                  : 'Persons and households join on (freguesia, synthetic_hh_id), because the household id is unique only within a parish.'],
              ]} />
            </Section>

            <Section id="geografia" title={pt ? 'Geografia' : 'Geography'}>
              <Facts rows={[
                [pt ? 'Freguesias' : 'Parishes', pt
                  ? `${formatCount(release.counts.parishes_published, locale)} freguesias publicadas, incluindo as mais pequenas. O ficheiro de qualidade indica a dimensão e o erro de cada uma.`
                  : `${formatCount(release.counts.parishes_published, locale)} published parishes, including the smallest. The quality file gives each parish’s size band and error.`],
                [pt ? 'Códigos' : 'Codes', pt
                  ? 'Códigos DICOFRE de 6 caracteres (CAOP 2021, Censos 2021). Oito códigos de Barcelos têm letras (0302FA a 0302FH). Lê a coluna como texto. Junta tabelas pelo código municipio e nunca pelo nome, pois os nomes do pacote seguem o INE (como «Calheta (R.A.M.)» e «Lagoa (R.A.A.)») e diferem dos do site (CAOP 2021), onde há dois concelhos chamados Lagoa.'
                  : '6-character DICOFRE codes (CAOP 2021, 2021 Census). Eight Barcelos codes contain letters (0302FA to 0302FH). Read the column as text. Join tables on municipio, never on the name, because the package names follow INE’s 2021 Census geography (such as “Calheta (R.A.M.)” and “Lagoa (R.A.A.)”) and differ from the site’s CAOP 2021 names, where two municipalities are called Lagoa.'],
                [pt ? 'Depois de 2025' : 'After 2025', pt
                  ? 'Com as autárquicas de outubro de 2025 (Lei n.º 25-A/2025), 135 uniões de freguesias foram desagregadas em 302 freguesias. Esta versão usa as freguesias de 2021. Precisas de uma tabela de correspondência para cruzar dados posteriores (autárquicas de 2025, CAOP 2024 ou 2025).'
                  : 'At the October 2025 local elections (Law 25-A/2025), 135 parish unions were split into 302 parishes. This release uses the 2021 parishes. You need a correspondence table to join later data (2025 local election results, CAOP 2024 or 2025).'],
                [pt ? 'Regiões' : 'Regions', pt
                  ? 'A coluna nuts2 indica a região NUTS II (2013) da freguesia. Até à versão 1.0.2 era um agrupamento por distrito, corrigido na 1.0.3 (ver erratas).'
                  : 'The nuts2 column holds the parish’s NUTS II (2013) region. Up to release 1.0.2 it was a district grouping, fixed in 1.0.3 (see the errata).'],
                [pt ? 'Concelhos' : 'Municipalities', pt
                  ? `${formatCount(meta.counts.municipalities, locale)} concelhos, com código no formato DDCC00.`
                  : `${formatCount(meta.counts.municipalities, locale)} municipalities, coded as DDCC00.`],
                [pt ? 'Partição' : 'Partitioning', pt
                  ? 'No pacote, os microdados estão divididos por distrito (os dois primeiros dígitos do código da freguesia), além de uma cópia nacional consolidada.'
                  : 'Inside the package, microdata are partitioned by district (the first two digits of the parish code), alongside a consolidated national copy.'],
              ]} />
            </Section>

            <Section id="descarregar" title={pt ? 'Ficheiros para descarregar' : 'Download'} lede={<p>{pt
              ? <>Os ficheiros estão numa <a className={link} href={POPULATION_DOWNLOADS.release}>versão pública no GitHub</a>.</>
              : <>All files are hosted in a <a className={link} href={POPULATION_DOWNLOADS.release}>public GitHub release</a>.</>}</p>}>
              <div tabIndex={0} role="region" aria-label={pt ? 'Ficheiros da versão' : 'Release files'} className="scroll-cue overflow-x-auto">
                <table className="min-w-full border-collapse text-sm">
                  <caption className="sr-only">{pt ? 'Ficheiros da versão' : 'Release files'}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="border-b border-ink py-2 pr-4 text-left text-[12px] font-normal text-graphite">{pt ? 'Ficheiro e conteúdo' : 'File and contents'}</th>
                      <th scope="col" className="hidden border-b border-ink py-2 px-4 text-left text-[12px] font-normal text-graphite sm:table-cell">{pt ? 'Licença' : 'Licence'}</th>
                      <th scope="col" className="border-b border-ink py-2 pl-4 text-right text-[12px] font-normal text-graphite">{pt ? 'Tamanho' : 'Size'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {POPULATION_DOWNLOADS.files.map(file => (
                      <tr key={file.key} className="align-top">
                        <th scope="row" className="border-b border-grid py-3 pr-4 text-left font-normal">
                          <a href={file.url} className="tap-target font-mono text-[13px] font-semibold text-ink underline underline-offset-4 [overflow-wrap:anywhere]">{file.name}</a>
                          <span className="mt-1 block leading-relaxed text-graphite">{FILE_COPY[file.key]?.[locale]}</span>
                          {/* On a phone the licence goes under the description, so the names keep their width. */}
                          <span className="mt-1 block text-graphite sm:hidden">{pt ? 'Licença' : 'Licence'}: <a className={link} href={LICENCE_URL[file.licence][locale]}>{file.licence}</a></span>
                        </th>
                        <td className="hidden whitespace-nowrap border-b border-grid py-3 px-4 text-ink sm:table-cell"><a className={link} href={LICENCE_URL[file.licence][locale]}>{file.licence}</a></td>
                        <td className="whitespace-nowrap border-b border-grid py-3 pl-4 text-right tabular-nums text-ink">{formatBytes(file.bytes, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="mt-8 text-[19px] leading-6 text-ink">{pt ? 'Exemplos de consulta' : 'Example queries'}</h3>
              <p className="mt-2 max-w-3xl leading-relaxed text-graphite">
                {pt
                  ? 'Estes três exemplos ligam pessoas a agregados e usam só agregados privados (is_institutional = 0); o último reproduz um cartão do site. Se publicares tabelas a partir destes dados, indica a dimensão de cada freguesia e não as ordenes, pois vêm de uma única execução do modelo.'
                  : 'These three examples join persons to households using private households only (is_institutional = 0); the last reproduces a card on the site. If you publish tables from these data, state each parish’s size band and do not rank parishes, as they come from a single model run.'}
              </p>
              {/* Stacked, full width: side by side the longer lines were clipped with no cue that they scroll. */}
              <div className="mt-4 grid gap-4">
                <Code label="DuckDB">{duckdb}</Code>
                <Code label="Python">{python}</Code>
                <Code label={pt ? 'DuckDB para reproduzir um cartão' : 'DuckDB example reproducing a card'}>{card}</Code>
              </div>
            </Section>

            <Section
              id="dicionario"
              title={pt ? 'Dicionário de colunas' : 'Column dictionary'}
              lede={<p>{pt
                ? <>Este dicionário vem do ficheiro de metadados, em inglês. Corrigimos a descrição de {formatCount(revisedColumns, locale)} colunas, marcadas «texto revisto pelo site»; onde diferem, prevalece esta página. As etiquetas dos códigos estão em <code className="font-mono text-[13px]">label_maps</code> no mesmo ficheiro, exceto o grande grupo de profissões, que só consta aqui.</>
                : <>This dictionary comes from the metadata file. We corrected the description of {formatCount(revisedColumns, locale)} columns, marked “wording revised by the site”; where the two differ, this page holds. Code labels live under <code className="font-mono text-[13px]">label_maps</code> in the same file, except for major occupation groups, which appear only here.</>}</p>}
            >
              <h3 className="text-base font-semibold text-ink">{pt ? 'Origem das colunas' : 'Column provenance'}</h3>
              <dl className="mt-3 grid gap-x-6 gap-y-3 md:grid-cols-2">
                {PROVENANCE_CODES.map(entry => (
                  <div key={entry.code} className="flex gap-3">
                    <dt className="w-12 shrink-0 font-mono text-sm font-bold text-ink">{entry.code}</dt>
                    <dd className="text-sm leading-relaxed text-ink"><span className="font-semibold">{entry.name[locale]}.</span> {entry.meaning[locale]}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6">
                <ColumnDictionary dictionary={release.column_dictionary} locale={locale} />
              </div>
            </Section>

            <Section
              id="qualidade"
              title={pt ? 'Qualidade por freguesia' : 'Quality by parish'}
              lede={<p>{pt
                ? 'O ficheiro de qualidade traz uma linha por freguesia, com dimensão, nota de leitura e erro típico. Consulta-o antes de usar uma freguesia isolada, sobretudo abaixo dos 500 habitantes.'
                : 'The quality file holds one row per parish, with size band, reading note and typical error. Check it before using a single parish on its own, especially under 500 residents.'}</p>}
            >
              <ul className="flex flex-wrap gap-x-8 gap-y-3">
                {SIZE_BAND_ORDER.map(band => (
                  <li key={band} className="flex items-baseline gap-2 border-t border-ink pt-2 pr-4">
                    <QualityBadge kind={band} locale={locale} />
                    <span className="text-sm tabular-nums text-graphite"><span className="fig text-ink">{formatCount(meta.counts.size_bands?.[band] ?? 0, locale)}</span> {pt ? 'freguesias' : 'parishes'}</span>
                  </li>
                ))}
              </ul>
              <h3 className="mt-8 text-[19px] leading-6 text-ink">{pt ? 'Colunas do ficheiro de qualidade' : 'Columns of the quality file'}</h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-graphite">
                {pt
                  ? <>A coluna «Origem» de <code className="font-mono text-[13px]">quality.csv</code> indica de onde vem cada campo. «INE» marca contagens oficiais e «Gerado» marca valores da população sintética. «Avaliação» compara os dois. «Geográfico» identifica códigos e nomes de lugares e «Versão» reúne metadados da execução.</>
                  : <>The “Source” column of <code className="font-mono text-[13px]">quality.csv</code> shows where each field comes from. “INE” marks official counts and “Generated” marks values from the synthetic population. “Evaluation” compares the two. “Geographic” covers place codes and names, and “Release” holds run metadata.</>}
              </p>
              {/* Phones: one stacked entry per column, so the meaning is not clipped behind a sideways scroll. */}
              <dl className="mt-4 divide-y divide-grid border-y border-ink sm:hidden">
                {QUALITY_COLUMNS.map(column => (
                  <div key={column.name} className="py-3">
                    <dt className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-[13px] font-semibold text-ink [overflow-wrap:anywhere]">{column.name}</span>
                      <span className="text-[12px] text-graphite">{QUALITY_SOURCE[column.source][locale]}</span>
                    </dt>
                    <dd className="mt-1 text-sm leading-relaxed text-ink">{column.meaning[locale]}</dd>
                  </div>
                ))}
              </dl>
              {/* A scroll area: focusable and named, with the edge shadow while there is more (A11Y2-06). */}
              <div tabIndex={0} role="region" aria-label={pt ? 'Colunas do ficheiro de qualidade' : 'Columns of the quality file'} className="scroll-cue mt-4 hidden overflow-x-auto sm:block">
                <table className="min-w-full border-collapse text-sm">
                  <caption className="sr-only">{pt ? 'Colunas do ficheiro de qualidade' : 'Columns of the quality file'}</caption>
                  <thead>
                    <tr>
                      {[pt ? 'Coluna' : 'Column', pt ? 'Origem' : 'Source', pt ? 'O que é' : 'What it is'].map(header => (
                        <th key={header} scope="col" className="border-b border-ink px-3 py-2 text-left text-[12px] font-normal text-graphite first:pl-0">{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {QUALITY_COLUMNS.map(column => (
                      <tr key={column.name} className="align-top">
                        <th scope="row" className="whitespace-nowrap border-b border-grid py-2 pl-0 pr-3 text-left font-mono text-[13px] font-normal text-ink">{column.name}</th>
                        <td className="whitespace-nowrap border-b border-grid px-3 py-2 text-ink">{QUALITY_SOURCE[column.source][locale]}</td>
                        <td className="min-w-[18rem] border-b border-grid px-3 py-2 leading-relaxed text-ink">{column.meaning[locale]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {ineResidents !== null && (
                <p id="total-gerado" className="mt-4 max-w-3xl text-sm leading-relaxed text-ink">{generatedGap(release.counts.persons, ineResidents, locale)}</p>
              )}
              <Disclosure className="mt-3" summary={pt ? 'Correspondência dos códigos de worst_constraint' : 'Table names for worst_constraint codes'}>
                <dl className="mt-2 grid max-w-3xl gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[auto_1fr]">
                  {Object.entries(CONSTRAINT_LABEL).map(([key, label]) => (
                    <div key={key} className="contents">
                      <dt className="font-mono text-[13px] text-ink [overflow-wrap:anywhere]">srmse_{key}</dt>
                      <dd className="mb-1.5 text-ink sm:mb-0">{label[locale]}</dd>
                    </div>
                  ))}
                </dl>
              </Disclosure>
              <p className="mt-4">
                <Action href={POPULATION_ROUTES.quality} locale={locale} variant="text" arrow>{pt ? 'Ver a página de qualidade' : 'See the quality page'}</Action>
              </p>
            </Section>

            <Section
              id="verificar"
              title={pt ? 'Verificar os ficheiros' : 'Verify the files'}
              lede={<p>{pt
                ? <>O checksum SHA-256 de <code className="font-mono text-[13px]">checksums.sha256</code> é <code className="break-all font-mono text-[13px] text-ink">{release.checksums_sha256}</code>. Se o teu ficheiro der o mesmo valor, usa essa lista para verificar todo o pacote.</>
                : <>The SHA-256 checksum of <code className="font-mono text-[13px]">checksums.sha256</code> is <code className="break-all font-mono text-[13px] text-ink">{release.checksums_sha256}</code>. Once yours matches, use that file to check the whole package.</>}</p>}
            >
              <Code label={pt ? 'Comandos de verificação' : 'Verification commands'}>{verify}</Code>
              <p className="mt-3 text-sm text-graphite">
                {pt ? 'No macOS, usa ' : 'On macOS, use '}<code className="font-mono text-[13px]">shasum -a 256</code>{pt ? ' em vez de ' : ' instead of '}<code className="font-mono text-[13px]">sha256sum</code>.
              </p>
            </Section>

            <Section id="citar" title={pt ? 'Como citar' : 'How to cite'} lede={<>
              <p>{pt
                ? 'Numa notícia, num gráfico ou num cartão, usa a forma curta com um link para esta página. Se redistribuíres os ficheiros ou tabelas tiradas deles, inclui a atribuição completa.'
                : 'In a news story, chart or card, use the short form with a link to this page. If you redistribute the files or tables taken from them, include the full attribution.'}</p>
              <p className="mt-2 font-semibold text-ink">{SHORT_ATTRIBUTION[locale]}</p>
            </>}>
              <div className="space-y-5">
                {(locale === 'pt' ? (['pt', 'en'] as const) : (['en', 'pt'] as const)).map(language => (
                  <div key={language} className="border-t border-rule pt-3">
                    <p className="text-[12px] text-graphite">
                      {language === 'pt' ? (pt ? 'Atribuição em português' : 'Attribution in Portuguese') : (pt ? 'Atribuição em inglês' : 'Attribution in English')}
                    </p>
                    <p lang={language} className="mt-2 leading-relaxed text-ink">{release.attribution[language]}</p>
                    <div className="mt-4">
                      <CopyButton text={release.attribution[language]} label={pt ? 'Copiar atribuição' : 'Copy attribution'} locale={locale} />
                    </div>
                  </div>
                ))}
                <div className="border-t border-rule pt-3">
                  <p className="text-[12px] text-graphite">{pt ? 'Citar como' : 'Cite as'}</p>
                  <p className="mt-2 leading-relaxed text-ink">{citeWithLocator}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                    <CopyButton text={citeWithLocator} label={pt ? 'Copiar citação' : 'Copy citation'} locale={locale} />
                    <a href={citationUrl} className={`${link} inline-flex min-h-11 items-center text-sm`}>{`CITATION.cff (v${POPULATION_RELEASE})`}</a>
                  </div>
                  <p className="mt-3 text-[12.5px] text-graphite">
                    {pt
                      ? 'O endereço da citação aponta para a página da versão no GitHub, que é permanente. Ainda não existe DOI.'
                      : 'The citation link points to the permanent GitHub release page. There is no DOI yet.'}
                  </p>
                </div>
              </div>
            </Section>

            <Section id="erratas" title={pt ? 'Erros e correções' : 'Errors and corrections'}>
              <p className="max-w-3xl leading-relaxed text-ink">
                {pt
                  ? <>As correções a esta versão ficam registadas nas <a className={link} href={POPULATION_DOWNLOADS.errata}>erratas</a>. Para assinalar um problema, abre uma <a className={link} href={POPULATION_DOWNLOADS.issues}>questão no GitHub</a> ou escreve para <a className={link} href="mailto:info@estimador.pt">info@estimador.pt</a>. A descrição técnica completa está na <a className={link} href={POPULATION_DOWNLOADS.modelCard}>ficha do modelo</a>.</>
                  : <>Corrections to this release are logged in the <a className={link} href={POPULATION_DOWNLOADS.errata}>errata</a>. To report a problem, open a <a className={link} href={POPULATION_DOWNLOADS.issues}>GitHub issue</a> or write to <a className={link} href="mailto:info@estimador.pt">info@estimador.pt</a>. The full technical account is in the <a className={link} href={POPULATION_DOWNLOADS.modelCard}>model card</a>.</>}
              </p>
              <p className="mt-4">
                <Action href={POPULATION_ROUTES.methodology} locale={locale} variant="text" arrow>{pt ? 'Ler a metodologia' : 'Read the methodology'}</Action>
              </p>
            </Section>
          </>
        )}
      </div></div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
