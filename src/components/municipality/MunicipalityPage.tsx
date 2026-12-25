'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { Action } from '@/components/brand/Action';
import { ChannelHead, Register } from '@/components/instrument';
import { PageHero } from '@/components/PageHero';
import { unknownHead, watchHead, type HeadSpec } from '@/components/population/parish/head';
import { formatElectionShortDate } from '@/lib/election-display';
import { fetchMunicipalitiesEstimate, fetchMunicipality } from '@/lib/municipalities/client';
import { addedUpLine, beyondPeople, chances, chartParties, headText, historyTitle, municipalityLede, municipalityTitle, parishesTitle, ranked, type Lang } from '@/lib/municipalities/copy';
import { districtTitle, inPlace, listedName } from '@/lib/municipalities/in-place';
import { cameFirst, shareIn } from '@/lib/municipalities/lists';
import { MUNICIPALITIES_DATA, MUNICIPALITIES_HUB, municipalitiesMethodHref, municipalityHref, slugFromPath } from '@/lib/municipalities/routes';
import type { MunicipalitiesEstimate, MunicipalityFile, MunicipalityIndex } from '@/lib/municipalities/types';
import { formatCount } from '@/lib/population/format';
import { siteTitle } from '@/lib/site-title';
import { EstimateTable, type EstimateRow } from './EstimateTable';
import { HistoryChart, type HistoryLine } from './HistoryChart';
import { MunicipalitySearch } from './MunicipalitySearch';
import { ParishVotes } from './ParishVotes';

const SITE = 'https://estimador.pt';

/** What every municipality's page shares: read on the server, so the page asks for the place's file and the estimate only. */
export type CountryFacts = Pick<MunicipalityIndex, 'elections' | 'lists' | 'country' | 'first'>;

type State =
  | { kind: 'loading' }
  | { kind: 'unknown' }
  | { kind: 'error'; slug: string }
  | { kind: 'ready'; slug: string; file: MunicipalityFile; estimate: MunicipalitiesEstimate | null };

/** The estimate's rows: the three largest and every party from this share (in tenths of a point) up. */
const SHOWN_FROM = 25;

export function MunicipalityPage({ locale, facts, nav }: { locale: Lang; facts: CountryFacts; /** The nowcast's tab row, which the server draws. */ nav: ReactNode }) {
  const pt = locale === 'pt';
  const [state, setState] = useState<State>({ kind: 'loading' });

  const load = useCallback(async (slug: string) => {
    setState({ kind: 'loading' });
    // The place's results draw a page without the estimate; the estimate alone draws nothing.
    const [file, estimate] = await Promise.allSettled([fetchMunicipality(slug), fetchMunicipalitiesEstimate()]);
    if (file.status === 'rejected') {
      setState(String((file.reason as Error)?.message ?? '').startsWith('404') ? { kind: 'unknown' } : { kind: 'error', slug });
      return;
    }
    setState({ kind: 'ready', slug, file: file.value, estimate: estimate.status === 'fulfilled' ? estimate.value : null });
  }, []);

  useEffect(() => {
    const { pathname, search, hash } = window.location;
    const slug = slugFromPath(pathname);
    if (!slug) { setState({ kind: 'unknown' }); return; }
    const canonical = municipalityHref(slug, locale);
    if (canonical !== pathname) {
      try { window.history.replaceState(window.history.state, '', `${canonical}${search}${hash}`); } catch { /* the address is a convenience */ }
    }
    void load(slug);
  }, [load, locale]);

  // The shell's static HTML names no place: the title, description, canonical and alternates are set here.
  useEffect(() => {
    if (state.kind === 'ready') {
      const { slug, file } = state;
      const text = headText(file, locale);
      const url = (language: Lang) => `${SITE}${municipalityHref(slug, language)}`;
      const spec: HeadSpec = {
        title: siteTitle(text.title),
        description: text.description,
        canonical: url(locale),
        alternates: [{ hreflang: 'pt', href: url('pt') }, { hreflang: 'en', href: url('en') }, { hreflang: 'x-default', href: url('pt') }],
        robots: 'index, follow',
      };
      return watchHead(spec, null, pathname => slugFromPath(pathname) === slug);
    }
    if (state.kind === 'unknown') {
      return watchHead(unknownHead(siteTitle(pt ? 'Concelho não encontrado' : 'Municipality not found')), null, pathname => pathname.includes('/eleicoes/concelho/'));
    }
    return undefined;
  }, [state, locale, pt]);

  // A link to a section (#freguesias) arrives before the section is drawn.
  useEffect(() => {
    if (state.kind !== 'ready' || !window.location.hash) return;
    const frame = window.requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'start' }));
    return () => window.cancelAnimationFrame(frame);
  }, [state]);

  if (state.kind === 'ready') return <Ready {...state} facts={facts} locale={locale} nav={nav} />;

  const back = { href: MUNICIPALITIES_HUB, label: pt ? 'Concelhos' : 'Municipalities', locale };
  if (state.kind === 'loading') {
    const bar = 'bg-field motion-safe:animate-pulse';
    return (
      <main id="main-content" tabIndex={-1} aria-busy="true">
        {nav}
        <PageHero
          compact
          back={back}
          title={<span className="sr-only" role="status">{pt ? 'A carregar o concelho…' : 'Loading the municipality…'}</span>}
          lede={<span aria-hidden="true" className="block"><span className={`block h-10 w-4/5 md:h-12 ${bar}`} /><span className={`mt-4 block h-5 w-full ${bar}`} /><span className={`mt-2 block h-5 w-2/3 ${bar}`} /></span>}
        />
        <div aria-hidden="true" className="mx-auto min-h-[70rem] w-full max-w-7xl px-4 py-4"><div className={`h-80 max-w-3xl ${bar}`} /></div>
      </main>
    );
  }
  const unknown = state.kind === 'unknown';
  return (
    <main id="main-content" tabIndex={-1}>
      {nav}
      <PageHero
        compact
        back={back}
        title={unknown ? (pt ? 'Concelho não encontrado' : 'Municipality not found') : (pt ? 'Não foi possível carregar este concelho' : 'Could not load this municipality')}
        lede={unknown ? (pt ? 'Este endereço não corresponde a nenhum dos 308 concelhos. Procura pelo nome.' : 'This address does not match any of the 308 municipalities. Search by name.') : (pt ? 'Houve um problema ao obter os dados. Tenta outra vez.' : 'The data failed to load. Try again.')}
        actions={state.kind === 'error' ? <Action onClick={() => void load(state.slug)}>{pt ? 'Tentar outra vez' : 'Try again'}</Action> : undefined}
      />
      <div className="mx-auto flex min-h-[50vh] w-full max-w-7xl flex-col gap-6 px-4 py-6 md:flex-row md:items-start">
        {unknown && <><EmptyStateMark /><MunicipalitySearch locale={locale} className="w-full max-w-xl" /></>}
      </div>
    </main>
  );
}

