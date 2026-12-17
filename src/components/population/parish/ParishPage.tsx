'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { lisbonDate } from '@/lib/population/game';
import { siteTitle } from '@/lib/site-title';
import { ChevronDown, MapPinned } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { PageHero } from '@/components/PageHero';
import { Action } from '@/components/brand/Action';
import { Disclosure } from '@/components/viz/Disclosure';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { NoMargin, Register } from '@/components/instrument';
import { ParishLink } from '@/components/population/ParishLink';
import { ParishSearch } from '@/components/population/ParishSearch';
import { QualityBadge } from '@/components/population/QualityBadge';
import { ResponseCard } from '@/components/population/ResponseCard';
import { PopulationSectionNav } from '@/components/population/SectionNav';
import { CopyButton } from '@/components/population/data/CopyButton';
import { POPULATION_PUBLISHED, POPULATION_RELEASE, POPULATION_ROUTES } from '@/lib/config/population';
import { fetchMeta, fetchParish, fetchPlaces } from '@/lib/population/client';
import { parishCitation, SHORT_ATTRIBUTION } from '@/lib/population/cite';
import { formatCount } from '@/lib/population/format';
import { GUESS_RECIPES } from '@/lib/population/guess';
import { bandNote, collectiveNote, formatErrorPercent, formatErrorPoints, HONESTY, parishError, RECIPE_COPY, SIZE_BAND_COPY, type Locale } from '@/lib/population/labels';
import { breadcrumbJsonLd, jsonLd } from '@/lib/structured-data';
import { indexPlaces, NEARBY_KEY, normaliseParishCode, regionSlug, regionTitle, type Parish, type PlaceIndex } from '@/lib/population/places';
import { shareCardModel } from '@/lib/population/share-card';
import type { ParishRecord, PopulationMeta, SizeBand } from '@/types/population';
import { parishGroups } from './groups';
import { formatDay } from '../quality/copy';
import { GuessFirstCard } from './GuessFirst';
import { howToReadItems, type HowToReadInput } from './how-to-read';
import { parishHead, parishUrl, unknownHead, watchHead } from './head';
import { parishDescription, parishTitle } from './head-text';
import { inScope, isLongName, isUnion, municipalityPhrase, scopeSubject, THIS_PARISH, type Scope } from './place-words';
import { ShareTools } from './ShareTools';

/** What the page needs to know about the place: from the parish file's `place` (v1.0.3 on), else places.json. */
interface PagePlace {
  code: string;
  name: string;
  municipality: string;
  municipalityName: string;
  region: string;
  regionName: string;
  /** The parish's size band, by INE's residents (contract 2.0's replacement for the A/B/C grade). */
  sizeBand: SizeBand;
  level: 'parish' | 'municipality';
  censusPopulation: number;
  /** Private households, generated. */
  generatedHouseholds: number;
  /** Generated residents of collective quarters (v1.2 on; 0 before or where there are none). */
  collectiveResidents: number;
  publicationPopulation: number;
  /** The parish's error (person_srmse_median), from the parish file only (places.json does not carry it); null = not scored. */
  error: number | null;
  /** quality.csv's worst of the same 12 tables (worst_constraint_srmse); null = not scored. */
  worst: number | null;
}

type State =
  | { kind: 'loading' }
  | { kind: 'unknown'; code: string | null }
  | { kind: 'error'; code: string }
  | { kind: 'ready'; code: string; place: PagePlace; record: ParishRecord; meta: PopulationMeta; target: string | null; nearby: boolean };


const EYEBROW: Record<Locale, string> = { pt: 'População sintética · Censos 2021', en: 'Synthetic population · 2021 Census' };


/** The code from the address: in production the shell's params say "_", so the URL is the only source. */
function codeFromPath(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  const at = parts.indexOf('freguesia');
  try {
    return at >= 0 ? normaliseParishCode(decodeURIComponent(parts[at + 1] ?? '')) : null;
  } catch {
    return null;
  }
}

function fromIndex(parish: Parish, record: ParishRecord): PagePlace {
  // The band and the error are the parish file's: they are what its answers state.
  return { ...parish, sizeBand: record.size_band, error: record.person_srmse_median, worst: record.place?.worst_constraint_srmse ?? null, collectiveResidents: record.place?.collective_residents ?? 0 };
}

