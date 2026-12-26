/**
 * Every link preview of the site: the finding of a page, one drawing and the signature, for the
 * card that X, Bluesky, LinkedIn, WhatsApp or iMessage show under a link. Each builder reads the
 * same loaders and headlines as its page, so a preview never says something the page does not. A
 * page with none of its own takes its section's, then the site's (`src/lib/previews.ts`).
 */
import { formatElectionNumber, formatElectionShortDate } from '@/lib/election-display';
import { countedText, nightFinding, nightTitle } from '@/lib/election-night';
import { brandLine } from '@/lib/brand/descriptor';
import { partyColors } from '@/lib/config/colors';
import { PARLIAMENTARY_2025, PARLIAMENTARY_2025_SEATS, PRESIDENTIAL_2026_SECOND_ROUND_DATE, PRESIDENTIAL_2026_VOTES } from '@/lib/config/elections';
import { homepageConfig } from '@/lib/config/homepage';
import { ligaTeamSlugs, teamColorOnPaper, teamDisplayName, teamPhoneName } from '@/lib/config/football';
import { POPULATION_RELEASE, POPULATION_ROUTES } from '@/lib/config/population';
import { isInside, recordTitle, runoffLines, seatLines } from '@/lib/forecast-record';
import { titleFinding } from '@/lib/football-finding';
import { formatDecimal, formatInteger, formatKickoff, formatOrdinal, formatPercent, formatShortDate, formatSigned, matchLabel } from '@/lib/football-format';
import { getMDXArticlesByLocale } from '@/lib/mdx-articles';
import { MUNICIPALITIES_HUB } from '@/lib/municipalities/routes';
import { aheadNow, hubTitle } from '@/lib/municipalities/hub';
import { partyName } from '@/lib/nowcast-copy';
import { openTally } from '@/lib/nowcast-districts';
import { HISTORY_PATH, historyTitle } from '@/lib/nowcast-history';
import { hundredTitle } from '@/lib/nowcast-outcomes';
import { governSums, groupLabel, nowcastOverview, type AvailableNowcast } from '@/lib/nowcast-overview';
import { openSeats } from '@/lib/nowcast-seats';
import { inOffice } from '@/lib/popularity';
import { governmentTitle, shortName } from '@/lib/popularity-copy';
import { formatCount } from '@/lib/population/format';
import { formatErrorPercent } from '@/lib/population/labels';
import { ANSWERS as COUPLE_ANSWERS, PAGE as COUPLES_PAGE, finding as coupleFinding } from '@/lib/couples/copy';
import { OPENING as COUPLES_OPENING, partnersOf } from '@/lib/couples/couples';
import { finding as crossFinding, WORDS as CROSS_WORDS } from '@/lib/crosses/copy';
import { bandLabels, finding as homesFinding } from '@/lib/homes/copy';
import { bandCuts, bandOf, FEWEST, READY, readQuestion } from '@/lib/homes/question';
import { indexPlaces, ofRegion, regionSlug } from '@/lib/population/places';
import { clubHeadline, gameHeadline, gaveWords, type Chances, type PreviewLocale } from '@/lib/preview-words';
import { inSeatOrder } from '@/lib/simulator/hemicycle';
import { trendImage } from '@/lib/social/images';
import { loadElectionNight, loadForecastData, loadLegislativeNowcast, loadNowcastHistory, loadPopularity, loadSecondRoundData, loadVoteTransfers, loadVoterGroups } from '@/lib/utils/data-loader';
import { loadLigaData, loadLigaHistorical, loadLigaPlayersDetail, loadPlayedFixtures, loadSeasonReview, loadUpcomingFixtures } from '@/lib/utils/football-data-loader';
import { loadForecastRecord } from '@/lib/utils/forecast-record-loader';
import { loadNowcastHundred } from '@/lib/utils/home-loader';
import { loadCouples, loadCross, loadHomes, loadPopulationMeta, loadPopulationPlaces } from '@/lib/utils/population-data-loader';
import { loadHubRows, loadNowcastFigures, pollDots } from '@/lib/utils/social-loader';
import { drawnParties, hundred as hundredVoters } from '@/lib/vote-transfers';
import { groupName, transfersTitle } from '@/lib/vote-transfers-copy';
import { ALL, readGroup, type Level } from '@/lib/voter-groups';
import { bandHead, LEVEL_HEADS, pageTitle } from '@/lib/voter-groups-copy';
import { GRAPHITE, PREVIEW, sidePreview, text, widePreview, type Image } from './canvas.mts';
import { bands, bandScale, coupon, figures, grid, hemicycle, key, lines, oneOut, parishMap, places, ranking, regionMap, seatMap, sumBars, tallies, threeWay } from './preview-drawings.mts';
import { hundredSquares, municipalityMap, trendDrawing } from './posts.mts';

export interface Preview { route: string; title: string; alt: string; image: () => Image }

