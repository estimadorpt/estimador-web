'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@/i18n/routing';
import { ParishLink } from '@/components/population/ParishLink';
import { shortParishName } from '@/components/population/parish/head-text';
import { POPULATION_GAME_EPOCH, POPULATION_ROUTES } from '@/lib/config/population';
import { fetchGameChunk, fetchGameIndex, fetchPlaces } from '@/lib/population/client';
import { formatDisplay, headlineCell, readCells } from '@/lib/population/compact';
import {
  CLUE_COUNT, CLUE_ORDER, GAME_STORAGE_KEY, answerOrder, applyPick, chunkOf, clueOrdinal, cluesOpen, emptyStore, errorsPhrase, gameChoices,
  msUntilNextLisbonMidnight, openNextClue, orderChoices, parseStore, putRecord, recordFor, todayIndex, wrongPicks, type GameRecord, type GameStore,
} from '@/lib/population/game';
import { RECIPE_COPY, type Locale } from '@/lib/population/labels';
import { indexPlaces, type Parish } from '@/lib/population/places';
import type { GameEntry, ParishResponses, PopulationRecipe, PortraitRecipe } from '@/types/population';
import { HOME_BLOCK, HOME_LABEL } from './block';
import { useNear } from './useNear';

interface Board { day: number; entry: GameEntry; choices: Parish[] }

function readStore(): GameStore {
  try { return parseStore(window.localStorage.getItem(GAME_STORAGE_KEY)); } catch { return emptyStore(); }
}

/** Today's four parishes and the clues to one of them; the same day, board and rules as the game's own page. */
async function loadBoard(): Promise<Board> {
  const [index, data] = await Promise.all([fetchGameIndex(), fetchPlaces()]);
  const places = indexPlaces(data);
  const day = todayIndex(POPULATION_GAME_EPOCH);
  const order = answerOrder(day, index.candidates);
  const entry = (await fetchGameChunk(chunkOf(order, index.chunk_size))).find(e => e.order === order);
  if (!entry || !places.byCode.has(entry.code)) throw new Error(`no game for day ${day}`);
  const codes = [entry.code, ...gameChoices(day, entry.code, places.parishes)];
  return { day, entry, choices: orderChoices(codes.map(code => places.byCode.get(code)!)) };
}

/** "Póvoa de Lanhoso (Nossa Senhora do Amparo)" → "Póvoa de Lanhoso": the município is on the line under it. */
const buttonName = (parish: Parish) => shortParishName(parish.name).replace(/\s*\([^)]*\)\s*$/, '');

/**
 * Freguesia misteriosa on the homepage: the ages of one of four parishes, and a pick. It is
 * the game's own round (the same stored record, so a pick here is a pick there); the map,
 * the statistics and the earlier days stay on the game's page.
 */
