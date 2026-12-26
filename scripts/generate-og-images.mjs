#!/usr/bin/env node
/**
 * Generates every Open Graph card the site serves, plus the manifest that maps
 * a page to its card.
 *
 * Run it by hand after a content or data update: the site is a static export,
 * so there is no runtime image route and the PNGs are committed like any other
 * asset.
 *
 *   node scripts/generate-og-images.mjs
 *
 * Three kinds of card come out of here:
 *   - one per article per locale, carrying the headline, register and date;
 *   - one per section that publishes a live headline number (the population
 *     card's figures are the release's own counts, read from meta.json);
 *   - a fallback per locale for everything else.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT_DIR, renderCard, contentHash,
  formatPercent, formatCount, formatDate, formatReadingTime, formatQuarter,
} from './lib/og-render.mjs';
import { articleCard, figureCard, brandCard, ligaCard as ligaLayout, populationCard as populationLayout, readingKey, CARD_WIDTH, CARD_HEIGHT } from './lib/og-cards.mjs';
import { teamName, teamColor, titleFinding, titleSeasons } from './lib/football-brand.mjs';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const ARTICLES_DIR = path.join(ROOT_DIR, 'src', 'content', 'articles');
const LOCALES = ['pt', 'en'];

// The brand line and descriptor are written once, in src/lib/brand/descriptor.json,
// shared with the app (descriptor.test.ts holds every surface to it).
const BRAND_COPY = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'src', 'lib', 'brand', 'descriptor.json'), 'utf8'));

/**
 * Card copy lives here rather than in messages/{pt,en}.json because these
 * strings are never rendered by the app — next-intl is not available to a node
 * script, and adding build-only keys to the message catalogues would put
 * strings in front of translators that no page can ever show.
 */
/** A finding in the middle of a sentence: its leading article in lower case ("o Porto", "the 3,092 parishes"). */
const midSentence = text => text.replace(/^(O|A|Os|As|The) /, word => word.toLowerCase());