const OTHER = '#c4c4c4', AWAY = '#8a8a8a';
const color = (party: string) => (partyColors as Record<string, string>)[party] ?? (party === 'ABST' ? AWAY : OTHER);
const NOWCAST = '/eleicoes/proximas-legislativas';

/** The first images of a preview share their words with its alt text: the headline, then what is drawn. */
const preview = (route: string, title: string, shows: string, image: () => Image): Preview => ({ route, title, alt: `${title}. ${shows}`, image });

/* ---------------------------------------------------------- the nowcast --- */

async function nowcastPreviews(nowcast: AvailableNowcast, locale: PreviewLocale): Promise<Preview[]> {
  const pt = locale === 'pt', { file } = nowcast;
  const overview = nowcastOverview(nowcast, locale);
  const asOf = formatElectionShortDate(file.run.as_of, locale);
  const top = overview.rows.slice(0, 3);
  const since = (r: (typeof top)[number]) => {
    const diff = r.seats - (r.before ?? r.seats);
    if (r.before === null) return '';
    if (diff === 0) return pt ? `como em ${overview.prevYear}` : `as in ${overview.prevYear}`;
    return pt ? `${formatSigned(diff, locale, 0)} que em ${overview.prevYear}` : `${formatSigned(diff, locale, 0)} on ${overview.prevYear}`;
  };
  const seatsNow = pt ? 'Deputados se as eleições fossem hoje' : 'Seats if the election were today';
  const out: Preview[] = [preview(NOWCAST, overview.title, `${seatsNow}: ${top.map(r => `${partyName(r.party)} ${r.seats}`).join(', ')}.`,
    () => widePreview({ title: overview.title, foot: `${seatsNow}, ${asOf}`, draw: box => figures(top.map(r => ({ name: partyName(r.party), value: String(r.seats), note: since(r), color: color(r.party) })), box) }))];

  const hundred = await loadNowcastHundred(nowcast);
  if (hundred && homepageConfig().mode === 'nowcast') {
    const title = hundredTitle(hundred, locale);
    const groups = [...hundred.first.map(f => ({ name: partyName(f.party), color: color(f.party), count: f.count })), ...(hundred.tie ? [{ name: pt ? 'Empate' : 'Tie', color: OTHER, count: hundred.tie }] : [])];
    out.push(preview('/', title, pt ? 'Cem quadrados, um por resultado possível.' : 'A hundred squares, one for each possible result.',
      () => sidePreview({ title, date: asOf, split: 626, draw: box => hundredSquares(box.x, box.y, box.bottom - box.y, groups) })));
  }

  const past = await loadNowcastFigures(nowcast);
  if (past) {
    const trend = trendImage(past, file.trend, pollDots(nowcast), locale);
    if (trend.kind === 'trend') {
      out.push(preview(`${NOWCAST}/sondagens`, trend.title, trend.alt.slice(trend.title.length + 2),
        () => widePreview({ title: trend.title, foot: pt ? `${file.polls.length} sondagens, em % dos votos` : `${file.polls.length} polls, % of the vote`, draw: box => trendDrawing(trend, { ...box, y: box.y - 8 }, { size: 28, stroke: 7, labels: 190 }) })));
    }
  }

  // The heading of the page is who comes first, as on the homepage; the preview has what else it answers.
  const govern = governSums(nowcast.seats.seats, nowcast.majorities, locale);
  const sums = [...govern.sums].sort((a, b) => b.total - a.total).slice(0, 3);
  const bySeats = new Map(nowcast.seats.seats.map(s => [s.party, s.seats]));
  out.push(preview(`${NOWCAST}/deputados`, govern.title, sums.map(s => `${groupLabel(s.parties, locale)} ${s.total}`).join('; ') + '.',
    () => widePreview({ title: govern.title, foot: pt ? 'A linha preta são os 116 deputados da maioria' : 'The black line is a majority, 116 seats',
      draw: box => sumBars(sums.map(s => ({ name: groupLabel(s.parties, locale), parts: s.parties.map(p => ({ color: color(p), value: bySeats.get(p) ?? 0 })) })), 116, Math.max(150, ...sums.map(s => s.total)), box) })));

  if (nowcast.circles) {
    const circles = nowcast.circles, { open, seats } = openTally(circles);
    const title = pt ? `${open} dos ${seats} lugares no Parlamento estão em aberto` : `${open} of the ${seats} seats in parliament are open`;
    const totals = nowcast.seats.seats.filter(s => s.seats > 0).sort((a, b) => b.seats - a.seats).slice(0, 4);
    out.push(preview(`${NOWCAST}/circulos`, title, pt ? 'Mapa dos distritos com um quadrado por deputado, vazio quando está em aberto.' : 'Map of the districts with a square for each seat, hollow when it is open.',
      () => sidePreview({ title, date: asOf, split: 680, under: box => key(totals.map(s => ({ name: partyName(s.party), color: color(s.party), value: s.seats })), box, { size: 34 }),
        draw: box => seatMap(circles.map(c => { const free = openSeats(c); return { name: c.name, seats: c.seats.map(s => ({ color: color(s.party), open: free.includes(s) })) }; }), { ...box, y: 28, bottom: 602 }) })));
  }

  const rows = await loadHubRows(locale);
  const place = (route: string) => {
    const now = aheadNow(rows);
    const title = hubTitle(rows, String(overview.prevYear), locale);
    return preview(route, title, pt ? 'Mapa dos 308 concelhos pela cor do partido da frente.' : 'Map of the 308 municipalities in the colour of the party ahead.',
      () => sidePreview({ title, date: asOf, split: 700, under: box => key(now.slice(0, 4).map(a => ({ name: partyName(a.party), color: color(a.party), value: a.places })), box, { size: 34 }),
        draw: () => municipalityMap(Object.fromEntries(rows.map(r => [r.code, color((r.now ?? r.before).party)])), 760, 24, 582) }));
  };
  out.push(place(MUNICIPALITIES_HUB));

  const history = await loadNowcastHistory();
  if (history && history.length > 1) {
    const title = historyTitle(history, locale), oldest = [...history].reverse();
    const parties = top.map(r => r.party), day = (iso: string) => Date.parse(iso) / 86_400_000;
    const values = oldest.flatMap(e => parties.map(p => e.parties[p]?.seats[0] ?? 0));
    const [lo, hi] = [Math.floor(Math.min(...values) / 10) * 10, Math.ceil(Math.max(...values) / 10) * 10];
    out.push(preview(HISTORY_PATH, title, pt ? 'Deputados dos três maiores partidos em cada estimativa publicada.' : 'Seats of the three largest parties in each published estimate.',
      () => widePreview({ title, foot: pt ? 'Deputados em cada estimativa' : 'Seats in each estimate',
        draw: box => lines(parties.map(p => ({ name: partyName(p), color: color(p), end: String(history[0].parties[p].seats[0]), points: oldest.map(e => [day(e.date), e.parties[p]?.seats[0] ?? 0] as const) })),
          { min: lo, max: hi, ticks: Array.from({ length: Math.round((hi - lo) / 10) + 1 }, (_, i) => [lo + 10 * i, String(lo + 10 * i)] as const), from: formatElectionShortDate(oldest[0].date, locale), to: formatElectionShortDate(history[0].date, locale) }, box) })));
  }

  const transfers = await loadVoteTransfers();
  if (transfers) {
    const title = transfersTitle(transfers, locale), [party] = drawnParties(transfers);
    const parts = hundredVoters(transfers.to[party], party);
    out.push(preview(`${NOWCAST}/quem-mudou`, title, parts.filter(p => p.n > 0).map(p => `${groupName(p.party, locale)} ${p.n}`).join(', ') + '.',
      () => sidePreview({ title, date: asOf, split: 626, under: box => key(parts.filter(p => p.n > 0).sort((a, b) => b.n - a.n).slice(1).map(p => ({ name: groupName(p.party, locale), color: color(p.party), value: p.n })), box, { size: 30 }),
        draw: box => hundredSquares(box.x, box.y, box.bottom - box.y, parts.map(p => ({ color: color(p.party), count: p.n }))) })));
  }
  return out;
}

