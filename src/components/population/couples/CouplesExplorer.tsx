'use client';

import { useEffect, useState } from 'react';
import { Action } from '@/components/brand/Action';
import { ChoiceGroup } from '@/components/brand/Choice';
import { InlineSelect } from '@/components/brand/InlineSelect';
import { ShareLink } from '@/components/brand/ShareLink';
import { ChannelHead } from '@/components/instrument';
import { ParishSearch } from '@/components/population/ParishSearch';
import { ChartTable } from '@/components/viz/ChartTable';
import { Disclosure } from '@/components/viz/Disclosure';
import { AGE_WORDS, ANSWERS, MEASURES, PAGE, TRAIT_WORDS, WHO_WORDS, fieldsTitle, finding, placeNote } from '@/lib/couples/copy';
import {
  FEWEST, OPENING, SIZES, TRAITS, WHO, agesFor, country, fields, hundred, meHash, partnersOf, readMeHash, readPlace, squares,
  type Age, type Me, type PackedPlace, type Partners, type Place, type Tables, type Trait, type Who,
} from '@/lib/couples/couples';
import type { Locale } from '@/lib/population/labels';
import styles from './Couples.module.css';

/** What each question starts on: a degree, and working in education. */
const FIRST: Record<Trait, number> = { edu: 3, field: 11 };
const times = (n: number, locale: Locale) => `${n.toFixed(1).replace('.', locale === 'pt' ? ',' : '.')}×`;
const whole = (share: number) => `${Math.round(100 * share)}%`;

/**
 * Who people like the reader live with, as a hundred squares, and who they would live with if every couple
 * in the country were paired again at random: a button moves the squares from one to the other. Beside it the couples of one
 * municipality, and the fields of work, folded.
 */
