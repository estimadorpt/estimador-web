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
      ? `Faz download da População Sintética de Portugal v${POPULATION_RELEASE}: licença CC BY-NC 4.0, unidades, geografia, dicionário de colunas, qualidade, verificação e citação.`
      : `Download the Synthetic Population of Portugal v${POPULATION_RELEASE}: CC BY-NC 4.0 licence, units, geography, column dictionary, quality, verification and citation.`,
  });
}

const FILE_COPY: Record<string, { pt: string; en: string }> = {
  package: {
    pt: 'Pacote completo: microdados por distrito e nacionais, qualidade, metadados, documentação e checksums.',
    en: 'Full package: district and national microdata, quality, metadata, documentation and checksums.',
  },
  persons: { pt: 'Pessoas, ficheiro nacional (Parquet).', en: 'Persons, national file (Parquet).' },
  households: { pt: 'Agregados, ficheiro nacional (Parquet).', en: 'Households, national file (Parquet).' },
  quality: { pt: 'Qualidade: uma linha por freguesia (CSV).', en: 'Quality: one row per parish (CSV).' },
  metadata: {
    pt: 'Metadados: dicionário de colunas, mapas de códigos e proveniência (JSON).',
    en: 'Metadata: column dictionary, code label maps and provenance (JSON).',
  },
  checksums: { pt: 'Checksums SHA-256 de cada ficheiro do pacote.', en: 'SHA-256 sums of every file in the package.' },
  sums: { pt: 'Checksums SHA-256 dos ficheiros publicados na versão.', en: 'SHA-256 sums of the files published with the release.' },
  // From v1.2: the layer files beside the population, one row per person, joined on
  // (freguesia, synthetic_hh_id, person_row). Listed only once the release ships them.
  census_facts: {
    pt: 'Factos dos Censos: origem, migração e escola, um valor por pessoa, o primeiro de cinco sorteios (Parquet). Os números das páginas de freguesia são a média dos cinco e estão no ficheiro por freguesia. Contados neste ficheiro, diferem deles, em regra, menos de meio ponto percentual, mas vários pontos em freguesias pequenas (até 12 na residência em 2019).',
    en: 'Census facts: origin, migration and schooling, one value per person, the first of five draws (Parquet). The parish pages show the mean of the five, which is in the parish file. Counted in this file, they usually differ from it by under half a percentage point, but by several points in small parishes (up to 12 for residence in 2019).',
  },
  census_facts_parish: {
    pt: 'Factos dos Censos por freguesia: a percentagem de cada categoria em cada freguesia, com o mínimo e o máximo dos cinco sorteios (Parquet).',
    en: 'Census facts by parish: each category’s share in each parish, with the lowest and highest of the five draws (Parquet).',
  },
  income: { pt: 'Rendimento bruto declarado em 2021, por pessoa (Parquet).', en: 'Gross income declared for 2021, per person (Parquet).' },
  vote: {
    pt: 'Voto, com os casais, a partir do Estudo Eleitoral Português (Parquet).',
    en: 'Vote, with couples, from the Portuguese Election Study (Parquet).',
  },
  attitudes: {
    pt: 'Vinte atitudes, a partir do European Social Survey, com o grau de informação de cada uma (Parquet).',
    en: 'Twenty attitudes, from the European Social Survey, each labelled by how informative it is (Parquet).',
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
  { name: 'freguesia', source: 'geographic', meaning: { pt: 'Código DICOFRE da freguesia (6 caracteres, CAOP 2021). Lê-o como texto.', en: 'Parish DICOFRE code (6 characters, CAOP 2021). Read it as text.' } },
  { name: 'freguesia_name', source: 'geographic', meaning: { pt: 'Nome da freguesia, em maiúsculas.', en: 'Parish name, in capitals.' } },
  { name: 'municipio, municipio_name', source: 'geographic', meaning: { pt: 'Código do concelho (DDCC00) e nome segundo o INE (2021).', en: 'Municipality code (DDCC00) and INE’s (2021) name.' } },
  { name: 'district, nuts2', source: 'geographic', meaning: { pt: 'Distrito (2 dígitos) e região NUTS II de 2013 (corrigida na 1.0.3).', en: 'District (2 digits) and 2013 NUTS II region (corrected in 1.0.3).' } },
  { name: 'population', source: 'generated', meaning: { pt: 'Pessoas geradas na freguesia, incluindo quem vive em alojamentos coletivos. Somadas, dão as pessoas da versão.', en: 'People generated in the parish, residents of collective quarters included. Summed, they give the release’s persons.' } },
  { name: 'census_population', source: 'ine', meaning: { pt: 'Residentes segundo o INE (o total da tabela por sexo e idade dos Censos 2021). É a contagem que o site mostra como «residentes (INE)».', en: 'Residents according to INE (the total of the 2021 Census sex × age table). It is the count the site shows as “residents (INE)”.' } },
  { name: 'publication_population', source: 'evaluation', meaning: { pt: 'A menor das duas contagens anteriores. Desde a versão 1.2 não decide nada: a dimensão usa a contagem do INE. population e census_population não coincidem em todas as freguesias (a população gerada não reproduz exatamente o total do INE; os números estão abaixo da tabela); o pacote não regista a razão freguesia a freguesia.', en: 'The smaller of the two counts above. From release 1.2 it decides nothing: the size band uses INE’s count. population and census_population do not agree in every parish (the generated population does not reproduce INE’s total exactly; the figures are under the table); the package does not record the reason parish by parish.' } },
  { name: 'n_households', source: 'generated', meaning: { pt: 'Agregados privados gerados mais uma unidade por cada residente de um alojamento coletivo. Os agregados privados são n_households menos n_institutional_persons.', en: 'Generated private households plus one unit for each resident of a collective living quarter. Private households are n_households less n_institutional_persons.' } },
  { name: 'n_institutional_persons', source: 'generated', meaning: { pt: 'Pessoas em alojamentos coletivos, geradas com o resto da população e iguais às contagens do INE.', en: 'People in collective living quarters, generated with the rest of the population and equal to INE’s counts.' } },
  { name: 'pct_children_u15', source: 'generated', meaning: { pt: 'Proporção (de 0 a 1) de pessoas geradas com menos de 15 anos.', en: 'Share (from 0 to 1) of generated people under 15.' } },
  { name: 'size_band, size_band_label', source: 'ine', meaning: { pt: 'A dimensão da freguesia, pelos residentes do INE: lt_500 (menos de 500), 500_2k (500 a 1 999), 2k_10k (2 000 a 10 000) ou gt_10k (mais de 10 000), e a mesma classe escrita («<500», «500–2k»…). Substitui a classificação A, B ou C das versões 1.0.', en: 'The parish’s size band, by INE’s residents: lt_500 (under 500), 500_2k (500 to 1,999), 2k_10k (2,000 to 10,000) or gt_10k (over 10,000), and the same band written out (“<500”, “500–2k”…). It replaces the A, B or C grading of the 1.0 releases.' } },
  { name: 'reliability_note_pt, reliability_note_en', source: 'evaluation', meaning: { pt: 'O que a dimensão quer dizer para ler os números, em português e em inglês, igual em todas as freguesias da mesma dimensão, com o erro típico medido nesta versão. É o texto que o site mostra em cada freguesia.', en: 'What the size band means for reading the figures, in Portuguese and English, the same for every parish of a band, with the typical error measured in this release. It is the text the site shows on each parish.' } },
  { name: 'person_srmse_median', source: 'evaluation', meaning: { pt: 'Erro típico da freguesia: a mediana dos 12 erros (SRMSE) das tabelas de pessoas do ajuste, um por tabela (num erro, 0 é ser igual à sua tabela; o site escreve 0,017 como 1,7% de uma célula média); vazio se a freguesia não foi avaliada. Uma só execução: não serve para ordenar freguesias. É o «erro do ajuste» do gráfico por tamanho da página de qualidade, que mostra a sua mediana em cada classe.', en: 'The parish’s typical error: the median of the 12 errors (SRMSE) of the fitted person tables, one per table (an error of 0 matches its table; the site writes 0.017 as 1.7% of an average cell); empty if the parish was not scored. A single run: it cannot rank parishes. It is the “fit error” in the quality page’s chart by size, which shows its median in each band.' } },
  { name: 'worst_constraint, worst_constraint_srmse', source: 'evaluation', meaning: { pt: 'A tabela de pessoas com o maior erro entre as mesmas 12, e esse erro. Que tabela é cada código: abaixo da tabela.', en: 'The person table with the largest error among the same 12, and that error. Which table each code is: under the table.' } },
  { name: 'published, suppression_reason', source: 'release', meaning: { pt: 'Se a freguesia está nos microdados (true em todas: nenhuma é suprimida) e, quando não está, porquê (vazio em todas).', en: 'Whether the parish is in the microdata (true for every one: none is suppressed) and, when it is not, why (empty for every one).' } },
  { name: 'engine, model_version, run_date', source: 'release', meaning: { pt: 'O gerador usado (engine), a versão do modelo e o dia em que a execução nacional começou (acabou no dia da versão).', en: 'The engine, the model version and the day the national run began (it ended on the release’s date).' } },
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
  const duckdb = `-- DuckDB: ${pt ? 'pessoas por tamanho do agregado, numa freguesia' : 'persons by household size, in one parish'}
SELECT h.hh_size_bin, count(*) AS ${pt ? 'pessoas' : 'persons'}
FROM '${personsFile}' AS p
JOIN '${householdsFile}' AS h
  USING (freguesia, synthetic_hh_id)
WHERE p.freguesia = '060318'
  -- ${pt ? 'só agregados privados, como no site: os alojamentos coletivos' : 'private households only, as on the site: collective quarters'}
  -- ${pt ? '(is_institutional = 1) têm uma linha por residente e cairiam todos em «1»' : '(is_institutional = 1) have one row per resident and would all fall under "1"'}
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

  const verify = `# ${pt ? '1. Os ficheiros, depois do download, contra SHA256SUMS' : '1. The downloaded files, against SHA256SUMS'}
sha256sum -c SHA256SUMS --ignore-missing

# ${pt ? '2. O conteúdo do pacote, na pasta que contém checksums.sha256' : '2. The package contents, in the folder holding checksums.sha256'}
sha256sum -c checksums.sha256

# ${pt ? '3. A lista de checksums é a publicada: deve imprimir' : '3. The list of sums is the published one: it should print'}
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
        eyebrow={pt ? `População sintética · dados · versão ${POPULATION_RELEASE}` : `Synthetic population · data · release ${POPULATION_RELEASE}`}
        title={pt ? 'Os microdados, abertos para uso não comercial' : 'The microdata, open for non-commercial use'}
        lede={pt
          ? 'Os microdados completos estão publicados, com a licença CC BY-NC 4.0. Esta página diz o que contêm, para que servem e para que não servem, como verificar os ficheiros e como citar.'
          : 'The full microdata are published under the CC BY-NC 4.0 licence. This page says what they contain, what they are and are not for, how to verify the files and how to cite them.'}
        actions={pkg && <Action external href={pkg.url} arrow>{pt ? 'Fazer download do pacote completo' : 'Download the full package'}</Action>}
        meta={pkg && <span>{pkg.name} · {formatBytes(pkg.bytes, locale)} · GitHub</span>}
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
            <Section id="versao" title={pt ? 'A versão' : 'The release'}>
              <Facts rows={[
                [pt ? 'Versão' : 'Release', <>
                  {release.name} {release.version}, {pt ? 'datada de' : 'dated'} {formatDay(release.published, locale)}
                  {GITHUB_PUBLISHED[release.version] && GITHUB_PUBLISHED[release.version] !== release.published && (
                    pt ? ` (publicada no GitHub a ${formatDay(GITHUB_PUBLISHED[release.version], locale)})` : ` (published on GitHub on ${formatDay(GITHUB_PUBLISHED[release.version], locale)})`
                  )}
                </>],
                [pt ? 'Ano de referência' : 'Reference year', pt ? '2021: gerada a partir dos Censos 2021 do INE.' : '2021: generated from INE’s 2021 Census.'],
                [pt ? 'Modelo' : 'Model', <><span>{pt ? 'Versão' : 'Version'} {release.engine}, {pt ? 'uma única execução' : 'a single run'}. </span>{/* The 64-digit hash on its own lines, two rows of 32, never one orphan digit (VUXD-08). */}<span className="mt-1 block font-mono text-[13px]">sha256 <span className="block max-w-[32ch] break-all">{release.model_sha256}</span></span></>],
                // What the hash identifies, and that it cannot be looked up yet (PRO3-11).
                [pt ? 'Código' : 'Code', <span key="c">{pt ? 'Versão do código que gerou os ficheiros: ' : 'Version of the code that produced the files: '}<span className="font-mono text-[13px]">{release.code_commit.slice(0, 7)}</span>{pt ? ' (o repositório ainda não é público).' : ' (the repository is not public yet).'}</span>],
                [pt ? 'Versões anteriores' : 'Previous releases', <>
                  {pt ? 'A 1.2.0 substituiu a 1.0.3, de 5 de outubro de 2026, com uma população gerada de novo. ' : '1.2.0 replaced 1.0.3, of 5 October 2026, with a population generated anew. '}
                  {/* The history, said once on the site (UXD-24): the other trust pages link here. */}
                  <Disclosure className="mt-2" summary={pt ? 'O que mudou entre as versões' : 'What changed between releases'}>
                    <p className="mt-1">
                      {superseded(meta.recipe_order)[locale]}{' '}
                      {pt
                        ? <>Os ficheiros das versões 1.0.0, 1.0.1 e 1.0.3 continuam no GitHub, como registo, na <a className={link} href={POPULATION_DOWNLOADS.releases}>lista de versões</a>; a 1.0.2 e a 1.1 não chegaram a ser publicadas lá.</>
                        : <>The files of releases 1.0.0, 1.0.1 and 1.0.3 stay on GitHub, as a record, in the <a className={link} href={POPULATION_DOWNLOADS.releases}>list of releases</a>; 1.0.2 and 1.1 were never published there.</>}
                    </p>
                  </Disclosure>
                </>],
              ]} />
            </Section>

            <Section
              id="licenca"
              title={pt ? 'Licença e partilha' : 'Licence and sharing'}
              lede={<p>{pt
                ? <>Podes usar os dados para fins não comerciais. A população sintética é publicada por estimador.pt com a licença <a className={link} href="https://creativecommons.org/licenses/by-nc/4.0/deed.pt">CC BY-NC 4.0</a>: podes usá-la, transformá-la e redistribuí-la para fins não comerciais, desde que incluas a atribuição indicada mais abaixo. A licença não cobre o uso comercial. Os dados do INE em que se baseia (quadros publicados e Ficheiro de Uso Público dos Censos 2021) são reutilizados com a licença <a className={link} href="https://creativecommons.org/licenses/by/4.0/deed.pt">CC BY 4.0</a> do INE. Não são microdados oficiais do INE.</>
                : <>You may use the data for non-commercial purposes. estimador.pt publishes the synthetic population under the <a className={link} href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a> licence: you may use, adapt and redistribute it for non-commercial purposes, as long as you include the attribution given below. The licence does not cover commercial use. The INE data it is based on (the 2021 Census published tables and Public Use File) are reused under INE’s <a className={link} href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> licence. They are not official INE microdata.</>}</p>}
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
              <p className="mt-5 max-w-3xl leading-relaxed text-ink">
                {pt
                  ? 'Se, depois de ler esta página, concluíres que estes dados não servem o teu estudo, a visita valeu na mesma: é melhor saber agora do que depois de tirar conclusões.'
                  : 'If, after reading this page, you conclude that these data do not suit your study, the visit was still worth it: better to know now than after drawing conclusions.'}
              </p>
            </Section>

            <Section id="unidades" title={pt ? 'O que é cada linha' : 'What each row is'} lede={<p>{HONESTY.synthetic[locale]}</p>}>
              <Facts rows={[
                [pt ? 'Pessoas' : 'Persons', pt
                  ? `${formatCount(release.counts.persons, locale)} linhas, uma por pessoa gerada, incluindo quem vive em alojamentos coletivos (is_institutional = 1).`
                  : `${formatCount(release.counts.persons, locale)} rows, one per generated person, including residents of collective quarters (is_institutional = 1).`],
                [pt ? 'Agregados' : 'Households', pt
                  ? (release.counts.collective_residents != null && release.counts.private_households != null
                    ? `${formatCount(release.counts.households, locale)} linhas: ${formatCount(release.counts.private_households, locale)} agregados privados gerados (is_institutional = 0) e uma linha por cada um dos ${formatCount(release.counts.collective_residents, locale)} residentes gerados em alojamentos coletivos (is_institutional = 1). As perguntas do site sobre agregados contam só os agregados privados.`
                    : `${formatCount(release.counts.households, locale)} linhas, uma por agregado gerado. Cada alojamento coletivo conta como um agregado (is_institutional = 1). As perguntas do site sobre agregados contam só os agregados privados (is_institutional = 0).`)
                  : (release.counts.collective_residents != null && release.counts.private_households != null
                    ? `${formatCount(release.counts.households, locale)} rows: ${formatCount(release.counts.private_households, locale)} generated private households (is_institutional = 0) and one row for each of the ${formatCount(release.counts.collective_residents, locale)} generated residents of collective quarters (is_institutional = 1). The site’s household questions count private households only.`
                    : `${formatCount(release.counts.households, locale)} rows, one per generated household. Each collective living quarter counts as one household (is_institutional = 1). The site’s household questions count private households only (is_institutional = 0).`)],
                [pt ? 'Ligação' : 'Join', pt
                  ? 'Pessoas e agregados ligam-se por (freguesia, synthetic_hh_id): o identificador do agregado só é único dentro de cada freguesia.'
                  : 'Persons and households join on (freguesia, synthetic_hh_id): the household id is unique only within a parish.'],
              ]} />
            </Section>

            <Section id="geografia" title={pt ? 'Geografia' : 'Geography'}>
              <Facts rows={[
                [pt ? 'Freguesias' : 'Parishes', pt
                  ? `${formatCount(release.counts.parishes_published, locale)} freguesias publicadas, nenhuma suprimida pelo tamanho. As pequenas levam a nota da sua dimensão e o seu erro em vez de serem retiradas.`
                  : `${formatCount(release.counts.parishes_published, locale)} parishes published, none suppressed for size. Small ones carry their size band’s note and their error instead of being withheld.`],
                [pt ? 'Códigos' : 'Codes', pt
                  ? 'Códigos DICOFRE de 6 caracteres da CAOP 2021 (as freguesias dos Censos 2021). Oito códigos de Barcelos têm letras (0302FA a 0302FH): lê a coluna como texto, não como número. Junta tabelas pelo código (municipio), nunca pelo nome: os nomes do pacote vêm da geografia dos Censos 2021 do INE (por exemplo, «Calheta (R.A.M.)» e «Lagoa (R.A.A.)») e diferem dos do site (CAOP 2021), onde há dois concelhos chamados Lagoa.'
                  : '6-character DICOFRE codes from CAOP 2021 (the 2021 Census parishes). Eight Barcelos codes contain letters (0302FA to 0302FH): read the column as text, not as a number. Join tables on the code (municipio), never on the name: the package’s names come from INE’s 2021 Census geography (for example “Calheta (R.A.M.)” and “Lagoa (R.A.A.)”) and differ from the site’s (CAOP 2021), where two municipalities are called Lagoa.'],
                [pt ? 'Depois de 2025' : 'After 2025', pt
                  ? 'Desde as eleições autárquicas de outubro de 2025 (Lei n.º 25-A/2025), 135 uniões de freguesias foram desagregadas em 302 freguesias. Esta versão usa as freguesias de 2021: para juntar dados posteriores (os resultados das autárquicas de 2025, a CAOP 2024 ou 2025), precisas de uma tabela de correspondência entre os códigos de 2021 e os atuais.'
                  : 'Since the October 2025 local elections (Law 25-A/2025), 135 parish unions have been split into 302 parishes. This release uses the 2021 parishes: to join later data (the 2025 local election results, CAOP 2024 or 2025) you need a correspondence table between the 2021 codes and the current ones.'],
                [pt ? 'Regiões' : 'Regions', pt
                  ? 'A coluna nuts2 é a região NUTS II (2013) da freguesia. Até à versão 1.0.2 era um agrupamento por distrito; a 1.0.3 corrigiu-a (ver as erratas).'
                  : 'The nuts2 column is the parish’s NUTS II (2013) region. Up to release 1.0.2 it was a district grouping; 1.0.3 corrected it (see the errata).'],
                [pt ? 'Concelhos' : 'Municipalities', pt
                  ? `${formatCount(meta.counts.municipalities, locale)} concelhos, com o código no formato DDCC00.`
                  : `${formatCount(meta.counts.municipalities, locale)} municipalities, coded as DDCC00.`],
                [pt ? 'Partição' : 'Partitioning', pt
                  ? 'No pacote, os microdados estão divididos por distrito (os dois primeiros dígitos do código da freguesia), com uma cópia nacional consolidada.'
                  : 'In the package the microdata are partitioned by district (the first two digits of the parish code), with a consolidated national copy.'],
              ]} />
            </Section>

            <Section id="descarregar" title={pt ? 'Download' : 'Download'} lede={<p>{pt
              ? <>Os ficheiros estão numa <a className={link} href={POPULATION_DOWNLOADS.release}>versão publicada no GitHub</a>, num repositório público de dados.</>
              : <>The files are in a <a className={link} href={POPULATION_DOWNLOADS.release}>release published on GitHub</a>, in a public data repository.</>}</p>}>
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
              <h3 className="mt-8 text-[19px] leading-6 text-ink">{pt ? 'Primeiros passos' : 'First steps'}</h3>
              <p className="mt-2 max-w-3xl leading-relaxed text-graphite">
                {pt
                  ? 'Três exemplos que ligam pessoas a agregados; o último reproduz um cartão do site. Como nas perguntas do site sobre agregados, ficam só os agregados privados (is_institutional = 0). Se publicares tabelas feitas com estes dados, segue as regras do site: diz a dimensão de cada freguesia e a sua nota, lê com mais cuidado as categorias com poucas pessoas e as freguesias pequenas, e não faças ordenações nem comparações «mais do que» a partir de uma única execução, nem pelo erro típico.'
                  : 'Three examples that join persons to households; the last one reproduces a card on the site. As in the site’s household questions, they keep private households only (is_institutional = 0). If you publish tables made from these data, follow the site’s rules: state each parish’s size band and its note, read categories with few people and small parishes with more care, and make no rankings or “more than” comparisons from a single run, by the typical error included.'}
              </p>
              {/* Stacked, full width: side by side the longer lines were clipped with no cue that they scroll. */}
              <div className="mt-4 grid gap-4">
                <Code label="DuckDB">{duckdb}</Code>
                <Code label="Python">{python}</Code>
                <Code label={pt ? 'DuckDB: reproduzir um cartão' : 'DuckDB: reproduce a card'}>{card}</Code>
              </div>
            </Section>

            <Section
              id="dicionario"
              title={pt ? 'As colunas' : 'The columns'}
              lede={<p>{pt
                ? <>O dicionário de colunas do ficheiro de metadados, em inglês, como lá está, com duas diferenças. Em {formatCount(revisedColumns, locale)} colunas, marcadas «texto revisto pelo site», a descrição foi reescrita: ou remetia para documentos internos, ou dizia o contrário da ficha do modelo e dos dados; onde os dois diferem, vale a do site, e o texto original continua no ficheiro. Uma coluna de códigos, o grande grupo de profissões, não tem mapa em <code className="font-mono text-[13px]">label_maps</code>: o site dá-o aqui. As restantes etiquetas estão nesse mesmo ficheiro, em <code className="font-mono text-[13px]">label_maps</code>.</>
                : <>The metadata file’s column dictionary, as it stands there, with two differences. In {formatCount(revisedColumns, locale)} columns, marked “wording revised by the site”, the description was rewritten: it either pointed to internal documents or said the opposite of the model card and the data; where the two differ, the site’s holds, and the original text stays in the file. One code column, the major occupation group, has no map in <code className="font-mono text-[13px]">label_maps</code>: the site gives it here. The other labels are in that same file, under <code className="font-mono text-[13px]">label_maps</code>.</>}</p>}
            >
              <h3 className="text-base font-semibold text-ink">{pt ? 'De onde vem cada coluna' : 'Where each column comes from'}</h3>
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
              title={pt ? 'A qualidade de cada freguesia' : 'Each parish’s quality'}
              lede={<p>{pt
                ? 'O ficheiro de qualidade tem uma linha por freguesia, com a sua dimensão, a nota dessa dimensão e o seu erro típico. Lê-o antes de usar uma freguesia isolada: abaixo de 500 residentes, cada pessoa pesa muito.'
                : 'The quality file has one row per parish, with its size band, that band’s note and its typical error. Read it before using a single parish on its own: under 500 residents, each person weighs a lot.'}</p>}
            >
              <ul className="flex flex-wrap gap-x-8 gap-y-3">
                {SIZE_BAND_ORDER.map(band => (
                  <li key={band} className="flex items-baseline gap-2 border-t border-ink pt-2 pr-4">
                    <QualityBadge kind={band} locale={locale} />
                    <span className="text-sm tabular-nums text-graphite"><span className="fig text-ink">{formatCount(meta.counts.size_bands?.[band] ?? 0, locale)}</span> {pt ? 'freguesias' : 'parishes'}</span>
                  </li>
                ))}
              </ul>
              <h3 className="mt-8 text-[19px] leading-6 text-ink">{pt ? 'O que diz cada coluna do ficheiro de qualidade' : 'What each column of the quality file says'}</h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-graphite">
                {pt
                  ? <>O ficheiro <code className="font-mono text-[13px]">quality.csv</code>, que o README do pacote manda ler primeiro. Origem: INE (contagem publicada), gerado (contado na população gerada), avaliação (medido contra as tabelas do INE) ou geográfico.</>
                  : <>The <code className="font-mono text-[13px]">quality.csv</code> file, which the package README says to read first. Source: INE (a published count), generated (counted in the generated population), evaluation (measured against INE’s tables) or geographic.</>}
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
              <Disclosure className="mt-3" summary={pt ? 'Que tabela é cada código de worst_constraint' : 'Which table each worst_constraint code is'}>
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
                <Action href={POPULATION_ROUTES.quality} locale={locale} variant="text" arrow>{pt ? 'Ver a qualidade da versão' : 'See the release’s quality'}</Action>
              </p>
            </Section>

            <Section
              id="verificar"
              title={pt ? 'Verificar os ficheiros' : 'Verifying the files'}
              lede={<p>{pt
                ? <>O checksum SHA-256 da lista de checksums do pacote (<code className="font-mono text-[13px]">checksums.sha256</code>) é <code className="break-all font-mono text-[13px] text-ink">{release.checksums_sha256}</code>. Se coincidir, cada ficheiro do pacote pode ser verificado contra essa lista.</>
                : <>The SHA-256 of the package’s list of sums (<code className="font-mono text-[13px]">checksums.sha256</code>) is <code className="break-all font-mono text-[13px] text-ink">{release.checksums_sha256}</code>. If it matches, every file in the package can be checked against that list.</>}</p>}
            >
              <Code label={pt ? 'Comandos de verificação' : 'Verification commands'}>{verify}</Code>
              <p className="mt-3 text-sm text-graphite">
                {pt ? 'No macOS, usa ' : 'On macOS, use '}<code className="font-mono text-[13px]">shasum -a 256</code>{pt ? ' em vez de ' : ' instead of '}<code className="font-mono text-[13px]">sha256sum</code>.
              </p>
            </Section>

            <Section id="citar" title={pt ? 'Como citar' : 'How to cite'} lede={<>
              <p>{pt
                ? 'A licença CC BY-NC 4.0 pede atribuição em qualquer uso. Ao redistribuir os dados (os ficheiros, ou tabelas tiradas deles), inclui a atribuição completa abaixo. Numa notícia, num gráfico ou num cartão, basta a forma curta, com um link para esta página:'
                : 'The CC BY-NC 4.0 licence asks for attribution in any use. When you redistribute the data (the files, or tables taken from them), include the full attribution below. In a news story, a chart or a card, the short form is enough, with a link to this page:'}</p>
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
                      ? 'O link da citação é a página da versão no GitHub, que não muda. Ainda não há DOI.'
                      : 'The citation’s link is the release page on GitHub, which does not change. There is no DOI yet.'}
                  </p>
                </div>
              </div>
            </Section>

            <Section id="erratas" title={pt ? 'Erros e correções' : 'Errors and corrections'}>
              <p className="max-w-3xl leading-relaxed text-ink">
                {pt
                  ? <>As correções a esta versão ficam registadas nas <a className={link} href={POPULATION_DOWNLOADS.errata}>erratas</a>. Para reportar um problema, abre uma <a className={link} href={POPULATION_DOWNLOADS.issues}>questão no GitHub</a> ou escreve para <a className={link} href="mailto:info@estimador.pt">info@estimador.pt</a>. A <a className={link} href={POPULATION_DOWNLOADS.modelCard}>ficha do modelo</a> tem a descrição técnica completa.</>
                  : <>Corrections to this release are recorded in the <a className={link} href={POPULATION_DOWNLOADS.errata}>errata</a>. To report a problem, open a <a className={link} href={POPULATION_DOWNLOADS.issues}>GitHub issue</a> or write to <a className={link} href="mailto:info@estimador.pt">info@estimador.pt</a>. The <a className={link} href={POPULATION_DOWNLOADS.modelCard}>model card</a> has the full technical account.</>}
              </p>
              <p className="mt-4">
                <Action href={POPULATION_ROUTES.methodology} locale={locale} variant="text" arrow>{pt ? 'Como foi feita a população' : 'How the population was made'}</Action>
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