/* ------------------------------------------------------- the elections --- */

async function electionPreviews(locale: PreviewLocale): Promise<Preview[]> {
  const pt = locale === 'pt';
  const out: Preview[] = [];
  const official = Object.fromEntries(Object.entries(PARLIAMENTARY_2025_SEATS));
  const simulator = pt ? 'Muda os votos de 2025 e vê quem ganha deputados' : 'Move the 2025 votes and see who gains seats';
  out.push(preview('/eleicoes/simulador', simulator, pt ? 'O Parlamento eleito em 2025, um quadrado por deputado.' : 'The parliament elected in 2025, one square for each seat.',
    () => sidePreview({ title: simulator, split: 560, draw: box => hemicycle(inSeatOrder(official).map(p => ({ color: color(p), count: official[p] })), '2025', { ...box, x: box.x - 6, width: box.width + 40, bottom: 560 }) })));

  const [archive, second] = await Promise.all([loadForecastData(), loadSecondRoundData()]);
  if (archive.seatData.length > 0) {
    const rows = seatLines(archive.seatData, ['AD', 'PS', 'CH', 'IL', 'L'], PARLIAMENTARY_2025_SEATS, color).slice(0, 4);
    const first = rows[0];
    const title = pt ? `Em 2025 prevíamos ${first.forecast} deputados para a ${partyName(first.name)}, que elegeu ${first.result}` : `In 2025 we forecast ${first.forecast} seats for ${partyName(first.name)}, which won ${first.result}`;
    const card = preview('/eleicoes/legislativas', title, pt ? 'Previsão com margem de 90% e o resultado como quadrado preto.' : 'Forecast with its 90% margin and the result as a black square.',
      () => widePreview({ title, foot: pt ? `Previsão e resultado de ${formatElectionShortDate(PARLIAMENTARY_2025.date, locale)}` : `Forecast and result, ${formatElectionShortDate(PARLIAMENTARY_2025.date, locale)}`,
        draw: box => bands(rows.map(r => ({ name: partyName(r.name), lo: r.low, md: r.forecast, hi: r.high, result: r.result, value: String(r.result) })), Math.max(...rows.map(r => Math.max(r.high, r.result))) * 1.04, box) }));
    out.push(card);
  }
  const record = await loadForecastRecord();
  if (record.length > 0) {
    const title = recordTitle(record, locale);
    const names: Record<string, string> = pt
      ? { 'parliamentary-2025': 'Legislativas 2025', 'presidential-2026-first': 'Presidenciais, 1.ª volta', 'presidential-2026-second': 'Presidenciais, 2.ª volta' }
      : { 'parliamentary-2025': 'Parliament 2025', 'presidential-2026-first': 'President, first round', 'presidential-2026-second': 'President, runoff' };
    const foot = pt ? 'Um quadrado por resultado, cheio se ficou na margem' : 'One square per result, filled when within the margin';
    out.push(preview('/eleicoes/arquivo', title, `${foot}.`, () => widePreview({ title, foot, draw: box => tallies(record.map(f => ({ name: names[f.id] ?? f.id, inside: f.rows.slice(0, f.independent).map(isInside) })), box) })));
  }
  if (second.simulations) {
    const rows = runoffLines(second.simulations.candidates, PRESIDENTIAL_2026_VOTES.second);
    const [winner] = rows, surname = (name: string) => name.split(' ').at(-1)!;
    const n = (v: number) => `${formatElectionNumber(v, locale)}%`;
    const title = pt ? `Prevíamos ${n(winner.forecast)} para ${winner.name}, que ganhou com ${n(winner.result)}` : `We forecast ${n(winner.forecast)} for ${winner.name}, who won with ${n(winner.result)}`;
    const date = formatElectionShortDate(PRESIDENTIAL_2026_SECOND_ROUND_DATE, locale);
    out.push(preview('/eleicoes/presidenciais', title, pt ? 'Previsão com margem de 90% e o resultado como quadrado preto.' : 'Forecast with its 90% margin and the result as a black square.',
      () => widePreview({ title, foot: pt ? `Previsão e resultado da 2.ª volta, ${date}` : `Runoff forecast and result, ${date}`, draw: box => bands(rows.map(r => ({ name: surname(r.name), lo: r.low, md: r.forecast, hi: r.high, result: r.result, value: n(r.result) })), 100, box) })));
  }

  const { replay } = await loadElectionNight();
  const finding = nightFinding(replay, 0.08);
  if (finding) {
    const title = pt ? 'Vê quem está a ganhar enquanto se contam os votos' : 'See who is winning as the votes are counted';
    const at = countedText(finding.at, locale), n = (v: number) => `${Math.round(v)}%`;
    out.push(preview('/eleicoes/noite-eleitoral', title, `${nightTitle(finding, locale)}.`,
      () => widePreview({ title, foot: pt ? `${partyName(finding.party)} em 2025, com ${at} dos votos apurados` : `${partyName(finding.party)} in 2025, with ${at} of the vote counted`, draw: box => figures([
        { name: pt ? 'Contagem' : 'Count', value: n(finding.count), color: AWAY }, { name: pt ? 'Projeção' : 'Projection', value: n(finding.projection), color: color(finding.party) }, { name: pt ? 'Resultado' : 'Result', value: n(finding.result), color: '#111111' },
      ], { ...box, bottom: 540 }) })));
  }

  const ratings = await loadPopularity();
  if (ratings) {
    const title = governmentTitle(ratings, locale), months = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7));
    const { now, before } = inOffice(ratings.governments);
    const all = ratings.governments.holders, final = all.at(-1)!.line.at(-1)!;
    out.push(preview('/eleicoes/popularidade', title, pt ? `Avaliação de cada governo desde ${all[0].start.slice(0, 4)}.` : `Rating of each government since ${all[0].start.slice(0, 4)}.`,
      () => widePreview({ title, foot: pt ? 'Avaliações positivas em cada 100' : 'Positive ratings out of 100', draw: box => lines(all.map(h => ({
        name: h === now ? shortName(h.person) : '', tag: h === before ? shortName(h.person) : '', color: color(h.party ?? ''), end: String(Math.round(final.good)),
        width: h === now || h === before ? 9 : 5, points: h.line.map(l => [months(l.month), l.good] as const),
      })), { max: 80, ticks: [[0, ''], [50, '50']], from: all[0].start.slice(0, 4), to: final.month.slice(0, 4) }, box) })));
  }

  const voters = await loadVoterGroups();
  if (voters) {
    const title = pageTitle(voters, locale);
    const rows = (voters.levels as Level[]).map(edu => ({ name: LEVEL_HEADS[edu][locale], cells: voters.bands.map(b => {
      const r = readGroup(voters, { sex: ALL, band: b, edu });
      return (r.clear ? [color(r.parties[0].list)] : [color(r.parties[0].list), color(r.parties[1].list)]) as [string, string?];
    }) }));
    out.push(preview('/eleicoes/quem-votou-em-quem', title, pt ? 'O partido mais votado em 2025 por idade e escolaridade.' : 'The most voted party in 2025 by age and education.',
      () => widePreview({ title, foot: pt ? 'O partido mais votado em 2025 em cada grupo' : 'The most voted party in each group, 2025', draw: box => grid(rows, voters.bands.map(b => bandHead(b, locale)), { ...box, y: box.y - 4 }) })));
  }
  return out;
}