function Ready({ file, estimate, facts, locale, nav }: Extract<State, { kind: 'ready' }> & { facts: CountryFacts; locale: Lang; nav: ReactNode }) {
  const pt = locale === 'pt';
  const { lists } = facts;
  const years = Object.keys(file.history).sort();
  const last = years.at(-1)!;
  const now = file.history[last];
  const lastShare = (party: string) => shareIn(file, lists, party, last) ?? 0;
  const place = estimate?.places[file.code];
  const race = place ? chances(place, file.other?.name) : [];

  const rows: EstimateRow[] = !estimate || !place ? [] : estimate.lists
    .map((id, k) => ({
      party: id === 'OTH' ? file.other?.name ?? '' : id,
      share: place.share[k] / 10,
      low: place.low[k] / 10,
      high: place.high[k] / 10,
      before: lastShare(id === 'OTH' ? file.other?.name ?? '' : id) / 10,
      first: place.first[id] ?? 0,
    }))
    .filter(r => r.party !== '')
    .sort((a, b) => b.share - a.share || b.first - a.first)
    .filter((r, i) => i < 3 || r.share * 10 >= SHOWN_FROM);

  const dates = years.map(y => [y, facts.elections[y]] as [string, string]);
  const lines: HistoryLine[] = chartParties(file, lists).map(party => {
    const k = lists.indexOf(party);
    // A party with no vote at all that year did not exist yet, or did not stand.
    const value = (share: number | null) => (share ? share / 10 : null);
    return {
      party,
      here: years.map(y => value(shareIn(file, lists, party, y))),
      country: k < 0 ? null : years.map(y => value(facts.country[y][k])),
    };
  });
  const added = addedUpLine(file, lists, locale);

  const { turnout } = file;
  const extra = Math.round(turnout.extra * 100);
  const beyond = beyondPeople(file.beyond_people, locale);
  const columns = [...new Set([...ranked(file, lists, last).slice(0, 3), ...file.parishes.flatMap(p => cameFirst(p[4]))])].slice(0, 4);
  const date = (iso: string) => formatElectionShortDate(iso, locale);

  const register = [
    {
      label: pt ? 'Votaram' : 'Voted',
      value: pt
        ? `${formatCount(now.votes, 'pt')} pessoas, o equivalente a ${Math.round(turnout.residents * 100)} por cada 100 cidadãos adultos residentes`
        : `${formatCount(now.votes, 'en')} people, equal to ${Math.round(turnout.residents * 100)} for every 100 adult citizens living here`,
    },
    {
      label: pt ? 'Participação oficial' : 'Official turnout',
      value: `${Math.round(turnout.roll * 100)}% ${pt ? 'dos inscritos' : 'of those registered'}${Math.abs(extra) < 3 ? '' : pt
        ? `. Há ${extra > 0 ? 'mais' : 'menos'} ${Math.abs(extra)}% de nomes no caderno eleitoral do que cidadãos adultos residentes`
        : `. There are ${Math.abs(extra)}% ${extra > 0 ? 'more' : 'fewer'} names on the electoral roll than adult citizens living here`}`,
    },
    {
      label: pt ? 'Face ao esperado' : 'Against expectations',
      value: beyond
        ? `${beyond} ${pt ? 'do que a população faria prever' : 'what its population suggests'}`
        : (pt ? 'perto do esperado para esta população' : 'close to what the local population suggests'),
    },
    {
      label: pt ? 'População parecida' : 'Similar population',
      value: file.alike.map(([name, slug, district], i) => (
        <span key={slug}>{i > 0 && (i === file.alike.length - 1 ? (pt ? ' e ' : ' and ') : ', ')}<a href={municipalityHref(slug, locale)} className="underline decoration-scale underline-offset-4 hover:decoration-ink">{listedName(name, district, locale)}</a></span>
      )),
    },
  ];

  return (
    <main id="main-content" tabIndex={-1}>
      {nav}
      <PageHero
        compact
        back={{ href: MUNICIPALITIES_HUB, label: pt ? 'Concelhos' : 'Municipalities', locale }}
        eyebrow={districtTitle(file.code, file.district, locale)}
        title={race.length > 0 ? municipalityTitle(file, race, locale) : file.name}
        lede={municipalityLede(race, { year: last, first: now.first, share: lastShare(cameFirst(now.first)[0]) }, locale)}
        meta={estimate ? <span>{pt ? `Estimativa de ${date(estimate.run.as_of)}, com sondagens até ${date(estimate.run.last_poll)}. Sem eleições marcadas.` : `Model estimate from ${date(estimate.run.as_of)}, with polls up to ${date(estimate.run.last_poll)}. No election called.`}</span> : undefined}
      />
      <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-1">
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex min-w-0 flex-col gap-10">
            {rows.length > 0 && (
              <section aria-label={pt ? 'Estimativa' : 'Estimate'}>
                <EstimateTable rows={rows} year={last} locale={locale} />
              </section>
            )}
            <section aria-labelledby="desde">
              <ChannelHead id="desde" title={historyTitle(Object.fromEntries(years.map(y => [y, file.history[y].first])), facts.first, locale)} />
              <p className="mt-1 text-sm leading-5 text-graphite">
                {pt ? 'Percentagem de votos em cada eleição legislativa. A tracejado está o resultado nacional. PSD e CDS aparecem somados como AD.' : 'Vote share at each parliamentary election. The dashed line shows the national result. PSD and CDS are combined as AD.'}
                {added && ` ${added}`}
              </p>
              <div className="mt-2"><HistoryChart lines={lines} dates={dates} name={inPlace(file.name, file.district, locale)} locale={locale} /></div>
            </section>
          </div>
          <div className="flex min-w-0 flex-col gap-10">
            <section aria-label={pt ? `${file.name} em ${last}` : `${file.name} in ${last}`}>
              <Register title={pt ? `${file.name} em ${last}` : `${file.name} in ${last}`} items={register} />
            </section>
            {file.parishes.length > 1 && (
              <section aria-labelledby="freguesias">
                <ChannelHead id="freguesias" title={parishesTitle(file.parishes, locale)} />
                <div className="mt-2"><ParishVotes file={file} parties={columns} lists={lists} locale={locale} year={last} /></div>
              </section>
            )}
          </div>
        </div>
        <p className="mt-10 max-w-[84ch] text-xs leading-[19px] text-graphite">
          {pt
            ? 'Modelo estimador.pt e resultados oficiais (SGMAI). As percentagens incluem votos em branco e nulos e excluem os círculos da emigração. População dos Censos 2021 (INE).'
            : 'estimador.pt model and official results (SGMAI). Vote shares include blank and spoilt votes and exclude the emigration constituencies. Population from the 2021 Census (INE).'}
          <span className="mt-1 flex flex-wrap gap-x-5">
            <a href={municipalitiesMethodHref(locale)} className="tap-target text-ink underline underline-offset-2">{pt ? 'Como fazemos' : 'How we do it'}</a>
            <a href={`${MUNICIPALITIES_DATA}/${slugFromPath(window.location.pathname)}.json`} className="tap-target text-ink underline underline-offset-2">{pt ? 'Descarregar JSON' : 'Download JSON'}</a>
          </span>
        </p>
        <MunicipalitySearch locale={locale} label={pt ? 'Ver outro concelho' : 'See another municipality'} className="mt-8 max-w-xl" />
      </div>
    </main>
  );
}