const COPY = {
  pt: {
    brandHeadline: BRAND_COPY.line.pt,
    brandStandfirst: BRAND_COPY.descriptor.pt,
    // What is live, in the navigation's order; the economy joins only once it
    // publishes, as everywhere else on the site. No one's name on any card.
    columns: (economyPublished) => [
      { name: 'População', blurb: 'População sintética aberta para todas as freguesias' },
      { name: 'Liga Portugal', blurb: 'Previsões de título e despromoção após cada jornada' },
      { name: 'Eleições', blurb: 'Estimativa das próximas legislativas a cada sondagem' },
      economyPublished ? { name: 'Economia', blurb: 'Estado da economia e risco de recessão' } : null,
    ].filter(Boolean),
    readSuffix: 'de leitura',
    updated: 'atualizado a',
    ligaSerial: (matchday) => `J${matchday}`,
    ligaAside: (when) => `previsão de ${when}`,
    ligaStandfirst: (seasons, sims) => `Em ${seasons} das ${sims} simulações.`,
    ligaNow: 'pontos atuais',
    ligaAlt: (season, when, finding, rows) => `Liga Portugal ${season}${when ? `, previsão de ${when}` : ''}: ${finding}. Probabilidade de título: ${rows}.`,
    brandAlt: (line, descriptor) => `estimador.pt. ${line} ${descriptor}`,
    populationAlt: (statement, version, date) => `População sintética, versão ${version} de ${date}: ${statement}.`,
    economyAlt: (value, quarter) => `Economia: risco de recessão de ${value}% em ${quarter}.`,
    articleAlt: (title, kind, date) => `${title} (${kind === 'nota' ? 'nota' : 'explicador'}, ${date}).`,
    economySection: 'Economia',
    economyLabel: 'Risco de recessão',
    economySubject: (quarter) => `este trimestre (${quarter})`,
    economyCaption: 'Mede o risco atual antes da divulgação do PIB.',
    economySpark: 'Probabilidade por trimestre',
    economyAside: (date) => `dados de ${date}`,
    populationSection: 'População sintética',
    // The site's own sentence (HONESTY.synthetic; og-images.test.ts holds the two together).
    populationCaveat: 'As pessoas e os agregados foram inventados por um modelo. Nenhum existe na realidade.',
    populationStatement: parishes => `As ${parishes} freguesias de Portugal nos Censos 2021`,
    populationAside: (date) => `versão de ${date}`,
    populationRegister: (persons, households, parishes) => [
      { label: 'Pessoas geradas', value: persons },
      { label: 'Agregados gerados', value: households },
      { label: 'Freguesias', value: parishes, note: 'INE, Censos 2021' },
    ],
    populationFooter: (version) => `Versão ${version}, CC BY-NC 4.0; dados do INE, CC BY 4.0`,
    homesSection: 'Em quantas casas?',
    homesAside: 'estimativa para 2021',
    homesStatement: (homes) => `Em ${homes} casas com crianças, todos os adultos trabalham fora e ninguém tem 65 ou mais anos`,
    homesCaveat: 'Estimativa do modelo a partir dos Censos 2021, sem margem.',
    homesRegister: (homes, share) => [
      { label: 'Casas com crianças até 11 anos', value: homes },
      { label: 'Destas, nesta situação', value: share },
      { label: 'Concelhos no mapa', value: '308' },
    ],
    homesFooter: 'População sintética do estimador.pt',
    homesAlt: (statement) => `${statement}. Estimativa do estimador.pt para 2021.`,
    simulatorSection: 'Simulador de mandatos',
    simulatorAside: (date) => `eleição de ${date}`,
    simulatorStatement: 'Muda o voto de 2025 e vê o parlamento que daria',
    simulatorCaveat: 'Parte do resultado oficial com os votos que mudares. Não é uma previsão nem tem margem.',
    simulatorRegister: (seats, circles, groups) => [
      { label: 'Deputados', value: seats },
      { label: 'Círculos', value: circles },
      { label: 'Grupos de eleitores', value: groups, note: 'INE, Censos 2021' },
    ],
    simulatorFooter: 'Resultados oficiais (SGMAI), contas do estimador.pt',
    simulatorAlt: (statement, date) => `Simulador de mandatos, a partir da eleição de ${date}: ${statement}.`,
  },
  en: {
    brandHeadline: BRAND_COPY.line.en,
    brandStandfirst: BRAND_COPY.descriptor.en,
    columns: (economyPublished) => [
      { name: 'Population', blurb: 'An open synthetic population for every parish' },
      { name: 'Liga Portugal', blurb: 'Title and relegation forecasts after every matchday' },
      { name: 'Elections', blurb: 'Next parliamentary election estimate with every poll' },
      economyPublished ? { name: 'Economy', blurb: 'State of the economy and recession risk' } : null,
    ].filter(Boolean),
    readSuffix: 'read',
    updated: 'updated',
    ligaSerial: (matchday) => `MD${matchday}`,
    ligaAside: (when) => `forecast of ${when}`,
    ligaStandfirst: (seasons, sims) => `In ${seasons} of ${sims} simulations.`,
    ligaNow: 'points so far',
    ligaAlt: (season, when, finding, rows) => `Liga Portugal ${season}${when ? `, forecast of ${when}` : ''}: ${finding}. Title probability: ${rows}.`,
    brandAlt: (line, descriptor) => `estimador.pt. ${line} ${descriptor}`,
    populationAlt: (statement, version, date) => `Synthetic population, version ${version}, dated ${date}: ${statement}.`,
    economyAlt: (value, quarter) => `Economy: recession risk of ${value}% in ${quarter}.`,
    articleAlt: (title, kind, date) => `${title} (${kind === 'nota' ? 'note' : 'explainer'}, ${date}).`,
    economySection: 'Economy',
    economyLabel: 'Recession risk',
    economySubject: (quarter) => `this quarter (${quarter})`,
    economyCaption: 'Measures current risk before the GDP release.',
    economySpark: 'Probability by quarter',
    economyAside: (date) => `data from ${date}`,
    populationSection: 'Synthetic population',
    populationCaveat: 'The people and households were invented by a model. None of them is real.',
    populationStatement: parishes => `The ${parishes} parishes of Portugal in the 2021 Census`,
    populationAside: (date) => `release dated ${date}`,
    populationRegister: (persons, households, parishes) => [
      { label: 'People generated', value: persons },
      { label: 'Households generated', value: households },
      { label: 'Parishes', value: parishes, note: 'INE, 2021 Census' },
    ],
    populationFooter: (version) => `Version ${version}, CC BY-NC 4.0; INE data, CC BY 4.0`,
    homesSection: 'How many homes?',
    homesAside: 'estimate for 2021',
    homesStatement: (homes) => `In ${homes} homes with children, every adult works away from home and nobody is 65 or over`,
    homesCaveat: 'Model estimate based on the 2021 Census, with no margin.',
    homesRegister: (homes, share) => [
      { label: 'Homes with children under 12', value: homes },
      { label: 'Of these, in this situation', value: share },
      { label: 'Municipalities on the map', value: '308' },
    ],
    homesFooter: 'estimador.pt synthetic population',
    homesAlt: (statement) => `${statement}. estimador.pt estimate for 2021.`,
    simulatorSection: 'Seat simulator',
    simulatorAside: (date) => `election of ${date}`,
    simulatorStatement: 'Change the 2025 vote and see the parliament it would give',
    simulatorCaveat: 'Uses the official result with the votes you change. It is not a forecast and carries no margin.',
    simulatorRegister: (seats, circles, groups) => [
      { label: 'Seats', value: seats },
      { label: 'Districts', value: circles },
      { label: 'Groups of voters', value: groups, note: 'INE, 2021 Census' },
    ],
    simulatorFooter: 'Official results (SGMAI), estimador.pt calculations',
    simulatorAlt: (statement, date) => `Seat simulator based on the ${date} election: ${statement}.`,
  },
};