/* ------------------------------------------------------------- the Liga --- */

const LIGA = '/desporto/liga';
const triple = (f: { p_home: number | null; p_draw: number | null; p_away: number | null }): Chances | null =>
  (f.p_home === null || f.p_draw === null || f.p_away === null ? null : [f.p_home, f.p_draw, f.p_away]);

async function ligaPreviews(locale: PreviewLocale): Promise<Preview[]> {
  const pt = locale === 'pt';
  const [{ prediction }, history, upcoming, played, detail, review] = await Promise.all([loadLigaData(), loadLigaHistorical(), loadUpcomingFixtures(), loadPlayedFixtures(), loadLigaPlayersDetail(), loadSeasonReview('2025-26')]);
  if (!prediction) return [];
  const out: Preview[] = [];
  const pct = (p: number) => `${formatPercent(p, locale)}%`.replace('%%', '%');
  const round = pt ? `depois da jornada ${prediction.matchday}` : `after matchday ${prediction.matchday}`;
  const ranked = [...prediction.table].sort((a, b) => b.p_champion - a.p_champion);
  const top = ranked.slice(0, 3);

  if (history.length > 1) {
    const title = titleFinding(top[0].team, top[0].p_champion, locale);
    out.push(preview(LIGA, title, `${pt ? 'Hipóteses de título' : 'Title chances'}: ${top.map(r => `${teamDisplayName(r.team)} ${pct(r.p_champion)}`).join(', ')}.`,
      () => widePreview({ title, foot: pt ? `Hipóteses de título, ${round}` : `Title chances, ${round}`,
        draw: box => lines(top.map(r => ({ name: teamPhoneName(r.team), color: teamColorOnPaper(r.team), end: pct(r.p_champion), points: history.map(md => [md.matchday, md.table.find(x => x.team === r.team)?.p_champion ?? 0] as const) })),
          { max: Math.max(0.5, Math.ceil(4 * Math.max(...history.flatMap(md => top.map(r => md.table.find(x => x.team === r.team)?.p_champion ?? 0)))) / 4), ticks: [[0, ''], [0.25, '25%'], [0.5, '50%'], [0.75, '75%'], [1, '100%']].filter(([v]) => Number(v) <= Math.max(0.5, Math.ceil(4 * Math.max(...history.flatMap(md => md.table.map(x => x.p_champion)))) / 4)) as Array<[number, string]>,
            from: pt ? 'pré-época' : 'pre-season', to: pt ? `jornada ${prediction.matchday}` : `matchday ${prediction.matchday}` }, box) })));
  }

  for (const row of prediction.table) {
    const probs = prediction.position_probs?.[row.team];
    if (!probs?.length) continue;
    const title = clubHeadline(row.team, row, probs, locale);
    out.push(preview(`${LIGA}/${ligaTeamSlugs[row.team]}`, title, pt ? 'Hipóteses de acabar em cada lugar da tabela.' : 'Chance of finishing in each place of the table.',
      () => widePreview({ title, foot: pt ? `Onde pode acabar, ${round}` : `Where they can finish, ${round}`, draw: box => places(probs, teamColorOnPaper(row.team), n => formatOrdinal(n, locale), box) })));
  }

  const outcomes = (home: string, away: string) => [teamPhoneName(home), pt ? 'Empate' : 'Draw', teamPhoneName(away)] as const;
  for (const f of upcoming) {
    const p = triple(f);
    if (!p) continue;
    const title = gameHeadline(f.home, f.away, p, locale);
    out.push(preview(`${LIGA}/jogo/${f.slug}`, title, `${matchLabel(teamDisplayName(f.home), teamDisplayName(f.away))}: ${outcomes(f.home, f.away).map((n, i) => `${n} ${pct(p[i])}`).join(', ')}.`,
      () => widePreview({ title, foot: [pt ? `Jornada ${f.matchday}` : `Matchday ${f.matchday}`, f.kickoffConfirmed && f.kickoff ? formatKickoff(f.kickoff, locale) : ''].filter(Boolean).join(', '),
        draw: box => threeWay(p, outcomes(f.home, f.away), [pct(p[0]), pct(p[1]), pct(p[2])], box) })));
  }
  for (const f of played) {
    const p = triple(f), score = f.played!;
    const title = `${teamDisplayName(f.home)} ${score.home_goals}–${score.away_goals} ${teamDisplayName(f.away)}`;
    const when = [pt ? `Jornada ${f.matchday}` : `Matchday ${f.matchday}`, f.kickoff ? formatShortDate(f.kickoff, locale) : ''].filter(Boolean).join(', ');
    if (!p) {
      out.push(preview(`${LIGA}/jogo/${f.slug}`, title, when, () => widePreview({ title, foot: when, draw: box => figures([{ name: teamDisplayName(f.home), value: String(score.home_goals), color: teamColorOnPaper(f.home) }, { name: teamDisplayName(f.away), value: String(score.away_goals), color: teamColorOnPaper(f.away) }], box) })));
      continue;
    }
    const gave = gaveWords(f.home, f.away, score, p, locale), diff = Math.sign(score.home_goals - score.away_goals);
    out.push(preview(`${LIGA}/jogo/${f.slug}`, title, `${gave}.`,
      () => widePreview({ title, foot: when, draw: box => text(box.x, box.y + 30, gave, { size: 42, weight: 600, fill: GRAPHITE }) + threeWay(p, outcomes(f.home, f.away), [pct(p[0]), pct(p[1]), pct(p[2])], { ...box, y: box.y + 66 }, 1 - diff) })));
  }

  const next = upcoming.filter(f => !f.postponed && triple(f)).slice(0, 4);
  if (next.length === 4) {
    const title = pt ? 'Faz os teus prognósticos e compara-te com o modelo' : 'Make your picks and measure them against the model';
    out.push(preview(`${LIGA}/jogo-previsoes`, title, pt ? 'O favorito do modelo em quatro jogos da próxima jornada.' : 'The model’s favourite in four games of the next matchday.',
      () => widePreview({ title, foot: pt ? `O palpite do modelo, jornada ${next[0].matchday}` : `The model’s picks, matchday ${next[0].matchday}`,
        draw: box => coupon(next.map(f => { const p = triple(f)!; return { label: matchLabel(teamDisplayName(f.home), teamDisplayName(f.away)), pick: p.indexOf(Math.max(...p)) as 0 | 1 | 2 }; }), box) })));
  }

  if (detail?.players.length) {
    const byGoals = detail.players.slice(0, 4);
    const title = pt ? `${byGoals[0].player} lidera os finalizadores da Liga Portugal` : `${byGoals[0].player} leads the finishers of Liga Portugal`;
    const per90 = (v: number) => formatDecimal(v, locale, 2);
    out.push(preview(`${LIGA}/jogadores`, title, byGoals.map(p => `${p.player} ${per90(p.sar ?? 0)}`).join(', ') + '.',
      () => widePreview({ title, foot: pt ? 'Golos por 90 minutos acima de um suplente' : 'Goals per 90 minutes above a replacement',
        draw: box => ranking(byGoals.map(p => ({ name: p.player, note: teamPhoneName(p.team), value: `+${per90(p.sar ?? 0)}`, p: Math.max(0, p.sar ?? 0), color: teamColorOnPaper(p.team) })), Math.max(...byGoals.map(p => p.sar ?? 0)) * 1.02, box) })));
    for (const p of detail.players) {
      const seasons = p.seasons ?? [];
      const [from, to] = [seasons[0]?.season, seasons.at(-1)?.season];
      const reach = from && to && from !== to ? (pt ? `de ${from} a ${to}` : `${from} to ${to}`) : from ?? '';
      const words = `${p.player}, ${teamDisplayName(p.team)}`;
      out.push(preview(`${LIGA}/jogador/${p.slug}`, words, pt ? `${p.goals} golos em ${p.matches} jogos.` : `${p.goals} goals in ${p.matches} games.`,
        () => widePreview({ title: words, foot: `Liga Portugal${reach ? `, ${reach}` : ''}`, draw: box => figures([
          { name: pt ? 'Golos' : 'Goals', value: formatInteger(p.goals, locale), color: teamColorOnPaper(p.team) },
          { name: pt ? 'Jogos' : 'Games', value: formatInteger(p.matches, locale), color: teamColorOnPaper(p.team) },
          { name: pt ? 'Golos por 90 minutos' : 'Goals per 90 minutes', value: per90(p.goals_per_90), color: teamColorOnPaper(p.team) },
        ], { ...box, bottom: 540 }) })));
    }
  }

  if (review?.title_race?.series.length) {
    const { matchdays, series } = review.title_race, champion = review.table[0];
    const title = pt ? `O ${teamDisplayName(champion.team)} foi campeão em 2025-26 com ${champion.points} pontos` : `${teamDisplayName(champion.team)} won the 2025-26 title with ${champion.points} points`;
    out.push(preview(`${LIGA}/2025-26`, title, pt ? 'Hipóteses de título ao longo da época.' : 'Title chances over the season.',
      () => widePreview({ title, foot: pt ? 'Hipóteses de título em 2025-26' : 'Title chances in 2025-26',
        draw: box => lines(series.slice(0, 3).map(s => ({ name: teamPhoneName(s.team), color: teamColorOnPaper(s.team), end: pct(s.values.at(-1)!), points: matchdays.map((m, i) => [m, s.values[i]] as const) })),
          { max: 1, ticks: [[0, ''], [0.5, '50%'], [1, '100%']], from: pt ? `jornada ${matchdays[0]}` : `matchday ${matchdays[0]}`, to: pt ? `jornada ${matchdays.at(-1)}` : `matchday ${matchdays.at(-1)}` }, box) })));
  }
  return out;
}