export function CouplesExplorer({ tables, places, locale }: { tables: Tables; places: readonly PackedPlace[]; locale: Locale }) {
  const [me, setMe] = useState<Me>(OPENING);
  const [place, setPlace] = useState<string | null>(null);
  const [shuffled, setShuffled] = useState(false);
  // A shared address opens on its own people, after the first paint: the export has one page for all.
  useEffect(() => {
    const open = () => {
      const found = readMeHash(window.location.hash);
      if (found) { setMe(found.me); setPlace(found.place); setShuffled(false); }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  const choose = (change: Partial<Me>, where = place) => {
    const next = { ...me, ...change };
    if (change.trait && change.trait !== me.trait) next.answer = FIRST[change.trait];
    if (!agesFor(next.trait).includes(next.age)) next.age = 'all';
    setMe(next);
    setPlace(where);
    window.history.replaceState(null, '', meHash(next, where));
  };

  const partners = partnersOf(tables, me);
  const list = fields(tables, me.who);
  const all = country(places);
  const packed = place ? places.find(p => p[0] === place) : undefined;
  const chosen = packed ? readPlace(packed) : null;
  const says = finding(me, partners, locale);

  return (
    <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
      <section aria-label={PAGE.title[locale]} className="min-w-0 border-t border-ink pt-3">
        <ChoiceGroup<Trait> label={PAGE.trait[locale]} value={me.trait} options={TRAITS.map(t => ({ value: t, label: TRAIT_WORDS[t][locale] }))} onChange={trait => choose({ trait })} />
        <div className="mt-3 flex flex-wrap items-center gap-x-2 text-lg text-ink sm:text-xl">
          <span>{PAGE.iam[locale]}</span>
          <InlineSelect<Who> label={PAGE.who[locale]} value={me.who} options={WHO} words={w => WHO_WORDS[w][locale]} onChange={who => choose({ who })} />
          {agesFor(me.trait).length > 1 && <InlineSelect<Age> label={PAGE.age[locale]} value={me.age} options={agesFor(me.trait)} words={a => AGE_WORDS[a][locale]} onChange={age => choose({ age })} />}
          <span>{PAGE.and[locale]}</span>
          <InlineSelect label={PAGE.answer[locale]} value={String(me.answer)} options={ANSWERS[me.trait].map((_, i) => String(i))} words={i => ANSWERS[me.trait][Number(i)].me[locale]} onChange={i => choose({ answer: Number(i) })} />
        </div>
        <p aria-live="polite" className="mt-4 min-h-[7rem] max-w-2xl text-base text-ink sm:min-h-[5rem]">{says}</p>
        <Hundred key={me.trait} me={me} partners={partners} shuffled={shuffled} locale={locale} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Action onClick={() => setShuffled(s => !s)}>{PAGE[shuffled ? 'undo' : 'shuffle'][locale]}</Action>
          <ShareLink title={PAGE.title[locale]} hash={meHash(me, place)} locale={locale} />
        </div>
        <ChartTable
          caption={says}
          columns={[TRAIT_WORDS[me.trait][locale], PAGE.real[locale], PAGE.chance[locale]]}
          align={['left', 'right', 'right']}
          rows={ANSWERS[me.trait].map((a, i) => [a.name[locale], hundred(partners.real)[i], hundred(partners.chance)[i]])}
        />
      </section>

      <div className="min-w-0 space-y-10">
        <section aria-labelledby="concelho">
          <ChannelHead id="concelho" title={PAGE.place[locale]} />
          <ParishSearch
            className="mt-3" locale={locale} label={PAGE.search[locale]} placeholder={locale === 'pt' ? 'Concelho ou freguesia' : 'Municipality or parish'}
            onChoose={parish => choose({}, parish.code.slice(0, 4))} onChooseMunicipality={code => choose({}, code)}
          />
          <PlaceTable place={chosen} all={all} locale={locale} />
          <p aria-live="polite" className="mt-3 min-h-[3rem] text-base text-ink">{chosen && placeNote(chosen, all, locale)}</p>
        </section>

        <section aria-labelledby="areas">
          <ChannelHead id="areas" title={fieldsTitle(all, locale)} />
          <Disclosure summary={PAGE.fieldsOpen[locale]}>
            <p className="mt-2 text-sm text-graphite">{PAGE.fieldsNote[locale]}</p>
            <Key locale={locale} />
            <ul className="mt-1">
              {list.map(f => {
                const on = me.trait === 'field' && me.answer === f.field;
                const name = ANSWERS.field[f.field].name[locale];
                return (
                  <li key={f.field} className="border-b border-grid">
                    <button
                      type="button" aria-pressed={on} aria-label={`${name}: ${PAGE.real[locale]} ${f.of100[0]}%, ${PAGE.chance[locale].toLowerCase()} ${f.of100[1]}%, ${times(f.real / f.chance, locale)}`}
                      onClick={() => choose({ trait: 'field', answer: f.field })}
                      className="grid min-h-11 w-full cursor-pointer grid-cols-[8rem_minmax(0,1fr)_2.25rem_2.25rem] items-center gap-x-2 text-left text-sm text-ink hover:bg-field sm:grid-cols-[11rem_minmax(0,1fr)_3rem_3rem]"
                    >
                      <span className={on ? 'font-bold' : 'font-semibold'}>{name}</span>
                      <Gap real={f.real} chance={f.chance} />
                      <span className="tnum text-right text-base font-bold">{f.of100[0]}%</span>
                        <span className="tnum text-right text-graphite">{times(f.real / f.chance, locale)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Disclosure>
        </section>
      </div>
    </div>
  );
}

const STEP = 12;
const PER_LINE = 25;
const HEAD = 24;

/** A hundred squares under the partner's answers, ink for the couples as they are and hollow for the shuffled ones. */
function Hundred({ me, partners, shuffled, locale }: { me: Me; partners: Partners; shuffled: boolean; locale: Locale }) {
  const [real, chance] = [hundred(partners.real), hundred(partners.chance)];
  const tops: number[] = [];
  let height = 0;
  for (let i = 0; i < SIZES[me.trait]; i++) {
    tops.push(height);
    height += HEAD + Math.max(1, Math.ceil(Math.max(real[i], chance[i]) / PER_LINE)) * STEP + 8;
  }
  const at = ([row, i]: readonly [number, number]) => `translate(${(i % PER_LINE) * STEP}px, ${tops[row] + HEAD + Math.floor(i / PER_LINE) * STEP}px)`;
  return (
    <div className="max-w-[24rem]">
      <p className="border-b border-ink pb-1 text-sm font-semibold text-ink">{PAGE[shuffled ? 'then' : 'now'][locale]}</p>
      <div aria-hidden="true" className="relative mt-2" style={{ height }}>
        {ANSWERS[me.trait].map((a, i) => (
          <div key={a.name.en} className={`absolute inset-x-0 flex items-baseline justify-between text-sm leading-5 text-ink ${i === me.answer ? 'font-bold' : ''}`} style={{ top: tops[i] }}>
            <span>{a.name[locale]}</span>
            <span className="tnum text-base">{(shuffled ? chance : real)[i]}</span>
          </div>
        ))}
        {squares(partners.real, partners.chance).map(({ from, to }, i) => (
          <i key={i} className={`${styles.square} ${shuffled ? styles.hollow : ''}`} style={{ transform: at(shuffled ? to : from), transitionDelay: `${(i * 37) % 280}ms` }} />
        ))}
      </div>
    </div>
  );
}

/** On a 0 to 70 scale: the black square is the couples, the hollow one the same people at random. */
function Gap({ real, chance }: { real: number; chance: number }) {
  const x = (share: number) => `${Math.min(100, (share / 0.7) * 100)}%`;
  return (
    <span aria-hidden="true" className="relative mx-1.5 block h-4">
      <span className="absolute inset-x-0 top-1/2 border-t border-grid" />
      <span className="absolute top-1/2 border-t border-ink" style={{ left: x(Math.min(real, chance)), width: `calc(${x(Math.max(real, chance))} - ${x(Math.min(real, chance))})` }} />
      <span className={`${styles.mark} ${styles.hollow}`} style={{ left: x(chance) }} />
      <span className={styles.mark} style={{ left: x(real) }} />
    </span>
  );
}

function Key({ locale }: { locale: Locale }) {
  return (
    <p className="mt-2 flex gap-x-4 text-xs text-graphite">
      <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className={styles.key} />{PAGE.real[locale]}</span>
      <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className={`${styles.key} ${styles.hollow}`} />{PAGE.chance[locale]}</span>
    </p>
  );
}

/** The chosen municipality beside the country. */
function PlaceTable({ place, all, locale }: { place: Place | null; all: Place; locale: Locale }) {
  const value = (of: Place, key: (typeof MEASURES)[number]['key']) => {
    if ((key === 'field' ? of.working : of.couples) < FEWEST) return PAGE.few[locale];
    return whole({ edu: of.sameEdu, she: of.sheMore, field: of.sameField }[key]);
  };
  const head = 'border-b border-ink py-2 pl-3 text-right text-xs font-semibold text-graphite';
  return (
    <table className="mt-4 w-full text-sm text-ink">
      <caption className="sr-only">{PAGE.place[locale]}</caption>
      <thead>
        <tr>
          <th scope="col" className={`${head} pl-0 text-left`}><span className="sr-only">{PAGE.trait[locale]}</span></th>
          {place && <th scope="col" className={head}>{place.name}</th>}
          <th scope="col" className={head}>{PAGE.portugal[locale]}</th>
        </tr>
      </thead>
      <tbody>
        {MEASURES.map(m => (
          <tr key={m.key} className="border-b border-grid">
            <th scope="row" className="h-11 text-left font-semibold">{m.name[locale]}</th>
            {place && <td className="tnum pl-3 text-right text-base font-bold">{value(place, m.key)}</td>}
            <td className="tnum pl-3 text-right text-base">{value(all, m.key)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