const SITE_PATH = {
  home: '/',
  liga: '/desporto/liga',
  economy: '/economia',
  population: '/populacao',
  homes: '/populacao/casas',
  simulator: '/eleicoes/simulador',
};

/**
 * The address a card prints: with the locale, because the bare section path
 * is not a page on the host (it only redirects since the 301s were added).
 */
const printedUrl = (locale, route) => `estimador.pt/${locale}${route}`;

/* ------------------------------------------------------------- sources ---- */

/**
 * The economy's editorial flag, the same file src/lib/config/economy-status.ts
 * reads. Off means the section is in preparation: no card of its own.
 */
function economyPublished() {
  const file = path.join(ROOT_DIR, 'src', 'lib', 'config', 'economy-status.json');
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')).published === true;
  } catch {
    return false;
  }
}

/**
 * Business days (Mon–Fri) after `fromIso` up to `now`, as economy-time.ts
 * counts them (that module is TypeScript; a node script cannot import it).
 */
function businessDaysSince(fromIso, now = new Date()) {
  if (!fromIso) return null;
  const from = new Date(fromIso.length <= 10 ? `${fromIso}T00:00:00` : fromIso);
  if (Number.isNaN(from.getTime())) return null;
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let count = 0;
  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

/** economy-time.ts ECONOMY_PAUSE_BUSINESS_DAYS: past this, no number anywhere. */
const ECONOMY_PAUSE_BUSINESS_DAYS = 20;

const metadataPattern = /^export const metadata = (\{[\s\S]*?\n\});?\s*/;

/**
 * A deliberately small re-read of the article front matter. `src/lib/mdx-articles.ts`
 * owns the real parser but is TypeScript; what a card needs is the header, and
 * the header is plain JSON inside the MDX export.
 */
function readArticles(locale) {
  const dir = path.join(ARTICLES_DIR, locale);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(file => file.endsWith('.mdx'))
    .map(file => {
      const source = fs.readFileSync(path.join(dir, file), 'utf8');
      const match = source.match(metadataPattern);
      if (!match) throw new Error(`Missing article metadata: ${locale}/${file}`);
      const meta = JSON.parse(match[1]);
      const body = source.slice(match[0].length);
      const words = body.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').split(/\s+/).filter(Boolean).length;
      return { ...meta, readMinutes: Math.max(1, Math.ceil(words / 200)) };
    })
    // A draft has no published URL, so a card for it would be a card nothing links to.
    .filter(article => !article.draft)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** The newest first-tier season directory that actually holds matchday files. */
function latestLigaMatchday() {
  const footballDir = path.join(PUBLIC_DIR, 'data', 'football');
  if (!fs.existsSync(footballDir)) return null;
  const seasons = fs.readdirSync(footballDir).filter(name => /^liga-\d{4}-\d{2}$/.test(name)).sort();
  for (const season of seasons.reverse()) {
    const dir = path.join(footballDir, season);
    const files = fs.readdirSync(dir).filter(name => /^md\d+\.json$/.test(name)).sort();
    for (const file of files.reverse()) {
      const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
      if (!data.table?.length) continue;
      const read = name => (fs.existsSync(path.join(dir, name)) ? JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) : null);
      // The final-points quantiles (samples.json) and the exact title count
      // (the scenarios file's victory_paths), as the site reads them.
      return { ...data, samples: read('samples.json'), scenarios: read(file.replace('.json', '_scenarios.json')) };
    }
  }
  return null;
}

function economyDashboard() {
  const file = path.join(PUBLIC_DIR, 'data', 'economics', 'dashboard.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** The published synthetic population release's meta.json (counts). */
function populationMeta() {
  const dir = path.join(PUBLIC_DIR, 'data', 'population');
  if (!fs.existsSync(dir)) return null;
  const releases = fs.readdirSync(dir).filter(name => /^v\d+\.\d+\.\d+$/.test(name))
    .sort((a, b) => a.slice(1).localeCompare(b.slice(1), undefined, { numeric: true }));
  const latest = releases.at(-1);
  const file = latest && path.join(dir, latest, 'meta.json');
  return file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

/**
 * The seat simulator's two files, as the page reads them (written by estimador-elections
 * `src/simulator_export.py` and `src/simulator_groups_export.py`), or null without the first.
 */
function simulatorData() {
  const dir = path.join(PUBLIC_DIR, 'data', 'elections', 'parliamentary-2025');
  const read = name => (fs.existsSync(path.join(dir, name)) ? JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) : null);
  const results = read('simulator.json');
  return results?.circles?.length ? { results, groups: read('simulator-groups.json') } : null;
}

/* --------------------------------------------------------------- cards ---- */

/**
 * Each card comes with its alt text (og:image:alt), which describes what the
 * image shows rather than repeating the page's title (SPV-04).
 */
function defaultCard(locale, economyIsPublished) {
  const copy = COPY[locale];
  const node = brandCard({
    locale,
    headline: copy.brandHeadline,
    standfirst: copy.brandStandfirst,
    columns: copy.columns(economyIsPublished),
    footerRight: 'estimador.pt',
  });
  return { node, alt: copy.brandAlt(copy.brandHeadline, copy.brandStandfirst) };
}

function articleCardFor(article, locale) {
  const copy = COPY[locale];
  const date = formatDate(article.date, locale);
  const node = articleCard({
    locale,
    title: article.title,
    excerpt: article.excerpt,
    kind: article.kind ?? 'explicador',
    dateLabel: article.updated ? `${date}, ${copy.updated} ${formatDate(article.updated, locale)}` : date,
    readTime: `${article.readMinutes} min ${copy.readSuffix}`,
    url: printedUrl(locale, `/artigos/${article.slug}`),
  });
  return { node, alt: copy.articleAlt(article.title, article.kind ?? 'explicador', date) };
}

/**
 * The finding and the contenders as the Liga page's table shows
 * them: the title share in the site's percentage rule, today's points as a
 * square and the final-points band (median and 90% interval) on one 0–100
 * ruler. No band on the title share: p_champion_lo/hi is the spread of
 * 500-simulation blocks, not the model's uncertainty (audit F-H1).
 */
function ligaCard(data, locale) {
  const copy = COPY[locale];
  const contenders = [...data.table]
    .filter(team => team.p_champion >= 0.0005)
    .sort((a, b) => b.p_champion - a.p_champion)
    .slice(0, 3);
  if (!contenders.length) return null;

  const leader = contenders[0];
  const when = formatReadingTime(data.timestamp, locale);
  const points = new Map((data.actual_standings ?? []).map(s => [s.team, s.points]));
  const q = {};
  data.samples?.teams?.forEach((team, i) => {
    const lo = data.samples.points_q05?.[i], md = data.samples.points_q50?.[i], hi = data.samples.points_q95?.[i];
    if (lo != null && md != null && hi != null) q[team] = { lo, md, hi };
  });
  const finding = titleFinding(leader.team, leader.p_champion, locale);
  const seasons = titleSeasons(leader.team, leader.p_champion, data.n_sims, data.scenarios?.victory_paths);
  const hasBands = contenders.every(team => q[team.team]);
  const node = ligaLayout({
    locale,
    head: { title: 'Liga Portugal', serial: copy.ligaSerial(data.matchday), aside: when ? copy.ligaAside(when) : null },
    finding,
    standfirst: data.n_sims ? copy.ligaStandfirst(formatCount(seasons, locale), formatCount(data.n_sims, locale)) : null,
    rows: contenders.map(team => ({
      name: teamName(team.team),
      share: formatPercent(team.p_champion, locale),
      color: teamColor(team.team),
      band: q[team.team] ? { ...q[team.team], now: points.get(team.team) ?? null } : null,
    })),
    footerLeft: hasBands ? readingKey(['now', 'band'], locale, { fontSize: 18, words: { now: copy.ligaNow } }) : null,
    footerRight: printedUrl(locale, SITE_PATH.liga),
  });
  const rows = contenders.map(team => `${teamName(team.team)} ${formatPercent(team.p_champion, locale)}%`).join(', ');
  return { node, alt: copy.ligaAlt(data.season, when, midSentence(finding), rows) };
}

/**
 * The economy card, or null — and /economia then shares the brand card. Null
 * while the section is in preparation, and null when the data is past the
 * staleness guard, so a share card never carries a number the page does not.
 */
function economyCard(dashboard, locale, isPublished) {
  if (!isPublished) return null;
  const age = businessDaysSince(dashboard?.as_of ?? dashboard?.vintage_date);
  if (age === null || age > ECONOMY_PAUSE_BUSINESS_DAYS) return null;
  const copy = COPY[locale];
  const tile = dashboard?.tiles?.recession;
  const current = tile?.recession_probability;
  if (tile?.status !== 'ok' || !current?.available || typeof current.probability !== 'number') return null;

  const history = (current.probability_history ?? []).slice(-48);
  const quarterRange = history.length > 1
    ? `${formatQuarter(history[0].quarter, locale)} – ${formatQuarter(history[history.length - 1].quarter, locale)}`
    : '';

  const quarter = formatQuarter(current.as_of_quarter ?? tile.as_of_quarter, locale);
  const node = figureCard({
    head: { title: copy.economySection, aside: copy.economyAside(formatDate(dashboard.vintage_date, locale)) },
    labelText: copy.economyLabel,
    value: formatPercent(current.probability, locale),
    unit: '%',
    subject: copy.economySubject(quarter),
    caption: copy.economyCaption,
    spark: { label: copy.economySpark, values: history.map(point => point.p), caption: quarterRange },
    footerRight: printedUrl(locale, SITE_PATH.economy),
  });
  return { node, alt: copy.economyAlt(formatPercent(current.probability, locale), quarter) };
}

/**
 * What the population covers, in one statement, the site's caveat beside the
 * no-margin sign before any figure, and the release counts as a register:
 * nothing here is computed from the data, and the synthetic people are never
 * shown as anyone in particular.
 */
function populationCard(meta, locale) {
  const copy = COPY[locale];
  const counts = meta?.counts;
  if (!counts?.parishes || !counts.persons || !counts.households) return null;
  const parishes = formatCount(counts.parishes, locale);
  const statement = copy.populationStatement(parishes);
  const date = formatDate(meta.published, locale);
  const node = populationLayout({
    head: { title: copy.populationSection, serial: `v${meta.release_version}`, aside: copy.populationAside(date) },
    statement,
    caveat: copy.populationCaveat,
    register: copy.populationRegister(formatCount(counts.persons, locale), formatCount(counts.households, locale), parishes),
    footerLeft: copy.populationFooter(meta.release_version),
    footerRight: printedUrl(locale, SITE_PATH.population),
  });
  return { node, alt: copy.populationAlt(midSentence(statement), meta.release_version, date) };
}

/**
 * The homes page's card: the question the page opens on (src/lib/homes/question.ts, READY.school), answered
 * from the file the page reads.
 */
function homesCard(file, locale) {
  const copy = COPY[locale];
  const has = (kind, fact) => (kind >> file.facts.indexOf(fact)) & 1;
  let homes = 0;
  let of = 0;
  for (const [, , steps, counts] of file.places) {
    let at = -1;
    steps.forEach((step, i) => {
      at += step;
      const kind = file.kinds[at];
      if (!has(kind, 'kid12')) return;
      of += counts[i];
      if (has(kind, 'allAway') && !has(kind, 'old65')) homes += counts[i];
    });
  }
  const thousands = n => (locale === 'pt' ? `${Math.round(n / 1000)}\u00a0mil` : `${Math.round(n / 1000)},000`);
  const statement = copy.homesStatement(thousands(homes));
  const node = populationLayout({
    head: { title: copy.homesSection, aside: copy.homesAside },
    statement,
    caveat: copy.homesCaveat,
    lines: 3,
    register: copy.homesRegister(thousands(of), `${Math.round((100 * homes) / of)}%`),
    footerLeft: copy.homesFooter,
    footerRight: printedUrl(locale, SITE_PATH.homes),
  });
  return { node, alt: copy.homesAlt(statement) };
}

/** The homes page's counts (scripts/build-homes.py) for the release on the site, or null. */
function homesData(population) {
  const file = path.join(ROOT_DIR, 'public', 'data', 'homes', `homes-v${population?.release_version}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

/**
 * The simulator page's card: what the reader does there, the no-margin sign beside the words
 * that say it is a scenario on the 2025 result, and what it works on (seats, circles and, when
 * the group file is there, the groups of voters), all read from the files the page reads.
 */
function simulatorCard({ results, groups }, locale) {
  const copy = COPY[locale];
  const seats = results.circles.reduce((sum, circle) => sum + circle.seats, 0);
  const groupCount = groups?.sex && groups?.age && groups?.edu ? groups.sex.length * groups.age.length * groups.edu.length : 0;
  const register = copy.simulatorRegister(formatCount(seats, locale), formatCount(results.circles.length, locale), formatCount(groupCount, locale))
    .filter(item => item.value !== '0');
  const date = formatDate(results.election, locale);
  const node = populationLayout({
    head: { title: copy.simulatorSection, aside: copy.simulatorAside(date) },
    statement: copy.simulatorStatement,
    caveat: copy.simulatorCaveat,
    register,
    footerLeft: copy.simulatorFooter,
    footerRight: printedUrl(locale, SITE_PATH.simulator),
  });
  const statement = copy.simulatorStatement;
  return { node, alt: copy.simulatorAlt(`${statement[0].toLowerCase()}${statement.slice(1)}`, date) };
}

/* --------------------------------------------------------------- output --- */

const CARD_FILE = /^og-image-.+-[0-9a-f]{8}\.png$/;

/** The pixel size of a PNG, from its IHDR chunk. */
function pngSize(png) {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

let renderedSize = null;

async function emit(node, basename) {
  const png = await renderCard(node, { width: CARD_WIDTH, height: CARD_HEIGHT });
  renderedSize ??= pngSize(png);
  const filename = `${basename}-${contentHash(png)}.png`;
  fs.writeFileSync(path.join(PUBLIC_DIR, filename), png);
  return filename;
}

/** Every hashed card file a manifest object names, `retained` included when asked. */
function namedCards(manifest, { withRetained = false } = {}) {
  if (!manifest || typeof manifest !== 'object') return [];
  return [...new Set([
    ...Object.values(manifest.files ?? {}),
    ...Object.values(manifest.cards ?? {}).flatMap(cards => Object.values(cards ?? {})),
    ...(withRetained ? manifest.retained ?? [] : []),
  ])].filter(name => typeof name === 'string' && CARD_FILE.test(name));
}

function readManifest(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * The manifest production is serving right now. Its cards are what platforms
 * have scraped, and they are cached as immutable: a deploy that deleted them
 * would turn every recent share into a broken image. The committed manifest is
 * not a substitute (a branch regenerates cards that production never served),
 * so the live one is fetched, with a short timeout so an offline build still
 * finishes; OG_LIVE_MANIFEST=off skips the request.
 */
async function liveManifest() {
  const url = process.env.OG_LIVE_MANIFEST ?? 'https://estimador.pt/og-manifest.json';
  if (url === 'off') return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.warn(`og: could not read the live manifest (${url}: ${error.message}); keeping the committed manifest's cards instead`);
    return null;
  }
}

/**
 * The current card that stands in for an old file name: same kind and locale
 * (og-image-liga-pt-…, og-image-artigo-{slug}-en-…), else the locale's brand
 * card. Economy cards always get the brand card while the section is in
 * preparation: production's carry a recession figure from July, and a share
 * card never shows a number the page does not.
 */
function standIn(name, manifest, economyIsPublished) {
  const base = name.replace(/-[0-9a-f]{8}\.png$/, '');
  const locale = LOCALES.find(candidate => base.endsWith(`-${candidate}`)) ?? 'pt';
  const brand = manifest.files[locale];
  if (base.startsWith('og-image-economia-') && !economyIsPublished) return brand;
  const sameKind = Object.values(manifest.cards[locale] ?? {}).find(file => file.replace(/-[0-9a-f]{8}\.png$/, '') === base);
  return sameKind ?? brand;
}

/**
 * Anything matching the generated pattern that the new manifest, the previous
 * one and production's do not claim is a card for an article that was renamed
 * or a data vintage that has moved on two builds ago. Leaving them behind is
 * how public/ accumulated twelve orphaned PNGs.
 */
function pruneOrphans(keep) {
  const kept = new Set(keep);
  let removed = 0;
  for (const file of fs.readdirSync(PUBLIC_DIR)) {
    if (!/^og-image-.+\.png$/.test(file) || kept.has(file)) continue;
    fs.unlinkSync(path.join(PUBLIC_DIR, file));
    removed += 1;
  }
  return removed;
}

/** What a retained card name is served with: it no longer holds the bytes its hash names. */
const RETAINED_CACHE_CONTROL = 'public, max-age=0, must-revalidate';

/**
 * Keeps the host config's exact-name card routes equal to the retained list,
 * just ahead of the `/og-image-*.png` wildcard (first match wins). A retained
 * name holds a stand-in, not the bytes its hash promised, so it must not be
 * cached as immutable: these routes make every cache that revalidates pick up
 * the current card (FRESH-V4). A cache that already holds production's copy
 * under the old immutable header keeps it; nothing a deploy does reaches it.
 */
function syncRetainedRoutes(retained) {
  const file = path.join(ROOT_DIR, 'staticwebapp.config.json');
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  const exact = route => /^\/og-image-.+-[0-9a-f]{8}\.png$/.test(route.route);
  const routes = config.routes.filter(route => !exact(route));
  const wildcard = routes.findIndex(route => route.route === '/og-image-*.png');
  if (wildcard === -1) throw new Error('staticwebapp.config.json has no /og-image-*.png route');
  routes.splice(wildcard, 0, ...[...retained].sort().map(name => ({
    route: `/${name}`,
    headers: { 'cache-control': RETAINED_CACHE_CONTROL },
  })));
  config.routes = routes;
  const next = `${JSON.stringify(config, null, 2)}\n`;
  if (next !== fs.readFileSync(file, 'utf8')) fs.writeFileSync(file, next);
}

async function main() {
  const liga = latestLigaMatchday();
  const economy = economyDashboard();
  const population = populationMeta();
  const homes = homesData(population);
  const simulator = simulatorData();
  const economyIsPublished = economyPublished();
  const manifestPath = path.join(PUBLIC_DIR, 'og-manifest.json');
  const committed = readManifest(manifestPath);
  const live = await liveManifest();
  const manifest = { generatedAt: new Date().toISOString(), files: {}, cards: {}, alt: {} };
  const written = [];

  for (const locale of LOCALES) {
    const cards = {};

    const brand = defaultCard(locale, economyIsPublished);
    const fallback = await emit(brand.node, `og-image-${locale}`);
    manifest.files[locale] = fallback;
    manifest.alt[fallback] = brand.alt;
    cards[SITE_PATH.home] = fallback;
    written.push(fallback);

    // The unversioned copy is the last resort in src/lib/metadata.ts, for a
    // build that ships without a manifest.
    fs.copyFileSync(path.join(PUBLIC_DIR, fallback), path.join(PUBLIC_DIR, `og-image-${locale}.png`));

    const sections = [
      liga ? [SITE_PATH.liga, ligaCard(liga, locale), `og-image-liga-${locale}`] : null,
      economy ? [SITE_PATH.economy, economyCard(economy, locale, economyIsPublished), `og-image-economia-${locale}`] : null,
      population ? [SITE_PATH.population, populationCard(population, locale), `og-image-populacao-${locale}`] : null,
      homes ? [SITE_PATH.homes, homesCard(homes, locale), `og-image-casas-${locale}`] : null,
      simulator ? [SITE_PATH.simulator, simulatorCard(simulator, locale), `og-image-simulador-${locale}`] : null,
    ].filter(Boolean);

    for (const [route, card, basename] of sections) {
      if (!card) continue;
      const filename = await emit(card.node, basename);
      cards[route] = filename;
      manifest.alt[filename] = card.alt;
      written.push(filename);
    }

    for (const article of readArticles(locale)) {
      const card = articleCardFor(article, locale);
      const filename = await emit(card.node, `og-image-artigo-${article.slug}-${locale}`);
      cards[`/artigos/${article.slug}`] = filename;
      manifest.alt[filename] = card.alt;
      written.push(filename);
    }

    manifest.cards[locale] = cards;
    console.log(`${locale}: ${Object.keys(cards).length} cards`);
  }

  // What production serves stays for one more deploy, so every link already
  // shared keeps an image. With the live manifest that is exactly its cards;
  // offline, what the committed manifest named and kept last time. Cards this
  // checkout generated but never deployed are not kept (they would only pile up).
  const served = live ? namedCards(live) : namedCards(committed, { withRetained: true });
  const previous = served.filter(file => !written.includes(file));

  // Every retained name is rewritten as a copy of the current card of its kind
  // (the brand card for the general and, while it is in preparation, the
  // economy cards), never left with retired copy or an old figure (FRESH-05),
  // and served with must-revalidate rather than as immutable (syncRetainedRoutes).
  for (const file of previous) {
    fs.copyFileSync(path.join(PUBLIC_DIR, standIn(file, manifest, economyIsPublished)), path.join(PUBLIC_DIR, file));
  }
  syncRetainedRoutes(previous);

  manifest.size = renderedSize;
  // Not read by the site: the names kept from the previous deploy, so an
  // offline build of this checkout still knows to keep them.
  manifest.retained = previous;
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const removed = pruneOrphans([...written, ...previous, ...LOCALES.map(locale => `og-image-${locale}.png`)]);
  console.log(`${written.length} cards written (${renderedSize?.width}×${renderedSize?.height}), ${previous.length} from the previous deploy kept`
    + ` as stand-ins (${live ? 'live manifest' : 'committed manifest'}), ${removed} orphaned files removed`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