/* ------------------------------------------------------- the population --- */

/** The question the page of homes opens on, with its answer and its map in the page's own bands of ink. */
async function homesPreview(locale: PreviewLocale, foot: string): Promise<Preview> {
  const answer = readQuestion(await loadHomes(), READY.school), cuts = bandCuts(answer.places), labels = bandLabels(cuts, locale);
  // The country and the percentage are left to the page: the sentence has to be read at a glance.
  const title = homesFinding(READY.school, answer, null, locale).replace(/^Em Portugal, em /, 'Em ').replace(/^In Portugal, /, '').replace(/\. .*$/, '');
  const ink = (band: number) => { const v = Math.round(255 - 238 * (0.1 + (0.9 * band) / Math.max(1, labels.length - 1))).toString(16).padStart(2, '0'); return `#${v}${v}${v}`; };
  return preview(POPULATION_ROUTES.homes, title, locale === 'pt' ? 'Mapa dos 308 concelhos, mais escuro onde a percentagem é maior.' : 'Map of the 308 municipalities, darker where the share is higher.',
    () => sidePreview({ title, foot, split: 740, under: box => bandScale(labels, ink, box),
      draw: () => municipalityMap(Object.fromEntries(answer.places.filter(p => p.of >= FEWEST).map(p => [p.code, ink(bandOf(p, cuts))])), 790, 24, 500) }));
}

