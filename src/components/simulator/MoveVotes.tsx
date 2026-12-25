'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ChoiceGroup } from '@/components/brand/Choice';
import { Action } from '@/components/brand/Action';
import { Disclosure } from '@/components/viz/Disclosure';
import { BRAND } from '@/lib/brand';
import { formatElectionNumber, formatElectionPercent } from '@/lib/election-display';
import { formatSignedNumber } from '@/lib/typography';
import {
  ABSTENTION, addressToWrite, decodeShares, encodeShares, isScenarioHash, presetShares, presetVotes, runScenario, sameShares, setShare,
  sharesToVotes, type ScenarioResult, type Shares, type SimulatorData,
} from '@/lib/simulator/engine';
import {
  BLANK_NULL, MAX_GROUP_MOVES, decodeGroupMoves, encodeGroupMoves, isGroupData, runGroupScenario, type GroupData, type GroupMove,
} from '@/lib/simulator/groups';
import { inSeatOrder, seatRank } from '@/lib/simulator/hemicycle';
import { jointKey, listParties } from '@/lib/simulator/lists';
import { TODAY, applyRules, decodeRules, joinLists, sameRules, withRules, type RuledResult, type Rules } from '@/lib/simulator/rules';
import { BLANK_MOVE, GroupMovesPanel } from './GroupMovesPanel';
import { Hemicycle } from './Hemicycle';
import { LastSeatsTable, type LastSeatRow } from './LastSeatsTable';
import { PartySliders } from './PartySliders';
import { RulesPanel } from './RulesPanel';
import { CirclePanel, SeatMap } from './SeatMap';
import { LeftKey, RingKey } from './SeatMapDrawing';
import { listColor, listName, type Locale } from './copy';
import { useSettled } from './use-settled';
import styles from './Simulator.module.css';
import { circleName } from '@/lib/simulator/circle-names';
import { LABEL_SIZE, SEAT_MAP, circleChanges, nationalRow } from '@/lib/simulator/seat-map';

const MAJORITY = 116;
const TOTAL_SEATS = 230;
/** The group file, fetched when the reader first opens the groups (about 40 KB): public/data/elections/parliamentary-2025/simulator-groups.json, which validate-data checks. */
const GROUPS_URL = '/data/elections/parliamentary-2025/simulator-groups.json';
/** How long the group file may take before the page says it could not be loaded. */
const GROUPS_TIMEOUT_MS = 20_000;
/** The address and the screen-reader summary wait this long after the last change (a dragged slider fires many). */
const SETTLE_MS = 400;
type Mode = 'parties' | 'groups';
/** What the column beside the controls draws: the parliament, or the seats circle by circle. */
type View = 'parliament' | 'map';

/** The archive's blocs, and the arithmetic of AD with Chega (seat sums, not governments). */
const BLOCS: Array<{ key: string; lists: string[] }> = [
  { key: 'right', lists: ['AD', 'IL'] },
  { key: 'adch', lists: ['AD', 'CH'] },
  { key: 'left', lists: ['PS', 'L', 'CDU', 'BE'] },
];

/**
 * A bloc's seats on a 0–230 ruler: the scenario as a hollow bar (a what-if is drawn hollow),
 * 2025 as a black square (what happened), the 116 line.
 */
function BlocBar({ value, before }: { value: number; before: number }) {
  const width = 150;
  const x = (v: number) => 1 + (Math.min(v, TOTAL_SEATS) / TOTAL_SEATS) * (width - 2);
  return (
    <svg className={`block shrink-0 ${styles.inkMarks}`} width={width} height={16} viewBox={`0 0 ${width} 16`} aria-hidden="true" focusable="false">
      <line x1={1} x2={width - 1} y1={14.5} y2={14.5} stroke={BRAND.faint} />
      {value > 0 && <rect x={1.5} y={3.5} width={Math.max(1, x(value) - 2)} height={8} fill={BRAND.paper} stroke={BRAND.ink} strokeWidth={1.25} />}
      <rect x={x(before) - 3} y={4.5} width={6} height={6} fill={BRAND.ink} />
      <line x1={x(MAJORITY)} x2={x(MAJORITY)} y1={0} y2={16} stroke={BRAND.ink} strokeWidth={1.5} />
    </svg>
  );
}

