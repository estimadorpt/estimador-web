'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { InlineSelect } from '@/components/brand/InlineSelect';
import { ShareLink } from '@/components/brand/ShareLink';
import { BandGlyph, ChannelHead, IntervalBand, NowGlyph, Ruler } from '@/components/instrument';
import {
  ALL, COUNTRY, REST, groupHash, hundredVotes, readGroup, readGroupHash, smallestGroups, within,
  type Group, type GroupReading, type Level, type Sex, type VoterGroups,
} from '@/lib/voter-groups';
import {
  LEVEL_HEADS, LEVEL_WORDS, SEX_WORDS, awayWords, bandHead, bandWords, gridTitle, groupFinding, groupName, optionName, placeWords, whole,
  type Locale,
} from '@/lib/voter-groups-copy';
import { Swatch, voterColour } from './parts';

/**
 * How one kind of voter voted: the reader writes the group into a sentence (or taps it on the grid
 * of the 36 smallest groups, coloured by who was ahead) and sees its votes as a hundred squares, with
 * each party's margin beside the official result of the same place.
 */
export function GroupExplorer({ v, start, top, locale }: { v: VoterGroups; start: Group; /** The scale's end, as a share. */ top: number; locale: Locale }) {
  const pt = locale === 'pt';
  const id = useId();
  const [group, setGroup] = useState(start);
  const [place, setPlace] = useState(COUNTRY);
  // A shared address opens on its own group, after the first paint: the export has one page for all.
  useEffect(() => {
    const open = () => {
      const found = readGroupHash(window.location.hash, v);
      if (found) { setGroup(found.group); setPlace(found.place); }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [v]);
  const choose = (next: Group, where = place) => {
    setGroup(next);
    setPlace(where);
    window.history.replaceState(null, '', groupHash(next, where));
  };

  const reading = useMemo(() => readGroup(v, group, place), [v, group, place]);
  const cells = useMemo(() => smallestGroups(v).map(g => ({ g, r: readGroup(v, g, place) })), [v, place]);
  const title = useMemo(() => gridTitle(v, place, locale), [v, place, locale]);
  const everyone = group.sex === ALL && group.band === ALL && group.edu === ALL;
  const finding = groupFinding(reading, locale);

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <section id="grupo" aria-label={pt ? 'Grupo selecionado' : 'Selected group'} className="min-w-0 border-t border-ink pt-1">
        <div className="flex flex-wrap items-center gap-x-2 text-lg text-ink sm:text-xl">
          <InlineSelect label={pt ? 'Sexo' : 'Sex'} value={group.sex} options={[ALL, ...v.sexes] as Sex[]} words={s => SEX_WORDS[s][locale]} onChange={sex => choose({ ...group, sex })} />
          <InlineSelect label={pt ? 'Idade' : 'Age'} value={group.band} options={[ALL, ...v.bands]} words={b => bandWords(b, locale)} onChange={band => choose({ ...group, band })} />
          <InlineSelect label={pt ? 'Escolaridade' : 'Education'} value={group.edu} options={[ALL, ...v.levels] as Level[]} words={e => LEVEL_WORDS[e][locale]} onChange={edu => choose({ ...group, edu })} />
          <InlineSelect label={pt ? 'Onde' : 'Where'} value={place} options={v.places} words={p => placeWords(p, locale)} onChange={p => choose(group, p)} />
        </div>
        <p aria-live="polite" className="mt-3 max-w-2xl text-base text-ink">{finding}</p>
        <Votes reading={reading} place={place} top={top} everyone={everyone} locale={locale} />
        <p className="mb-3 mt-3 text-base text-ink">{awayWords(reading, place, locale)}</p>
        <ShareLink title={`${groupName(group, locale)} ${placeWords(place, locale)}`} hash={groupHash(group, place)} locale={locale} />
      </section>

      <section aria-labelledby={id} className="min-w-0">
        <ChannelHead id={id} title={title} />
        <table className="mt-4 w-full table-fixed border-separate border-spacing-0.5">
          <caption className="sr-only">{pt ? `Quem ficou à frente em cada grupo ${placeWords(place, 'pt')}` : `Who led in each group ${placeWords(place, 'en')}`}</caption>
          <colgroup><col className="w-12" />{v.sexes.flatMap(s => v.levels.map(e => <col key={s + e} />))}</colgroup>
          <thead className="text-xs text-graphite">
            <tr>
              <td />
              {v.sexes.map(s => <th key={s} scope="colgroup" colSpan={v.levels.length} className="border-b border-ink pb-1 text-left text-sm font-semibold text-ink">{SEX_WORDS[s as Sex][locale]}</th>)}
            </tr>
            <tr>
              <td />
              {v.sexes.flatMap(s => v.levels.map(e => <th key={s + e} scope="col" className="pb-1 pt-1 text-left align-bottom font-normal leading-4">{LEVEL_HEADS[e as Level][locale]}</th>))}
            </tr>
          </thead>
          <tbody>
            {v.bands.map(band => (
              <tr key={band}>
                <th scope="row" className="pr-1 text-left text-xs font-normal leading-4 text-graphite">{bandHead(band, locale)}</th>
                {cells.filter(c => c.g.band === band).map(({ g, r }) => (
                  <Cell key={g.sex + g.edu} g={g} r={r} chosen={!everyone && within(g, group)} onChoose={() => choose(g)} locale={locale} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-base text-ink lg:hidden">
          <span className="font-semibold">{groupName(group, locale)}.</span> {finding}{' '}
          <a href="#grupo" className="font-semibold underline underline-offset-4" onClick={e => { e.preventDefault(); document.getElementById('grupo')?.scrollIntoView(); }}>
            {pt ? 'Ver todos os votos' : 'See all votes'}
          </a>
        </p>
        <p className="mt-2 text-sm text-graphite">
          {pt ? 'Quando um quadrado tem duas cores, a diferença entre os dois partidos está dentro da margem.' : 'When a square has two colours, the gap between the two parties is within the margin.'}
        </p>
      </section>
    </div>
  );
}

/** One group of the grid, in the colour of who was ahead; two colours where the lead is within the margin. */
function Cell({ g, r, chosen, onChoose, locale }: { g: Group; r: GroupReading; chosen: boolean; onChoose: () => void; locale: Locale }) {
  const ahead = r.parties.slice(0, r.clear ? 1 : 2);
  const [a, b] = ahead.map(p => voterColour(p.list));
  return (
    <td className="p-0">
      {/* A pointer's shortcut to the sentence above, which is how a keyboard and a screen reader choose. */}
      <button
        type="button"
        tabIndex={-1}
        onClick={onChoose}
        title={`${groupName(g, locale)}. ${groupFinding(r, locale)}`}
        className={`flex h-12 w-full cursor-pointer flex-col justify-around px-0.5 text-left ${chosen ? 'outline-3 -outline-offset-3 outline-ink outline-solid' : ''}`}
        style={{ background: b ? `linear-gradient(${a} 50%, ${b} 50%)` : a }}
      >
        {ahead.map(p => <span key={p.list} className="w-fit bg-paper px-0.5 text-xs leading-4 text-ink">{optionName(p.list, locale)}</span>)}
      </button>
    </td>
  );
}

/**
 * The group's votes: a hundred squares, and each party's share with its margin and the place's official result.
 * The squares add up to a hundred; every printed share is rounded on its own, as in the sentence and the tables.
 */
function Votes({ reading, place, top, everyone, locale }: { reading: GroupReading; place: string; top: number; everyone: boolean; locale: Locale }) {
  const pt = locale === 'pt';
  const hundred = hundredVotes(reading);
  const shares = [...reading.parties, { list: REST, share: reading.rest.share }].map(p => `${optionName(p.list, locale)} ${whole(p.share, locale)}`);
  const where = place === COUNTRY ? (pt ? 'País' : 'Country') : (pt ? 'Círculo' : 'District');
  const max = 100 * top;
  return (
    <div className="mt-4 grid items-start gap-x-8 gap-y-5 sm:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-[3px] sm:grid-cols-10" role="img" aria-label={shares.join(', ')}>
        {hundred.flatMap(h => Array.from({ length: h.n }, (_, i) => <i key={h.list + i} className="block aspect-square" style={{ background: voterColour(h.list) }} />))}
      </div>
      <div className="min-w-0">
        <table className="w-full table-fixed border-collapse text-sm">
          <caption className="sr-only">{pt ? 'Em cada 100 votos do grupo' : 'Of every 100 votes in the group'}</caption>
          <colgroup><col className="w-[5.5rem]" /><col className="w-10" /><col /><col className="w-14" /></colgroup>
          <thead>
            <tr className="border-b border-ink align-bottom text-xs text-graphite">
              <th scope="col" className="pb-1 text-left font-normal"><span className="sr-only">{pt ? 'Partido' : 'Party'}</span></th>
              <th scope="col" className="relative pb-1 font-normal"><span className="absolute bottom-1 right-0 whitespace-nowrap">{pt ? 'Em 100 votos' : 'Per 100 votes'}</span></th>
              <th scope="col" className="pb-1 pl-3 font-normal"><span className="sr-only">{pt ? 'Margem de 90%' : '90% margin'}</span><Ruler min={0} max={max} minor={10} major={20} labels={[20, 40, 60]} className="!min-w-0" /></th>
              <th scope="col" className="whitespace-nowrap pb-1 text-right font-normal"><NowGlyph /> {where}</th>
            </tr>
          </thead>
          <tbody>
            {reading.parties.map(p => (
              <tr key={p.list} className="border-b border-grid">
                <th scope="row" className="py-1 text-left font-semibold text-ink"><span className="inline-flex items-center gap-1.5"><Swatch list={p.list} />{optionName(p.list, locale)}</span></th>
                <td className="text-right font-display text-lg font-bold leading-none tabular-nums text-ink">{whole(p.share, locale)}</td>
                <td className="pl-3">
                  {everyone ? null : <IntervalBand lo={100 * p.low} md={100 * p.share} hi={100 * p.high} now={100 * p.place} min={0} max={max} className="!min-w-0" />}
                  <span className="sr-only">{pt ? `${whole(p.low, locale)} a ${whole(p.high, locale)}` : `${whole(p.low, locale)} to ${whole(p.high, locale)}`}</span>
                </td>
                <td className="text-right tabular-nums text-graphite">{whole(p.place, locale)}</td>
              </tr>
            ))}
            <tr className="border-b border-grid">
              <th scope="row" colSpan={1} className="relative py-1 text-left font-normal text-graphite"><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Swatch list={REST} />{pt ? 'Outros' : 'Others'}</span></th>
              <td className="text-right tabular-nums text-ink">{whole(reading.rest.share, locale)}</td>
              <td className="pl-3 text-xs text-graphite">{pt ? 'inclui brancos e nulos' : 'including blank and spoilt'}</td>
              <td className="text-right tabular-nums text-graphite">{whole(reading.rest.place, locale)}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-graphite">
          <span className="inline-flex items-center gap-1.5"><BandGlyph />{pt ? 'margem de 90%' : '90% margin'}</span>
          <span className="inline-flex items-center gap-1.5"><NowGlyph />{pt ? `resultado oficial ${placeWords(place, 'pt')}` : `official result ${placeWords(place, 'en')}`}</span>
        </p>
      </div>
    </div>
  );
}