/** The pair the crosstab opens on: how many graduates live with somebody of each level of education. */
async function crossesPreview(locale: PreviewLocale, foot: string): Promise<Preview> {
  const row = (await loadCross('education', 'partnerEducation'))[3];
  const title = crossFinding('education', 'partnerEducation', [3, 3], row, null, locale).replace(/\.$/, '');
  const label = CROSS_WORDS.partnerEducation.label[locale];
  return preview(POPULATION_ROUTES.crosses, title, `${label[0].toUpperCase()}${label.slice(1)}.`,
    () => widePreview({ title, foot, draw: box => figures(CROSS_WORDS.partnerEducation.answers.map((a, i) => ({ name: a[locale][0], value: formatPercent(row.counts[i] / row.total, locale), color: '#111111' })), box) }));
}

/** The people the couples page opens on: who they live with, and who they would live with at random. */
async function couplesPreview(locale: PreviewLocale, foot: string): Promise<Preview> {
  const partners = partnersOf((await loadCouples()).tables, COUPLES_OPENING);
  const title = coupleFinding(COUPLES_OPENING, partners, locale).replace(/\.$/, '');
  return preview(POPULATION_ROUTES.couples, title, COUPLES_PAGE.now[locale],
    () => widePreview({ title, foot, draw: box => figures(COUPLE_ANSWERS.edu.map((a, i) => ({ name: a.name[locale], value: formatPercent(partners.real[i], locale), color: '#111111' })), box) }));
}