/** The parliament in one thin row, for the phone's bar that stays in view under the controls. */
function SeatStrip({ seats }: { seats: Record<string, number> }) {
  let x = 0;
  return (
    <svg viewBox={`0 0 ${TOTAL_SEATS} 10`} preserveAspectRatio="none" className="block h-2.5 w-full" aria-hidden="true" focusable="false">
      {inSeatOrder(seats).map(list => {
        const n = seats[list];
        const r = <rect key={list} x={x} y={0} width={n} height={10} fill={listColor(list)} />;
        x += n;
        return r;
      })}
      <line x1={TOTAL_SEATS / 2} x2={TOTAL_SEATS / 2} y1={0} y2={10} stroke={BRAND.paper} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** What a national circle does: the deputies it gives each list, and the votes that elect nobody with it and without it. */
function NationalCircle({ result, without, locale }: { result: RuledResult; without: number; locale: Locale }) {
  const pt = locale === 'pt';
  const { seats, won } = result.compensation!;
  const lists = Object.keys(won).sort((a, b) => won[b] - won[a] || seatRank(a) - seatRank(b));
  return (
    <div>
      <p className="border-b border-ink pb-1 text-xs font-semibold text-graphite">
        {pt ? `Quem elege os ${seats} deputados do círculo nacional` : `Who wins the ${seats} national seats`}
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm tabular-nums">
        {lists.map(p => (
          <li key={p} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5" style={{ backgroundColor: listColor(p) }} />
            <span className="text-ink">{listName(p, locale)}</span>
            <span className="font-bold text-ink">{formatElectionNumber(won[p], locale)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink">
        {pt
          ? `Com o círculo nacional, ${formatElectionPercent(result.unrepresented.share, locale)} dos votos não elegem nenhum deputado. Sem ele, seriam ${formatElectionPercent(without, locale)}.`
          : `With the national district, ${formatElectionPercent(result.unrepresented.share, locale)} of votes win no seat. Without it, the share would be ${formatElectionPercent(without, locale)}.`}
      </p>
    </div>
  );
}

/**
 * "Mover votos": the reader changes the 2025 vote, by party (a share per list) or by group
 * (a share of a group of voters, abstainers included), and the parliament beside the controls
 * follows. Under either, "Mudar as regras" counts those votes with a national circle or with
 * joint lists. `anchorId` is the page section's id: a shared scenario link scrolls there, and
 * going back to 2025 leaves it in the address.
 */
export function MoveVotes({ data, locale, anchorId, groupsMethodHref, rulesMethodHref }: {
  data: SimulatorData;
  locale: Locale;
  anchorId?: string;
  /** The methodology's section on the group mode, linked under the group controls. */
  groupsMethodHref?: string;
  /** The methodology's section on the national circle and joint lists, linked under those controls. */
  rulesMethodHref?: string;
}) {
  const pt = locale === 'pt';
  const base2025 = useMemo(() => presetShares(data, '2025'), [data]);
  const [mode, setMode] = useState<Mode>('parties');
  const [shares, setShares] = useState<Shares>(base2025);
  const [groups, setGroups] = useState<GroupData | null>(null);
  const [groupsFailed, setGroupsFailed] = useState(false);
  const [groupMoves, setGroupMoves] = useState<GroupMove[]>([BLANK_MOVE]);
  const [rules, setRules] = useState<Rules>(TODAY);
  const [view, setView] = useState<View>('parliament');
  const [circle, setCircle] = useState<string | null>(null);
  const groupOptions = useMemo(() => [...data.movable, ...data.fixed, data.others, BLANK_NULL, ABSTENTION], [data]);
  // Set once the address has been read. State, not a ref: the write below must not run in the
  // mount commit, when the scenario is still the default and would wipe the reader's address.
  const [loaded, setLoaded] = useState(false);

  // The scenario lives in the address. It is read after mount only, so the exported HTML
  // (and the first render) is always 2025's result; a static export serves one file. It is read
  // again when the reader pastes or edits a scenario link in the same tab (the page's own writes
  // use replaceState, which fires no hashchange; a jump to a plain anchor changes nothing).
  useEffect(() => {
    const read = (onLoad: boolean) => {
      const hash = window.location.hash;
      if (!onLoad && !isScenarioHash(hash)) return;
      const g = new URLSearchParams(hash.replace(/^#/, '')).get('g');
      if (g != null) {
        setMode('groups');
        const moves = decodeGroupMoves(g, groupOptions);
        setGroupMoves(moves.length ? moves : [BLANK_MOVE]);
      } else if (isScenarioHash(hash)) {
        // A link with rules alone is 2025's vote under those rules.
        setMode('parties');
        setShares(decodeShares(hash, data) ?? presetShares(data, '2025'));
      }
      setRules(decodeRules(hash));
      // A scenario link replaces the section's anchor, so bring the section into view.
      if (anchorId && isScenarioHash(hash)) document.getElementById(anchorId)?.scrollIntoView();
    };
    read(true);
    setLoaded(true);
    const onHash = () => read(false);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [data, anchorId, groupOptions]);
  // The group file is fetched once, the first time the groups are opened.
  useEffect(() => {
    if (mode !== 'groups' || groups || groupsFailed) return;
    let live = true;
    // A request that stalls counts as failed after GROUPS_TIMEOUT_MS, so the page never waits forever.
    const abort = new AbortController();
    const timer = window.setTimeout(() => abort.abort(), GROUPS_TIMEOUT_MS);
    fetch(GROUPS_URL, { signal: abort.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((g: unknown) => {
        if (!live) return;
        if (isGroupData(g, data)) setGroups(g);
        else setGroupsFailed(true);
      })
      .catch(() => { if (live) setGroupsFailed(true); })
      .finally(() => window.clearTimeout(timer));
    return () => { live = false; window.clearTimeout(timer); abort.abort(); };
  }, [mode, groups, groupsFailed, data]);

  const activeMoves = groupMoves.filter(m => m.share > 0 && m.from !== m.to);
  const ownHash = withRules(mode === 'groups'
    ? (activeMoves.length ? `#g=${encodeGroupMoves(activeMoves)}` : '')
    : encodeShares(data, shares), rules);
  // Browsers limit how often the address may change (Safari: 100 times in 30 seconds), and a
  // dragged slider changes it on every step: write it once the scenario has settled.
  const settledHash = useSettled(ownHash, SETTLE_MS);
  useEffect(() => {
    const hash = addressToWrite(loaded, settledHash, ownHash, window.location.hash, anchorId);
    if (hash == null) return;
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`);
    } catch { /* the address is a convenience */ }
  }, [settledHash, ownHash, loaded, anchorId]);

  const base2025Result = useMemo(() => runScenario(data, presetVotes(data, '2025')), [data]);
  const partyResult = useMemo(() => runScenario(data, sharesToVotes(data, shares)), [data, shares]);
  // The file's shape was checked when it arrived; a scenario that still fails shows the same
  // message as a failed fetch instead of taking the section down.
  const groupRun = useMemo(() => {
    if (!groups) return { result: null, failed: false };
    try {
      return { result: runGroupScenario(data, groups, groupMoves), failed: false };
    } catch {
      return { result: null, failed: true };
    }
  }, [data, groups, groupMoves]);
  const groupResult = groupRun.result;
  const groupsUnavailable = groupsFailed || groupRun.failed;
  // The votes, before any rule changes. Until the group file is in, the groups show 2025's.
  const votes: ScenarioResult = mode === 'groups' ? groupResult ?? base2025Result : partyResult;
  const result = useMemo(() => applyRules(data, votes, rules), [data, votes, rules]);
  // What the scenario is compared with: 2025, with the parties of a joint list added up.
  const base = useMemo(() => joinLists(base2025Result, rules.joint), [base2025Result, rules.joint]);
  // The votes that elect nobody without the national circle, for the sentence that compares.
  const withoutNational = useMemo(() => applyRules(data, votes, { ...rules, national: 0 }).unrepresented, [data, votes, rules]);

  const pct = (v: number) => formatElectionPercent(v, locale);
  const num = (v: number) => formatElectionNumber(v, locale);
  const signed = (v: number) => formatSignedNumber(v, locale);
  const seatsOf = (r: ScenarioResult, list: string) => r.totals[list] ?? 0;
  // One row a list: a joint list in its first party's place, its parties' shares added up.
  const joinedAs = (party: string) => {
    const group = rules.joint.find(g => g.includes(party));
    return group ? jointKey(group) : party;
  };
  const lists = Array.from(new Set([...data.movable, ...data.fixed].map(p => joinedAs(p))));
  const shareOf = (r: ScenarioResult, list: string) => listParties(list).reduce((a, p) => a + (r.national[p] ?? 0), 0);
  // The small lists' seats together, for the row and the slider that hold their votes together.
  const othersSeats = Object.entries(result.totals).reduce((a, [p, n]) => a + (lists.includes(p) ? 0 : n), 0);

  const changedCircles = result.circles
    .map((c, i) => ({ name: c.name, diff: circleChanges(c, base.circles[i]) }))
    .filter(c => c.diff.length > 0);

  const lastSeatRows: LastSeatRow[] = result.circles.map((c, i) => ({
    circle: c.name,
    seats: c.seats,
    list: c.lastSeat.list,
    runnerUp: c.lastSeat.runnerUp,
    fixed: c.fixed,
    changed: c.lastSeat.list !== base.circles[i].lastSeat.list,
  }));

  const seatText = (p: string) => {
    const d = seatsOf(result, p) - seatsOf(base, p);
    return `${listName(p, locale)} ${num(seatsOf(result, p))}${d ? ` (${signed(d)})` : ''}`;
  };
  const shown = inSeatOrder(result.totals, base.totals);
  const summary = `${pt ? 'Deputados neste cenário' : 'Seats in this scenario'}, ${shown.map(seatText).join(', ')}.`;
  const settledSummary = useSettled(summary, SETTLE_MS);
  const changes = shown.filter(p => seatsOf(result, p) !== seatsOf(base, p));

  const changed = !sameRules(rules, TODAY) || (mode === 'groups' ? activeMoves.length > 0 : !sameShares(shares, base2025));
  // Back to 2025 in both modes, so the other mode does not keep a scenario the reader thinks is gone.
  const reset = () => {
    setGroupMoves([BLANK_MOVE]);
    setShares(base2025);
    setRules(TODAY);
  };
  const presetOptions = [
    { value: '2025', label: '2025' },
    ...Object.keys(data.presets).sort().reverse().map(y => ({ value: y, label: y })),
  ];
  const preset = presetOptions.find(o => sameShares(shares, presetShares(data, o.value)))?.value ?? '';

  const changeMove = (i: number, m: GroupMove) => setGroupMoves(list => list.map((x, j) => (j === i ? { ...m, share: Math.min(100, Math.max(0, m.share)) } : x)));
  const addMove = () => setGroupMoves(list => [...list, BLANK_MOVE].slice(0, MAX_GROUP_MOVES));
  const removeMove = (i: number) => setGroupMoves(list => (list.length > 1 ? list.filter((_, j) => j !== i) : [BLANK_MOVE]));
  // An example replaces moves that move nothing yet, and otherwise joins them.
  const example = (m: GroupMove) => setGroupMoves(list => (list.every(x => !(x.share > 0)) ? [m] : [...list, m].slice(0, MAX_GROUP_MOVES)));

  const labelClass = 'mb-1 block text-xs font-semibold text-graphite';

  // The lists' colours with their seats: under the parliament, or under the seat map.
  // The seat map's width: its labels (LABEL_SIZE units) never print below 12px, and
  // its height is held to a share of the screen, so the controls stay near it.
  const mapFrame = {
    '--seat-map-min': `${Math.ceil((SEAT_MAP.width * 12) / LABEL_SIZE)}px`,
    '--seat-map-ratio': `${(SEAT_MAP.width / (rules.national > 0 ? nationalRow(rules.national).height : SEAT_MAP.height)).toFixed(4)}`,
  } as CSSProperties;
  const legend = (
    <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm tabular-nums">
      {shown.map(p => {
        const d = seatsOf(result, p) - seatsOf(base, p);
        return (
          <li key={p} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5" style={{ backgroundColor: listColor(p) }} />
            <span className="text-ink">{listName(p, locale)}</span>
            <span className="font-bold text-ink">{num(seatsOf(result, p))}</span>
            {d !== 0 && <span className="font-semibold text-ink">{signed(d)}</span>}
          </li>
        );
      })}
    </ul>
  );

  const changeList = (
    <ul className="divide-y divide-grid text-sm tabular-nums">
      {changedCircles.map(c => (
        <li key={c.name} className="flex flex-wrap gap-x-3 py-1.5">
          <span className="min-w-[7.5rem] font-semibold text-ink">{circleName(c.name, locale)}</span>
          <span className="text-ink">{c.diff.map(x => `${listName(x.list, locale)} ${signed(x.d)}`).join(', ')}</span>
        </li>
      ))}
    </ul>
  );

  const nationalCircle = result.compensation
    && <NationalCircle result={result} without={withoutNational.share} locale={locale} />;

  // Seat sums and the circles that change: under the parliament from 1024px, after the controls on a phone.
  const details = (
    <>
      <div>
        <p className="border-b border-ink pb-1 text-xs font-semibold text-graphite">
          {pt ? `Somas de deputados (maioria aos ${MAJORITY})` : `Seat sums (majority at ${MAJORITY})`}
        </p>
        <ul className="divide-y divide-grid">
          {BLOCS.map(b => {
            // A joint list counts whole, so a sum names every party that comes with it.
            const own = lists.filter(l => listParties(l).some(p => b.lists.includes(p)));
            const parties = Array.from(new Set([...b.lists, ...own.flatMap(listParties)]));
            const now = own.reduce((a, l) => a + seatsOf(result, l), 0);
            const before = own.reduce((a, l) => a + seatsOf(base, l), 0);
            return (
              <li key={b.key} className="flex min-h-10 items-center justify-between gap-3 text-sm tabular-nums">
                <span className="min-w-0 text-ink">{parties.map(p => listName(p, locale)).join(' + ')}</span>
                <span className="flex items-center gap-3">
                  <span className="text-right">
                    <span className="font-bold text-ink">{num(now)}</span>
                    {now >= MAJORITY && <span className="ml-1 font-semibold text-ink">{pt ? 'maioria' : 'majority'}</span>}
                  </span>
                  <BlocBar value={now} before={before} />
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-xs text-graphite">
          {pt ? `A barra vazia é o cenário, o quadrado preto marca 2025 e o traço marca os ${MAJORITY} da maioria.` : `The hollow bar is the scenario, the black square marks 2025 and the line marks the ${MAJORITY} needed for a majority.`}
        </p>
      </div>

      {nationalCircle}

      {result.compensation ? (
        // Every circle gives up seats to the national one, so the list of changes is long: it folds.
        <Disclosure summary={pt ? 'O que muda em cada círculo' : 'What changes in each district'}>{changeList}</Disclosure>
      ) : (
        <div>
          <p className="border-b border-ink pb-1 text-xs font-semibold text-graphite">{pt ? 'Onde mudam os deputados' : 'Where seats change'}</p>
          {changedCircles.length === 0
            ? <p className="py-2 text-sm text-graphite">{pt ? 'Nenhum deputado muda face a 2025.' : 'No seat changes from 2025.'}</p>
            : changeList}
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={labelClass} aria-hidden="true">{pt ? 'Mudar o voto' : 'Change the vote'}</p>
          <ChoiceGroup
            label={pt ? 'Mudar o voto' : 'Change the vote'}
            options={[
              { value: 'parties' as Mode, label: pt ? 'Por partido' : 'By party' },
              { value: 'groups' as Mode, label: pt ? 'Por grupo de eleitores' : 'By voter group' },
            ]}
            value={mode}
            onChange={setMode}
          />
        </div>
        {changed && <Action variant="secondary" onClick={reset}>{pt ? 'Voltar a 2025' : 'Reset to 2025'}</Action>}
      </div>

      {/* From 1280px the seat map takes the wider column, so it can sit beside its panel. */}
      <div className={`grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12 ${view === 'map' ? 'xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : 'xl:grid-cols-2'}`}>
        {/* The parliament: first on a phone, beside the controls (and in view while they
            scroll) from 1024px. */}
        <div className="min-w-0 lg:order-2">
          {/* The seat map and its panel are too tall to stay in view beside the controls until
              they sit side by side, from 1280px. */}
          <div className={`space-y-5 ${view === 'parliament' ? 'lg:sticky lg:top-20' : 'xl:sticky xl:top-20'}`}>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="text-xs font-semibold text-graphite">{sameRules(rules, TODAY)
                  ? (pt ? 'Com estes votos' : 'With these votes')
                  : (pt ? 'Com estes votos e estas regras' : 'With these votes and these rules')}</p>
                <ChoiceGroup
                  label={pt ? 'Ver os deputados' : 'Show the seats'}
                  options={[
                    { value: 'parliament' as View, label: pt ? 'Parlamento' : 'Parliament' },
                    { value: 'map' as View, label: pt ? 'Por círculo' : 'By district' },
                  ]}
                  value={view}
                  onChange={setView}
                />
              </div>
              {view === 'parliament' ? (
                <div className="mx-auto mt-2 max-w-[26rem]">
                  <Hemicycle seats={result.totals} majority={MAJORITY} caption={pt ? 'para a maioria' : 'for a majority'} />
                </div>
              ) : (
                <div className="mt-3 xl:grid xl:grid-cols-[auto_minmax(0,1fr)] xl:gap-5">
                  <div className={styles.mapFrame} style={mapFrame}>
                    <SeatMap result={result} base={base} selected={circle} onSelect={setCircle} locale={locale} />
                    {legend}
                    <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-graphite">
                      <RingKey />
                      {pt ? 'O contorno preto marca os deputados que mudam de partido face a 2025.' : 'A black outline marks each seat that changes party from 2025.'}
                    </p>
                    {result.compensation && (
                      <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-graphite">
                        <LeftKey />
                        {pt ? 'Os quadrados vazios marcam os lugares que cada círculo perde para o círculo nacional.' : 'Hollow squares mark the seats each district loses to the national district.'}
                      </p>
                    )}
                    <p className="mt-1 text-balance text-center text-xs text-graphite">
                      {pt ? 'A posição do quadrado dentro do círculo eleitoral não indica onde se votou.' : 'A square’s position inside a district does not show where votes were cast.'}
                    </p>
                  </div>
                  <div className="mt-4 xl:mt-0">
                    <CirclePanel result={result} base={base} selected={circle} onSelect={setCircle} locale={locale} />
                    {nationalCircle && <div className="mt-5 hidden lg:block">{nationalCircle}</div>}
                  </div>
                </div>
              )}
              {view === 'parliament' && legend}
              {/* What a screen reader hears once the scenario settles; the drawing above is hidden from it. */}
              <p aria-live="polite" className="sr-only">{settledSummary}</p>
            </div>

            {view === 'parliament' && <div className="hidden space-y-5 lg:block">{details}</div>}
          </div>
        </div>

        {/* The controls. */}
        <div className="min-w-0 lg:order-1">
          {mode === 'groups' ? (
            groupsUnavailable ? (
              <div className="space-y-3">
                <p className="max-w-[72ch] text-sm text-graphite">
                  {pt ? 'Não foi possível carregar os grupos.' : 'The groups could not be loaded.'}
                </p>
                {/* A failed request is asked again (the effect above refetches once the flag clears);
                    a scenario that failed with the file in hand is undone by "Voltar a 2025". */}
                {groupsFailed && (
                  <Action variant="secondary" onClick={() => setGroupsFailed(false)}>{pt ? 'Tentar de novo' : 'Try again'}</Action>
                )}
              </div>
            ) : (
              <GroupMovesPanel
                groups={groups}
                options={groupOptions}
                moves={groupMoves}
                moved={groupResult?.moved ?? []}
                onChange={changeMove}
                onAdd={addMove}
                onRemove={removeMove}
                onExample={example}
                locale={locale}
                methodHref={groupsMethodHref}
              />
            )
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm text-graphite">{pt ? 'Partir de' : 'Start from'}</span>
                <ChoiceGroup
                  label={pt ? 'Partir dos votos de' : 'Start from the vote of'}
                  options={presetOptions}
                  value={preset}
                  onChange={p => setShares(presetShares(data, p))}
                />
              </div>
              <PartySliders
                lists={data.movable}
                others={data.others}
                joint={rules.joint}
                shares={shares}
                base={base2025}
                seats={{ ...result.totals, [data.others]: othersSeats }}
                seatsBase={base.totals}
                onChange={(list, v) => setShares(s => setShare(data, s, list, v))}
                locale={locale}
              />
              <p className="max-w-[68ch] text-sm text-graphite">
                {pt
                  ? 'Quando um partido sobe, os outros descem na proporção do que têm. O JPP mantém a votação de 2025 na Madeira e as outras listas só elegem num círculo nacional.'
                  : 'When one party rises, the others fall in proportion to their share. JPP keeps its 2025 vote in Madeira, and other lists win seats only in a national district.'}
                {preset && preset !== '2025' && (pt
                  ? ` As percentagens nacionais de ${preset} aplicam-se à geografia de 2025, pelo que o parlamento difere do de ${preset}.`
                  : ` The ${preset} national shares are applied to 2025 district geography, so they do not reproduce the ${preset} parliament.`)}
              </p>
              <Disclosure summary={pt ? 'Como o voto nacional se distribui pelos círculos' : 'How the national vote is spread across districts'}>
                <p className="mt-1 max-w-[68ch] text-sm text-graphite">
                  {pt
                    ? 'Metade de cada mudança nacional distribui-se pelos 20 círculos do território em proporção ao voto de 2025 e a outra metade por igual, seguindo-se o método de Hondt. Mesmo com o voto nacional certo, esta regra deu a outro partido entre 3 e 8 dos 226 deputados em cada eleição de 2019 a 2025. A emigração fica como em 2025.'
                    : 'Half of each national shift goes to the 20 home districts in proportion to 2025 votes and the other half evenly, followed by D’Hondt in each district. Even with the exact national vote, this rule gave 3 to 8 of the 226 home seats to another party in each election from 2019 to 2025. Emigration stays as in 2025.'}
                </p>
              </Disclosure>
            </div>
          )}

          <div className="mt-8"><RulesPanel rules={rules} onChange={setRules} locale={locale} methodHref={rulesMethodHref} /></div>

          {/* On a phone the parliament is above the controls: this line keeps its changes in
              view while the reader works below it. */}
          <div className="sticky bottom-0 z-10 mt-4 border-t border-ink bg-paper py-2 lg:hidden" aria-hidden="true">
            <SeatStrip seats={result.totals} />
            <p className="mt-1 text-sm tabular-nums text-ink">
              {changes.length === 0
                ? (pt ? 'Deputados como em 2025' : 'Seats as in 2025')
                : changes.map(p => `${listName(p, locale)} ${num(seatsOf(result, p))} (${signed(seatsOf(result, p) - seatsOf(base, p))})`).join(', ')}
            </p>
          </div>
        </div>
        <div className="min-w-0 space-y-5 lg:hidden">{details}</div>
      </div>

      <div className="space-y-1 border-t border-rule pt-2">
        <Disclosure summary={pt ? 'Votos e deputados por partido' : 'Votes and seats by party'}>
          <div className="scroll-cue mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={pt ? 'Votos e deputados por partido' : 'Votes and seats by party'}>
            <table className="min-w-full border-collapse text-sm tabular-nums">
              <caption className="sr-only">{pt ? 'Votos e deputados por partido, em 2025 e neste cenário' : 'Votes and seats by party, in 2025 and in this scenario'}</caption>
              <thead>
                <tr className="border-b border-ink text-xs font-semibold text-graphite">
                  <th scope="col" className="py-2 pr-3 text-left">{pt ? 'Partido' : 'Party'}</th>
                  <th scope="col" className="px-2 py-2 text-right">2025 (%)</th>
                  <th scope="col" className="px-2 py-2 text-right">{pt ? 'Cenário (%)' : 'Scenario (%)'}</th>
                  <th scope="col" className="px-2 py-2 text-right">{pt ? 'Deputados 2025' : '2025 seats'}</th>
                  <th scope="col" className="py-2 pl-2 text-right">{pt ? 'Cenário' : 'Scenario'}</th>
                </tr>
              </thead>
              <tbody>
                {[...lists, data.others].map(p => {
                  const isOthers = p === data.others;
                  const isFixed = data.fixed.includes(p);
                  const now = isOthers ? othersSeats : seatsOf(result, p);
                  const before = seatsOf(base, p);
                  return (
                    <tr key={p} className="border-b border-grid">
                      <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{listName(p, locale)}</th>
                      <td className="px-2 py-2 text-right text-graphite">{isFixed ? '—' : pct(shareOf(base, p))}</td>
                      <td className="px-2 py-2 text-right">{isFixed ? '—' : pct(shareOf(result, p))}</td>
                      <td className="px-2 py-2 text-right text-graphite">{isOthers ? '—' : num(before)}</td>
                      <td className="py-2 pl-2 text-right font-semibold">
                        {isOthers && now === 0 ? '—' : <>{num(now)}{now !== before && <span className="ml-1 font-normal">({signed(now - before)})</span>}</>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-graphite">
            {pt
              ? 'Percentagens dos votos em listas no território nacional. O JPP e os dois círculos da emigração ficam como em 2025.'
              : 'Vote shares for lists in Portugal. JPP and the two emigration districts stay as in 2025.'}
          </p>
        </Disclosure>
        <Disclosure summary={pt ? 'Último mandato por círculo' : 'Last seat by district'}>
          <div className="mt-2">
            <LastSeatsTable
              rows={lastSeatRows}
              locale={locale}
              caption={pt ? 'Último mandato de cada círculo neste cenário' : 'Each district’s last seat in this scenario'}
              votesHeading={pt ? 'Votos que faltariam' : 'Votes needed'}
              restLabel={pt ? 'Ver os restantes círculos' : 'Show the remaining districts'}
              fixedNote={pt ? 'como em 2025' : 'as in 2025'}
            />
          </div>
        </Disclosure>
      </div>
    </div>
  );
}