function fromRecord(record: ParishRecord): PagePlace | null {
  const place = record.place;
  if (!place) return null;
  return {
    code: record.code,
    name: place.name,
    municipality: place.municipality,
    municipalityName: place.municipality_name,
    region: place.region,
    regionName: place.region_name,
    sizeBand: record.size_band,
    level: place.level === 'p' ? 'parish' : 'municipality',
    censusPopulation: place.census_population,
    generatedHouseholds: place.generated_households,
    collectiveResidents: place.collective_residents ?? 0,
    publicationPopulation: place.publication_population,
    error: record.person_srmse_median,
    worst: place.worst_constraint_srmse ?? null,
  };
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function ParishPage({ locale }: { locale: Locale }) {
  const [state, setState] = useState<State>({ kind: 'loading' });

  const load = useCallback(async (code: string, target: string | null, nearby: boolean) => {
    setState({ kind: 'loading' });
    // The parish file alone draws the page; places.json (every parish) comes later, for the neighbours.
    const [meta, record] = await Promise.allSettled([fetchMeta(), fetchParish(code)]);
    if (record.status === 'rejected') {
      const missing = String((record.reason as Error)?.message ?? '').startsWith('404');
      setState(missing ? { kind: 'unknown', code } : { kind: 'error', code });
      return;
    }
    if (meta.status === 'rejected') { setState({ kind: 'error', code }); return; }
    let place = fromRecord(record.value);
    if (!place) {
      try {
        const found = indexPlaces(await fetchPlaces()).byCode.get(code);
        place = found ? fromIndex(found, record.value) : null;
      } catch {
        place = null;
      }
    }
    if (!place) { setState({ kind: 'error', code }); return; }
    setState({ kind: 'ready', code, place, record: record.value, meta: meta.value, target, nearby });
  }, []);

  useEffect(() => {
    const { pathname, search, hash } = window.location;
    const code = codeFromPath(pathname);
    if (!code) { setState({ kind: 'unknown', code: null }); return; }
    // One address per parish: the upper-case code with the trailing slash (the
    // language switch and shared links build on it). The host serves the
    // slashless and lower-case forms too; the address bar is corrected in place.
    const canonicalPath = pathname.replace(/\/freguesia\/[^/]*\/?$/, `/freguesia/${code}/`);
    if (canonicalPath !== pathname) {
      try { window.history.replaceState(window.history.state, '', `${canonicalPath}${search}${hash}`); } catch { /* the address is a convenience */ }
    }
    let target: string | null = null;
    try { target = hash ? decodeURIComponent(hash.slice(1)) : null; } catch { target = null; }
    let nearby = false;
    try {
      nearby = window.sessionStorage.getItem(NEARBY_KEY) === code;
      window.sessionStorage.removeItem(NEARBY_KEY);
    } catch { /* private mode */ }
    void load(code, target, nearby);
  }, [load]);

  // Head tags follow the state: the parish's own canonical, or noindex for a code that is not a parish.
  useEffect(() => {
    if (state.kind === 'ready') {
      const { place, code } = state;
      return watchHead(parishHead({
        locale,
        code,
        // Within 70 and 155 characters for every parish, union names included (SPV-01).
        title: parishTitle(place.name, place.municipalityName, locale),
        description: parishDescription({
          name: place.name,
          municipalityName: place.municipalityName,
          censusPopulation: place.censusPopulation,
          municipalityFigures: place.level === 'municipality',
          locale,
        }),
      }), code);
    }
    if (state.kind === 'unknown') {
      return watchHead(unknownHead(siteTitle(locale === 'pt' ? 'Freguesia não encontrada' : 'Parish not found')), state.code);
    }
    return undefined;
  }, [state, locale]);

  if (state.kind === 'ready') return <Ready {...state} locale={locale} />;

  const pt = locale === 'pt';
  if (state.kind === 'unknown') {
    return (
      <main id="main-content" tabIndex={-1}>
        <PopulationSectionNav current="parish" locale={locale} />
        <PageHero
          compact
          measure="wide"
          eyebrow={EYEBROW[locale]}
          title={pt ? 'Não encontrámos esta freguesia' : 'We could not find this parish'}
          lede={state.code
            ? (pt ? `O código ${state.code} não corresponde a nenhuma freguesia da carta administrativa de 2021. Procura-a pelo nome.` : `The code ${state.code} does not match any parish in the 2021 administrative map. Search for it by name.`)
            : (pt ? 'Este endereço não tem um código de freguesia válido. Procura-a pelo nome.' : 'This address does not carry a valid parish code. Search for it by name.')}
        />
        <div className="mx-auto w-full max-w-7xl px-4 py-10"><div className="max-w-5xl">
          <div className="flex flex-col gap-6 md:flex-row md:items-start">
            <EmptyStateMark />
            <div className="min-w-0 flex-1">
              <ParishSearch locale={locale} withLocation />
              <p className="mt-6 text-[15px] text-graphite">
                {pt ? 'Ou explora as freguesias no mapa.' : 'Or explore the parishes on the map.'}
              </p>
              <Action href={POPULATION_ROUTES.hub} locale={locale} variant="text" arrow>
                {pt ? 'Ver o mapa das freguesias' : 'See the parish map'}
              </Action>
            </div>
          </div>
        </div></div>
      </main>
    );
  }

  if (state.kind === 'error') {
    return (
      <main id="main-content" tabIndex={-1}>
        <PopulationSectionNav current="parish" locale={locale} />
        <PageHero
          compact
          measure="wide"
          eyebrow={EYEBROW[locale]}
          title={pt ? 'Não foi possível carregar esta freguesia' : 'This parish could not be loaded'}
          lede={pt ? 'Os dados não chegaram. Pode ser a ligação; tenta outra vez.' : 'The data did not arrive. It may be the connection; try again.'}
          actions={<Action onClick={() => void load(state.code, null, false)}>{pt ? 'Tentar de novo' : 'Try again'}</Action>}
        />
        <div className="min-h-[50vh]" />
      </main>
    );
  }

  return <Skeleton locale={locale} />;
}

/**
 * The page before its data: the section row, the hero and the first blocks at
 * their real heights, so nothing below moves when the parish arrives (and the
 * footer does not start in view and then jump down).
 */
function Skeleton({ locale }: { locale: Locale }) {
  const pt = locale === 'pt';
  const bar = 'bg-field motion-safe:animate-pulse';
  return (
    <main id="main-content" tabIndex={-1} aria-busy="true">
      <PopulationSectionNav current="parish" locale={locale} />
      <PageHero
        back={{ href: POPULATION_ROUTES.hub, label: pt ? 'População sintética' : 'Synthetic population', locale }}
        title={<span className="sr-only" role="status">{pt ? 'A carregar a freguesia…' : 'Loading the parish…'}</span>}
        lede={
          <span aria-hidden="true" className="block">
            <span className={`block h-10 w-3/5 md:h-14 ${bar}`} />
            <span className={`mt-4 block h-5 w-2/3 ${bar}`} />
          </span>
        }
        meta={
          <span aria-hidden="true" className="grid w-full gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
            <span className={`block h-12 ${bar}`} />
            <span className={`block h-[212px] ${bar}`} />
          </span>
        }
      />
      <div aria-hidden="true" className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8"><div className="max-w-5xl">
        <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
          <div className="hidden lg:block"><div className={`h-[520px] ${bar}`} /></div>
          <div className="flex min-w-0 flex-col gap-12">
            <div className={`h-12 lg:hidden ${bar}`} />
            {/* "Como ler" (closed at every width), then "Pessoas" and its first two cards, at their measured heights. */}
            <div className="h-[50px] border-y border-rule" />
            <div className="flex flex-col gap-5">
              <div className={`h-8 w-1/3 md:h-9 ${bar}`} />
              <div className="h-[800px] border-t border-ink sm:h-[600px]" />
              <div className="h-[860px] border-t border-ink sm:h-[470px]" />
            </div>
          </div>
        </div>
      </div></div>
    </main>
  );
}

function Ready({ code, place, record, meta, target, nearby, locale }: Extract<State, { kind: 'ready' }> & { locale: Locale }) {
  const pt = locale === 'pt';
  const [index, setIndex] = useState<PlaceIndex | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  /** The rail's current section: the last one whose top has scrolled past the header. */
  const [current, setCurrent] = useState<string | null>(null);
  const regionHeading = regionTitle(place.region, place.regionName, locale);
  const fallbackName = record.fallback?.name ?? null;
  const municipalityFigures = place.level === 'municipality' || record.status === 'fallback';
  const parishScope: Scope = { name: place.name, municipality: false };
  // A union's name already fills the h1; from the lede on, the page says "esta freguesia" (UXM2-17).
  const long = isLongName(place.name);
  const subject = long ? THIS_PARISH.subject[locale] : scopeSubject(parishScope, locale);
  const Subject = subject.charAt(0).toUpperCase() + subject.slice(1);
  const regionInline = pt && place.region !== 'azores' && place.region !== 'madeira'
    ? regionHeading.charAt(0).toLowerCase() + regionHeading.slice(1)
    : regionHeading;
  const url = parishUrl(locale, code);

  // Every parish (87 KB, for the neighbours list) only when that list comes near
  // the screen, not with the page (UXM2-21).
  useEffect(() => {
    let live = true;
    const target = document.getElementById('outras');
    const load = () => { fetchPlaces().then(data => { if (live) setIndex(indexPlaces(data)); }).catch(() => undefined); };
    if (!target || typeof IntersectionObserver === 'undefined') { load(); return () => { live = false; }; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load(); }
    }, { rootMargin: '800px 0px' });
    observer.observe(target);
    return () => { live = false; observer.disconnect(); };
  }, []);

  // A shared link to one answer (#vivem-sozinhas, from /populacao/v/…/q/…):
  // the page drew after the browser looked for the anchor, so bring the card
  // into view, put focus on its heading and mark it for a moment.
  useEffect(() => {
    if (!target) return;
    let timer = 0;
    const frame = window.requestAnimationFrame(() => {
      const element = document.getElementById(target);
      if (!element) return;
      element.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
      const heading = element.matches('h2, h3') ? element : element.querySelector<HTMLElement>('h2, h3');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        (heading as HTMLElement).focus({ preventScroll: true });
      }
      setHighlight(target);
      timer = window.setTimeout(() => setHighlight(null), 2600);
    });
    return () => { window.cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, [target]);

  // Which section is in view, for the rail's marker (aria-current).
  useEffect(() => {
    const targets = [...document.querySelectorAll<HTMLElement>('[data-rail]')];
    if (targets.length === 0) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      let found: string | null = null;
      for (const target of targets) {
        if (target.getBoundingClientRect().top <= 140) found = `#${target.id}`;
      }
      setCurrent(found);
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const neighbours = useMemo(
    () => (index
      ? index.parishes.filter(other => other.municipality === place.municipality && other.code !== place.code).sort((a, b) => a.name.localeCompare(b.name, 'pt'))
      : null),
    [index, place],
  );
  const shareModel = useMemo(() => shareCardModel({
    record, recipes: meta.recipes, name: place.name, municipalityName: place.municipalityName, regionName: place.regionName, region: place.region, locale, url,
    censusPopulation: place.censusPopulation, sizeBand: place.sizeBand,
  }), [record, meta, place, locale, url]);

  const regionHref = POPULATION_ROUTES.region(regionSlug(place.regionName));
  const order = meta.recipe_order;
  const groups = parishGroups(order, record, meta.recipes);

  // The band's note is the release's own (metadata quality_schema), shown verbatim; the
  // error sits beside the band's median, with the run-to-run spread that keeps it from
  // ranking parishes (one run, DECISIONS §26-§27).
  const note = bandNote(meta.size_bands, place.sizeBand, locale);
  const error = parishError(place.error, place.sizeBand, meta.size_bands, locale);
  const spread = meta.size_bands?.[place.sizeBand]?.run_to_run_spread;
  const publication = municipalityFigures
    ? (pt
      ? `Os números desta página são valores do concelho de ${fallbackName ?? place.municipalityName}, que inclui esta freguesia: os da própria freguesia não atingem a qualidade necessária para publicar.`
      : `The figures on this page are those of ${fallbackName ?? place.municipalityName} municipality, which includes this parish: the parish's own figures do not reach the quality needed to publish.`)
    : (pt ? 'todas com os números da própria freguesia.' : 'all with the parish’s own figures.');

  // The rail names each card by its own title, so the two read the same (UXD2-11).
  const toc = [
    ...groups.flatMap(group => [
      { href: `#${group.id}`, label: group.title[locale], group: true },
      ...group.recipes.map(recipe => ({ href: `#${RECIPE_COPY[recipe].anchor}`, label: RECIPE_COPY[recipe].short[locale] })),
    ]),
    { href: '#partilhar', label: pt ? 'Partilhar' : 'Share', after: true },
    { href: '#citar', label: pt ? 'Como citar' : 'How to cite' },
    { href: '#outras', label: pt ? 'Outras freguesias' : 'Other parishes' },
  ] as Array<{ href: string; label: string; group?: boolean; after?: boolean }>;

  // 44px rows on phones and on any touch screen (UXM2-09); the desktop rail, under a mouse, keeps 36px so it stays short.
  const renderToc = (className = '', marker = false) => (
    <ol className={`flex flex-col text-sm ${className}`}>
      {toc.map(item => {
        const here = marker && current === item.href;
        return (
          <li key={item.href} className={item.after ? 'mt-5' : ''}>
            <a
              href={item.href}
              aria-current={here ? 'location' : undefined}
              className={`flex min-h-11 items-center border-l-2 px-2 py-1.5 leading-snug lg:pointer-fine:min-h-9 transition-colors duration-150 hover:bg-field hover:text-ink ${here ? 'border-ink font-semibold text-ink' : 'border-transparent'} ${item.group ? 'mt-2 text-[12px] text-graphite' : 'text-ink'}`}
            >
              {item.label}
            </a>
          </li>
        );
      })}
    </ol>
  );

  const where = (scope: Scope) => (long && !scope.municipality ? THIS_PARISH.in[locale] : inScope(scope, locale));
  // Under 500 residents (the band, by INE's count), said once, under the band: a card's
  // percentages are of its own group (people aged 65+, those who live alone), not of the
  // parish's residents, and no release publishes that group's size (POP3-ACC-02, PRO3-01).
  const small = place.sizeBand === 'lt_500';
  const subsetNote = small
    ? (pt
      ? 'Cada pergunta conta só o seu grupo (por exemplo, quem vive sozinho), que pode ser de poucas pessoas: uma percentagem pode assentar em uma ou duas.'
      : 'Each question counts only its own group (for example, those who live alone), which can be a handful of people: a percentage can rest on one or two.')
    : null;
  // Every card names its place, so a shared link or a screenshot of one card still says
  // where the figures are from (PRO3-V01); a small parish adds INE's count of residents.
  const placeLine = [
    `${place.name} (${code})`,
    municipalityPhrase(place.municipalityName, locale),
    small ? (pt ? `${formatCount(place.censusPopulation, locale)} residentes (INE)` : `${formatCount(place.censusPopulation, locale)} residents (INE)`) : null,
  ].filter(Boolean).join(' · ');
  // The page shows the current release, so a citation says when it was read (PRO2-10).
  const citation = parishCitation({ name: place.name, code, url, accessed: formatDay(lisbonDate(new Date()), locale), locale });
  // Population › region › parish (SP-10). The shell is one page for every
  // parish, so the breadcrumb is rendered here, once the place is known.
  const breadcrumbs = jsonLd(breadcrumbJsonLd(locale, [
    { name: pt ? 'População' : 'Population', path: POPULATION_ROUTES.hub },
    { name: place.regionName, path: regionHref },
    { name: place.name },
  ]));

  // The parish's facts, stated once, as the hero's register (its size band with the
  // release's note, its error beside its band's, the release, how many answers and
  // whose figures).
  const answered = groups.reduce((sum, group) => sum + group.recipes.filter(recipe => record.responses[recipe]?.decision !== 'refuse').length, 0);
  const asked = groups.reduce((sum, group) => sum + group.recipes.length, 0);
  const facts = [
    {
      label: pt ? 'Residentes' : 'Residents',
      value: <><b className="fig text-[17px]">{formatCount(place.censusPopulation, locale)}</b> <span className="font-normal">{pt ? 'pelo INE, Censos 2021' : 'counted by INE, 2021 Census'}</span></>,
    },
    {
      label: pt ? 'Agregados' : 'Households',
      value: <><b className="fig text-[17px]">{formatCount(place.generatedHouseholds, locale)}</b> <span className="font-normal">{pt ? 'privados, gerados' : 'private, generated'}{place.collectiveResidents > 0 ? (pt ? `, e ${formatCount(place.collectiveResidents, locale)} ${place.collectiveResidents === 1 ? 'residente' : 'residentes'} em alojamentos coletivos` : `, and ${formatCount(place.collectiveResidents, locale)} ${place.collectiveResidents === 1 ? 'resident' : 'residents'} of collective quarters`) : ''}</span></>,
    },
    {
      label: pt ? 'Dimensão' : 'Size',
      value: (
        <>
          <b className="text-[17px]">{SIZE_BAND_COPY[place.sizeBand].label[locale]}.</b>{' '}
          {/* What the band means, in the release's own words (metadata quality_schema, read
              verbatim; from v1.1 the notes no longer repeat the band, DECISIONS §28), on screen
              rather than in a tooltip (CL3-05). */}
          <span className="font-normal">{note}{subsetNote && `${note ? ' ' : ''}${subsetNote}`}</span>{' '}
          <Link href={`${POPULATION_ROUTES.quality}#dimensao`} locale={locale} className="font-normal text-ink underline decoration-scale underline-offset-4 hover:decoration-ink">
            {pt ? 'As quatro dimensões' : 'The four sizes'}
          </Link>
        </>
      ),
    },
    {
      label: pt ? 'Erro típico' : 'Typical error',
      value: error ? (
        <>
          {/* A share of an average cell, as the release's notes write it (DECISIONS §28). */}
          <b className="fig text-[17px]">{error.value}</b>{' '}
          <span className="font-normal">
            {pt
              ? 'de uma célula média: a mediana dos erros nas 12 tabelas de pessoas do INE a que o modelo foi ajustado.'
              : 'of an average cell: the median of the errors on the 12 INE person tables the model was fitted to.'}
            {/* A median of 0,0% says at least half of the tables match, not all (launch item 27). */}
            {error.value.startsWith('0') && error.value.replace(/[^1-9]/g, '') === '' && place.worst != null && (place.worst > 0
              ? (pt
                ? ` Pelo menos metade delas ficou igual ou quase igual à do INE, não todas. Na que ficou mais longe, o erro é de ${formatErrorPercent(place.worst, locale)}.`
                : ` At least half of them came out equal or almost equal to INE’s, not all. On the one furthest off, the error is ${formatErrorPercent(place.worst, locale)}.`)
              : (pt ? ' Aqui, as 12 ficaram iguais às do INE.' : ' Here all 12 came out equal to INE’s.'))}
            {error.typical && (pt ? ` Mediana desta dimensão: ${error.typical}.` : ` Median for this size: ${error.typical}.`)}
            {spread && (pt
              ? ` Num teste com uma configuração anterior do modelo, treiná-lo de novo mudou o erro de uma freguesia desta dimensão em cerca de ${formatErrorPoints(spread.median, locale)} (${formatCount(spread.parishes, locale)} freguesias de teste): não serve para ordenar freguesias.`
              : ` In a test with an earlier configuration of the model, training it again moved the error of a parish of this size by about ${formatErrorPoints(spread.median, locale)} (${formatCount(spread.parishes, locale)} test parishes): it cannot rank parishes.`)}
          </span>
        </>
      ) : (
        <span className="font-normal">{pt ? 'Sem avaliação nesta versão.' : 'Not scored in this release.'}</span>
      ),
    },
    {
      label: pt ? 'Versão' : 'Release',
      // The release's own date; GitHub's upload day is on /dados (FR3-09).
      value: <span className="font-normal">{pt ? `v${POPULATION_RELEASE}, datada de ${formatDay(POPULATION_PUBLISHED, locale)}` : `v${POPULATION_RELEASE}, dated ${formatDay(POPULATION_PUBLISHED, locale)}`}</span>,
    },
    {
      label: pt ? 'Respostas' : 'Answers',
      value: (
        <>
          <b className="fig text-[17px]">{answered === asked ? asked : `${answered}/${asked}`}</b>{municipalityFigures ? ' ' : ', '}
          {municipalityFigures && (
            <><QualityBadge kind="municipality" locale={locale} label={pt ? `Valores do concelho de ${fallbackName ?? place.municipalityName}` : `${fallbackName ?? place.municipalityName} municipality figures`} />{' '}</>
          )}
          <span className="font-normal">{publication}</span>{' '}
          <a href="#citar" className="font-normal text-ink underline decoration-scale underline-offset-4 hover:decoration-ink">{pt ? 'Como citar' : 'How to cite'}</a>
        </>
      ),
    },
  ];

  return (
    <main id="main-content" tabIndex={-1}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbs }} />
      <PopulationSectionNav current="parish" locale={locale} />
      {/* The parish's name is the title; the page states its place, the sign of a
          single run with the honesty line, and the parish's facts as a register. */}
      <PageHero
        compact={long}
        back={{ href: regionHref, label: regionHeading, locale }}
        title={place.name}
        lede={pt
          ? `Freguesia do ${municipalityPhrase(place.municipalityName, locale)}. Código ${code}.`
          : `A parish in ${place.municipalityName} municipality. Code ${code}.`}
        meta={
          <div className="grid w-full gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
            {/* One model run, so no margin: the sign and the caveat come before the first figure. */}
            <p className="flex max-w-xl flex-col gap-1 border-t border-rule pt-3 text-[15px] leading-[22px] text-ink lg:self-start">
              <NoMargin locale={locale} />
              <span>{HONESTY.synthetic[locale]}</span>
              {nearby && (
                <span className="mt-2 font-semibold">
                  {pt ? 'Freguesia mais próxima da tua localização (calculada no teu dispositivo).' : 'The parish nearest your location (worked out on your device).'}
                </span>
              )}
            </p>
            <Register title={pt ? 'Ficha desta freguesia' : 'This parish on file'} items={facts} className="text-ink" />
          </div>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8"><div className="max-w-5xl">
        <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
          <nav aria-label={pt ? 'Nesta página' : 'On this page'} className="hidden lg:block">
            {/* Pulled left by the links' rule and padding, so the rail's text lines up with the hero's (UXD2-14). */}
            <div className="sticky top-24 -ml-2.5">
              <p className="mb-1 px-2.5 text-[12px] font-semibold text-graphite">{pt ? 'Nesta página' : 'On this page'}</p>
              {renderToc('', true)}
            </div>
          </nav>

          <div className="flex min-w-0 flex-col gap-12">
            <Disclosure
              className="border-y border-rule lg:hidden"
              summaryClassName="w-full py-0.5"
              summary={pt ? 'Nesta página' : 'On this page'}
            >
              {renderToc('-ml-2.5 pb-3')}
            </Disclosure>

            <HowToRead
              place={{ sizeBand: place.sizeBand, municipalityName: place.municipalityName, error: place.error }}
              record={record}
              meta={meta}
              locale={locale}
              fallbackName={fallbackName}
              municipalityFigures={municipalityFigures}
              union={isUnion(place.name)}
            />

            {groups.map(group => (
              <section key={group.id} aria-labelledby={group.id} className="flex flex-col gap-5">
                <h2 id={group.id} data-rail className="text-[26px] leading-7 text-ink md:text-[28px] md:leading-8">
                  {group.title[locale]}
                </h2>
                {group.lede && <p className="-mt-2 max-w-3xl leading-relaxed text-graphite">{group.lede[locale]}</p>}
                {group.recipes.map(recipe => {
                  // parishGroups keeps only the questions this record answers, so the response is there.
                  const response = record.responses[recipe]!;
                  const scope: Scope = response.decision === 'fallback'
                    ? { name: fallbackName ?? place.municipalityName, municipality: true }
                    : parishScope;
                  const anchor = RECIPE_COPY[recipe].anchor;
                  // Census facts on residents of collective quarters, where they are 3% or more of the parish.
                  const noteText = collectiveNote(recipe, place.collectiveResidents, place.publicationPopulation, locale);
                  const note = noteText ? (
                    <>
                      {noteText}{' '}
                      <Link href={`${POPULATION_ROUTES.quality}#limitacoes`} locale={locale} className="underline underline-offset-4">
                        {pt ? 'Limitações' : 'Limitations'}
                      </Link>
                    </>
                  ) : undefined;
                  return GUESS_RECIPES.includes(recipe) ? (
                    <GuessFirstCard
                      key={recipe}
                      recipeName={recipe}
                      recipe={meta.recipes[recipe]}
                      record={response}
                      locale={locale}
                      placeName={place.name}
                      fallbackName={fallbackName}
                      where={where(scope)}
                      initiallyRevealed={target === anchor}
                      highlight={highlight === anchor}
                      place={placeLine}
                      note={note}
                    />
                  ) : (
                    <ResponseCard
                      key={recipe}
                      recipeName={recipe}
                      recipe={meta.recipes[recipe]}
                      record={response}
                      locale={locale}
                      placeName={place.name}
                      fallbackName={fallbackName}
                      // Employment is drawn as 100 dots here, once (the page has no separate "Se fosse 100" block).
                      highlight={highlight === anchor}
                      place={placeLine}
                      note={note}
                    />
                  );
                })}
              </section>
            ))}

            <section id="partilhar" data-rail aria-labelledby="partilhar-title">
              <h2 id="partilhar-title" className="border-b border-ink pb-2 text-[26px] leading-7 text-ink md:text-[28px] md:leading-8">
                {pt ? 'Partilhar' : 'Share'}
              </h2>
              <div className="mt-4">
                <ShareTools model={shareModel} url={url} title={place.name} locale={locale} />
              </div>
            </section>

            <section id="citar" data-rail aria-labelledby="citar-title">
              <h2 id="citar-title" className="text-[26px] leading-7 text-ink md:text-[28px] md:leading-8">
                {pt ? 'Como citar' : 'How to cite'}
              </h2>
              <div className="mt-3">
                <Register
                  className="text-[14px]"
                  items={[
                    { label: pt ? 'Citar como' : 'Cite as', value: <span className="break-words font-normal">{citation}</span> },
                    { label: pt ? 'Freguesia' : 'Parish', value: <span className="font-normal">{place.name} <span className="font-mono text-[13px]">({code})</span>, CAOP 2021</span> },
                    {
                      label: pt ? 'Versão' : 'Release',
                      // The release's own date; GitHub's upload day is on /dados (FR3-09).
                      value: <span className="font-normal">{pt
                        ? `População sintética v${POPULATION_RELEASE}, datada de ${formatDay(POPULATION_PUBLISHED, locale)}`
                        : `Synthetic population v${POPULATION_RELEASE}, dated ${formatDay(POPULATION_PUBLISHED, locale)}`}</span>,
                    },
                    {
                      label: pt ? 'Licença' : 'Licence',
                      value: (
                        <span className="font-normal">
                          <a href={pt ? 'https://creativecommons.org/licenses/by-nc/4.0/deed.pt' : 'https://creativecommons.org/licenses/by-nc/4.0/'} className="tap-target font-semibold text-ink underline underline-offset-4">CC BY-NC 4.0</a>
                          {pt ? ' (população sintética); dados do INE: CC BY 4.0' : ' (synthetic population); INE data: CC BY 4.0'}
                        </span>
                      ),
                    },
                    { label: pt ? 'Atribuição' : 'Attribution', value: <span className="font-normal">{SHORT_ATTRIBUTION[locale]}</span> },
                  ]}
                />
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <CopyButton text={citation} label={pt ? 'Copiar citação' : 'Copy citation'} locale={locale} />
                  <Link href={`${POPULATION_ROUTES.data}#citar`} locale={locale} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4">
                    {pt ? 'Atribuição completa e ficheiros' : 'Full attribution and files'}
                  </Link>
                </div>
                <p className="mt-3 text-[12.5px] text-graphite">
                  {pt
                    ? 'Cada resposta tem também o seu link permanente, com a versão: «Copiar link», no fundo de cada cartão.'
                    : 'Each answer also has its own permanent link, with the release: “Copy link”, at the foot of each card.'}
                </p>
              </div>
            </section>

            <section id="outras" data-rail aria-labelledby="outras-title">
              <h2 id="outras-title" className="border-b border-ink pb-2 text-[26px] leading-7 text-ink md:text-[28px] md:leading-8">
                {pt ? `Outras freguesias do ${municipalityPhrase(place.municipalityName, locale)}` : `Other parishes in ${place.municipalityName} municipality`}
              </h2>
              {neighbours === null ? (
                <div aria-hidden="true" className="mt-4 h-24 bg-field motion-safe:animate-pulse" />
              ) : neighbours.length > 0 ? (
                <ul className="mt-4 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                  {neighbours.map(other => (
                    <li key={other.code} className="border-b border-grid">
                      <ParishLink code={other.code} locale={locale} className="flex min-h-11 items-center py-2 text-[15px] text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                        {other.name}
                      </ParishLink>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[15px] text-graphite">
                  {pt ? `${Subject} é a única freguesia do concelho.` : `${Subject} is the only parish in the municipality.`}
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1">
                <Action href={regionHref} locale={locale} variant="text" arrow>
                  {/* "distrito de Braga" mid-sentence, but "Região Autónoma dos Açores" keeps its capitals (POP3-ACC-V01). */}
                  {pt ? `Freguesias: ${regionInline}` : `Parishes: ${regionHeading}`}
                </Action>
                <Link href={POPULATION_ROUTES.hub} locale={locale} className="inline-flex min-h-12 items-center gap-1.5 text-[15px] font-semibold text-ink underline-offset-4 hover:underline">
                  <MapPinned aria-hidden="true" className="h-4 w-4" />
                  {pt ? 'Ver no mapa' : 'See on the map'}
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div></div>
    </main>
  );
}

/**
 * "Como ler esta página", as a disclosure, closed at every width: the hero
 * already carries the size band and the honesty line, so the first answer is what
 * follows it (UXD2-25). Its own <details> only because the summary holds the
 * section's h2, which Disclosure's label span cannot; the look is the same
 * (left chevron, 44px row, sentence case, UXD2-26).
 */
function HowToRead(props: HowToReadInput & { union: boolean }) {
  const { locale, union } = props;
  const pt = locale === 'pt';
  const items = howToReadItems(props);
  return (
    <details className="group border-y border-rule">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-1.5 py-2.5 [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-ink transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
        <h2 id="ler-title" className="text-[17px] font-semibold text-ink">{pt ? 'Como ler esta página' : 'How to read this page'}</h2>
      </summary>
      <div className="border-t border-grid pb-5 pt-4">
        <dl className="grid gap-x-8 gap-y-3 md:grid-cols-2">
          {items.map(item => (
            <div key={item.term}>
              <dt className="text-sm font-semibold text-ink">{item.term}</dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-graphite">{item.body}</dd>
            </div>
          ))}
          {union && (
            <div>
              <dt className="text-sm font-semibold text-ink">{pt ? 'Uma união de freguesias de 2021' : 'A 2021 union of parishes'}</dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-graphite">
                {pt
                  ? 'Esta é a freguesia tal como existia nos Censos 2021 (CAOP 2021). A Lei n.º 25-A/2025 desagregou 135 uniões em 302 freguesias, com efeito a partir das eleições autárquicas de outubro de 2025; se esta foi uma delas, os números referem-se à união de 2021.'
                  : 'This is the parish as it stood in the 2021 Census (CAOP 2021). Law 25-A/2025 split 135 unions into 302 parishes, effective from the October 2025 local elections; if this was one of them, the figures refer to the 2021 union.'}
              </dd>
            </div>
          )}
        </dl>
        <p className="mt-4 flex flex-wrap gap-x-6 text-sm">
          <Link href={POPULATION_ROUTES.quality} locale={locale} className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">
            {pt ? 'Como medimos a qualidade' : 'How quality is measured'}
          </Link>
          <Link href={`${POPULATION_ROUTES.quality}#glossario`} locale={locale} className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">
            {pt ? 'O que quer dizer cada termo' : 'What each term means'}
          </Link>
          <Link href={POPULATION_ROUTES.explainer} locale={locale} className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">
            {pt ? 'Um exemplo com 100 pessoas inventadas' : 'An example with 100 invented people'}
          </Link>
        </p>
      </div>
    </details>
  );
}