async function populationPreviews(locale: PreviewLocale): Promise<Preview[]> {
  const pt = locale === 'pt';
  const [data, meta] = await Promise.all([loadPopulationPlaces(), loadPopulationMeta()]);
  if (!data || !meta) return [];
  const { parishes, regions } = indexPlaces(data);
  const n = (v: number) => formatCount(v, locale);
  // Said on every one: the people are generated, not counted.
  const foot = pt ? 'População sintética, a partir dos Censos 2021' : 'Synthetic population, from the 2021 Census';
  const hub = pt ? `As ${n(meta.counts.parishes)} freguesias de Portugal, uma a uma` : `Portugal’s ${n(meta.counts.parishes)} parishes, one by one`;
  const out = [preview(POPULATION_ROUTES.hub, hub, pt ? 'Mapa com um quadrado por freguesia.' : 'Map with one square for each parish.',
    () => sidePreview({ title: hub, foot, split: 660, draw: box => parishMap(parishes, null, { ...box, y: 36, bottom: 520 }) }))];
  for (const region of regions) {
    const own = parishes.filter(p => p.region === region.id);
    if (!own.length) continue;
    const of = ofRegion(region.id, region.name, locale);
    const title = pt ? `As ${n(own.length)} freguesias ${of}` : `The ${n(own.length)} parishes of ${of}`;
    out.push(preview(POPULATION_ROUTES.region(regionSlug(region.name)), title, pt ? 'Mapa com um quadrado por freguesia.' : 'Map with one square for each parish.',
      () => sidePreview({ title, foot, split: 620, draw: box => regionMap(own, box) })));
  }
  out.push(await homesPreview(locale, foot), await crossesPreview(locale, foot), await couplesPreview(locale, foot));
  const files = pt ? `${n(meta.counts.persons)} pessoas sintéticas para descarregar` : `${n(meta.counts.persons)} synthetic people to download`;
  out.push(preview(POPULATION_ROUTES.data, files, pt ? `Versão ${POPULATION_RELEASE}, uso não comercial.` : `Release ${POPULATION_RELEASE}, non-commercial use.`,
    () => widePreview({ title: files, foot: pt ? `Versão ${POPULATION_RELEASE}, a partir dos Censos 2021` : `Release ${POPULATION_RELEASE}, from the 2021 Census`, draw: box => figures([
      { name: pt ? 'Agregados' : 'Households', value: n(meta.counts.households), color: '#111111' },
      { name: pt ? 'Freguesias' : 'Parishes', value: n(meta.counts.parishes), color: '#111111' },
      { name: pt ? 'Concelhos' : 'Municipalities', value: n(meta.counts.municipalities), color: '#111111' },
    ], { ...box, bottom: 540 }) })));
  const sizes = (['gt_10k', '2k_10k', '500_2k', 'lt_500'] as const).flatMap(b => {
    const median = meta.size_bands[b]?.person_srmse_median?.median;
    return median === undefined ? [] : [{ band: b, median }];
  });
  if (sizes.length === 4) {
    const names = pt
      ? { gt_10k: 'Mais de 10 000', '2k_10k': '2000 a 10 000', '500_2k': '500 a 1999', lt_500: 'Menos de 500' }
      : { gt_10k: 'Over 10,000', '2k_10k': '2,000 to 10,000', '500_2k': '500 to 1,999', lt_500: 'Under 500' };
    const title = pt ? 'Quanto mais pequena a freguesia, maior o erro' : 'The smaller the parish, the larger the error';
    if (sizes.every((s, i) => i === 0 || s.median >= sizes[i - 1].median)) {
      out.push(preview(POPULATION_ROUTES.quality, title, sizes.map(s => `${names[s.band]} ${formatErrorPercent(s.median, locale)}`).join(', ') + '.',
        () => widePreview({ title, foot: pt ? 'Erro típico face às tabelas do INE' : 'Typical error against INE’s tables',
          draw: box => ranking(sizes.map(s => ({ name: names[s.band], note: pt ? 'habitantes' : 'residents', value: formatErrorPercent(s.median, locale), p: s.median, color: '#111111' })), sizes.at(-1)!.median, box) })));
    }
  }
  return out;
}