export function MysteryBlock({ locale, recipes }: { locale: Locale; recipes: Readonly<Record<string, PopulationRecipe>> }) {
  const pt = locale === 'pt';
  const [board, setBoard] = useState<Board | null>(null);
  const [failed, setFailed] = useState(false);
  const [store, setStore] = useState<GameStore>(emptyStore);
  const [said, setSaid] = useState('');
  const block = useRef<HTMLElement>(null);
  const near = useNear(block);

  // Only the newest request may put its parishes on the page.
  const asked = useRef(0);
  const start = useCallback(() => {
    const request = ++asked.current;
    const settle = (next: Board | null) => { if (request === asked.current) { setBoard(next); setFailed(next === null); } };
    setStore(readStore());
    // A new day that does not load takes yesterday's four parishes away with it.
    loadBoard().then(settle, () => settle(null));
  }, []);
  useEffect(() => { if (near) start(); }, [near, start]);

  // Four new parishes at midnight in Lisbon, and a pick made on the game's page in another tab.
  const day = board?.day;
  useEffect(() => {
    if (day === undefined) return;
    const timer = window.setTimeout(() => { setSaid(''); start(); }, msUntilNextLisbonMidnight(new Date()) + 1000);
    const onStorage = (event: StorageEvent) => { if (event.key === GAME_STORAGE_KEY) setStore(readStore()); };
    window.addEventListener('storage', onStorage);
    return () => { window.clearTimeout(timer); window.removeEventListener('storage', onStorage); };
  }, [day, start]);

  const record = board ? recordFor(store, board.day, board.day) : null;
  const open = record?.status === 'playing';
  const ages = useMemo(() => (board ? readCells(board.entry.responses.age, recipes.age, locale) : []), [board, recipes, locale]);
  const tallest = Math.max(...ages.map(a => a.share ?? 0), Number.EPSILON);

  const save = (after: GameRecord) => {
    // Read again before writing: the game may be open in another tab.
    const next = putRecord(readStore(), after);
    try { window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(next)); } catch { /* It still plays, it is not remembered. */ }
    setStore(next);
  };
  const pick = (parish: Parish) => {
    if (!board || !record) return;
    const after = applyPick(record, parish.code, board.entry.code, board.choices.map(c => c.code));
    if (after === record) return;
    save(after);
    const more = after.cluesOpened > record.cluesOpened;
    setSaid(after.status === 'won' ? '' : pt ? `Não é ${buttonName(parish)}.${more ? ' Nova pista aberta.' : ''}` : `Not ${buttonName(parish)}.${more ? ' Next clue open.' : ''}`);
  };
  const nextClue = () => {
    if (!record) return;
    save(openNextClue(record));
    setSaid('');
  };

  /** One opened clue as a line: its single figure, or every category that has anyone in it. */
  const clueText = (recipe: PortraitRecipe) => {
    const answer = (board!.entry.responses as ParishResponses)[recipe];
    if (!answer) return '';
    const single = headlineCell(answer, recipes[recipe], RECIPE_COPY[recipe].headline);
    if (single) return formatDisplay(single.display, locale);
    return readCells(answer, recipes[recipe], locale).filter(c => c.state !== 'published' || c.share! > 0).map(c => `${c.labels[0].charAt(0).toLowerCase()}${c.labels[0].slice(1)} ${c.display}`).join('; ');
  };

  const won = record?.status === 'won' && board ? board.choices.find(c => c.code === board.entry.code) : undefined;
  const clues = record && board ? CLUE_ORDER.slice(1, open ? cluesOpen(record) : record.cluesOpened).flat() : [];
  const lead = board
    ? pt ? 'A primeira pista são as idades de quem lá vive.' : 'The first clue is the ages of the people who live there.'
    : pt ? 'Quatro freguesias novas todos os dias.' : 'Four new parishes every day.';
  const linkClass = 'inline-flex min-h-11 items-center text-[15px] font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink';

  return (
    <section ref={block} aria-labelledby="home-mystery" className={`${HOME_BLOCK} min-[900px]:max-[1199.98px]:row-span-1 min-[900px]:max-[1199.98px]:grid-rows-none`}>
      <div>
        <p className={HOME_LABEL}>{pt ? 'Jogo do dia' : 'Daily game'}{board && (pt ? `, n.º ${board.day + 1}` : `, No. ${board.day + 1}`)}</p>
        <h2 id="home-mystery" className="text-balance text-[23px] leading-[1.12] min-[900px]:text-[25px]">{pt ? 'Que freguesia é esta?' : 'Which parish is this?'}</h2>
        <p className="mt-1 text-[14px] leading-[18px] text-graphite">{lead}</p>
      </div>
      <div className="flex min-h-0 flex-col min-[1200px]:row-span-3">
      {/* The board's own height, so nothing under it moves when the day's parishes arrive. */}
      <div className="flex min-h-[204px] grow flex-col min-[900px]:min-h-[262px]">
        {board && record && (
          <>
            <div role="img" aria-label={ages.map(a => `${a.labels[0]}: ${a.display}`).join('; ')} className="mt-2 flex h-[52px] items-stretch gap-0.5 border-b border-ink min-[900px]:h-[110px] min-[1200px]:h-auto min-[1200px]:min-h-[110px] min-[1200px]:grow-[3]">
              {ages.map(a => <i key={a.values[0]} className="flex-1 self-end bg-ink [forced-color-adjust:none]" style={{ height: `${((a.share ?? 0) / tallest) * 100}%` }} />)}
            </div>
            <p aria-hidden="true" className="mt-0.5 flex justify-between text-[13px] leading-[17px] text-graphite">
              <span>{pt ? '0 anos' : 'Age 0'}</span><span>45</span><span>90+</span>
            </p>
            {clues.map(recipe => (
              <p key={recipe} className="mt-2 text-[15px] leading-[21px] text-ink"><b className="font-semibold">{RECIPE_COPY[recipe].short[locale]}:</b> {clueText(recipe)}.</p>
            ))}
            <ul className="mt-2.5 grid grow auto-rows-fr grid-cols-2 gap-1.5">
              {board.choices.map(parish => {
                const out = parish.code !== board.entry.code && record.picks.includes(parish.code);
                const answer = parish.code === won?.code;
                return (
                  <li key={parish.code} className="grid">
                    <button
                      type="button"
                      onClick={() => pick(parish)}
                      aria-disabled={out || !open || undefined}
                      className={`min-h-[50px] border px-2.5 py-1.5 text-left text-[15px] font-semibold leading-[1.2] ${answer ? 'border-ink bg-ink text-paper' : out ? 'cursor-default border-rule bg-paper text-graphite' : open ? 'border-ink bg-paper text-ink hover:bg-field' : 'cursor-default border-rule bg-paper text-ink'}`}
                    >
                      <span className={out ? 'line-through' : undefined}>{buttonName(parish)}</span>
                      <span className={`block text-[13px] font-normal ${answer ? '' : 'text-graphite'}`}>{parish.municipalityName}{out ? (pt ? ', não é' : ', no') : answer ? (pt ? ', é esta' : ', this one') : ''}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {failed && !board && (
          <>
            <p className="mt-3 text-[15px] leading-[21px] text-ink">{pt ? 'O jogo de hoje não carregou.' : 'Today’s game did not load.'}</p>
            <button type="button" onClick={start} className={`${linkClass} self-start`}>{pt ? 'Tenta outra vez' : 'Try again'}</button>
          </>
        )}
      </div>
      <p role="status" className={won || said ? 'mt-2.5 text-[15px] font-semibold leading-[21px] text-ink' : 'sr-only'}>
        {won && record
          ? pt ? `Acertaste ${clueOrdinal(record.cluesOpened, 'pt')}, ${errorsPhrase(wrongPicks(record, won.code), 'pt')}. Amanhã há outra.` : `Got it ${clueOrdinal(record.cluesOpened, 'en')}, ${errorsPhrase(wrongPicks(record, won.code), 'en')}. Another tomorrow.`
          : said}
      </p>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-6">
        {won && <ParishLink code={won.code} locale={locale} className={linkClass}>{pt ? `Tudo sobre ${buttonName(won)}` : `More on ${buttonName(won)}`}</ParishLink>}
        {record && open && record.cluesOpened < CLUE_COUNT && <button type="button" onClick={nextClue} className={linkClass}>{pt ? 'Próxima pista' : 'Next clue'}</button>}
        <Link href={POPULATION_ROUTES.game} locale={locale} className={linkClass}>{won ? (pt ? 'Estatísticas e dias anteriores' : 'Stats and earlier days') : pt ? 'Jogar com o mapa' : 'Play with the map'}</Link>
      </p>
    </section>
  );
}