/* ------------------------------------------------- articles and the site --- */

function articlePreviews(locale: PreviewLocale): Preview[] {
  const pt = locale === 'pt';
  return getMDXArticlesByLocale(locale, { includeDrafts: false }).map(article => {
    const kind = article.kind === 'nota' ? (pt ? 'Nota' : 'Note') : (pt ? 'Explicador' : 'Explainer');
    const foot = `${kind}, ${formatElectionShortDate(article.date, locale)}`;
    return preview(`/artigos/${article.slug}`, article.title, foot, () => articleImage(article.title, foot));
  });
}

/** An article's title alone, as large as it fits. */
export function articleImage(title: string, foot: string): Image {
  return sidePreview({ title, foot, split: PREVIEW.width - PREVIEW.margin + 36, draw: () => '' });
}

/** The site's own preview: what every page without a finding shows. Committed, so a build without the others still has one. */
export function sitePreview(locale: PreviewLocale): Preview {
  const title = brandLine(locale).replace(/\.$/, '');
  return preview('', title, locale === 'pt' ? 'Cem quadrados pretos, um deles fora do sítio.' : 'A hundred black squares, one of them out of place.', () => sidePreview({ title, split: 640, draw: box => oneOut(box) }));
}


/** Every preview of a language, in no order that matters. */
export async function allPreviews(locale: PreviewLocale, warn: (message: string) => void): Promise<Preview[]> {
  const ofNowcast = async () => {
    const nowcast = await loadLegislativeNowcast();
    // On an election's two days nothing made from polls is shown (CLAUDE.md, "Election night").
    return nowcast.available && homepageConfig().mode !== 'night' ? nowcastPreviews(nowcast, locale) : [];
  };
  const parts = await Promise.allSettled([
    ofNowcast(),
    electionPreviews(locale), ligaPreviews(locale), populationPreviews(locale), articlePreviews(locale),
  ]);
  return parts.flatMap(part => {
    if (part.status === 'fulfilled') return part.value;
    // A section whose data is broken loses its previews, never the whole build.
    warn(`the previews of a section were left out: ${part.reason instanceof Error ? part.reason.message : part.reason}`);
    return [];
  });
}
