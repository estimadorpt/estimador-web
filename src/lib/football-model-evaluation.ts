import { blockVerdict, SIGNIFICANCE_T, type ScorecardBlock } from '@/lib/football-scorecard';
import { formatDecimal, formatInteger, formatLongDate, formatSigned } from '@/lib/football-format';

// The words /desporto/liga/modelo and the Liga methodology print about the
// model's evaluation, built from market_scorecard.json so no sentence can
// disagree with the numbers next to it (audit round 1, B2: a hard-coded
// paragraph said the opposite of the generated verdict above it).
//
// One reading rule for the whole page: a difference counts as real only when
// it is at least twice its standard error (SIGNIFICANCE_T).

const pt = (locale: string) => locale !== 'en';

/** A t statistic with a true minus sign (U+2212), as the rest of the page prints negatives. */
function tStat(v: number, locale: string): string {
  return formatDecimal(v, locale, 2).replace(/^-/, '−');
}

/** "duas" / "twice" for the 2 SE rule, so the sentence never reads "passa de 2 vezes". */
function ruleWords(locale: string): string {
  if (SIGNIFICANCE_T === 2) return pt(locale) ? 'duas vezes' : 'twice';
  return pt(locale) ? `${SIGNIFICANCE_T} vezes` : `${SIGNIFICANCE_T} times`;
}

/* ------------------------------------------------------------ model names */

/**
 * The model in plain words. Readers never see the repository codenames
 * (`bivcross`, `joint_sot`); those live on /dados, next to the `model` field
 * that carries them.
 */
const MODEL_PLAIN: Record<string, { pt: string; en: string }> = {
  bivcross: {
    pt: 'o modelo atual (Poisson bivariado com remates à baliza)',
    en: 'the current model (bivariate Poisson with shots on target)',
  },
  joint_sot: {
    pt: 'o modelo anterior, usado até agosto de 2026',
    en: 'the previous model, used until August 2026',
  },
};

export function modelPlainName(model: string | null | undefined, locale: string): string {
  const entry = model ? MODEL_PLAIN[model] : undefined;
  if (entry) return pt(locale) ? entry.pt : entry.en;
  return pt(locale) ? 'um modelo sem descrição publicada' : 'a model with no published description';
}

/* ----------------------------------------------------- predicted matchdays */

export interface EvaluatedCheckpoint {
  checkpoint: number;
  matchday_predicted?: number;
  delta: number;
}

/**
 * The matchdays whose games were scored. A reference matchday N is fitted on
 * the games played up to N and forecasts N + 1, so the reader-facing label is
 * the predicted matchday, not the checkpoint (M-06).
 */
export function predictedMatchday(cp: { checkpoint: number; matchday_predicted?: number }): number {
  return Number.isFinite(cp.matchday_predicted) ? (cp.matchday_predicted as number) : cp.checkpoint + 1;
}

/** "2 a 11, 15, 19, 23, 27 e 31" / "2–11, 15, 19, 23, 27 and 31". */
export function matchdayListPhrase(matchdays: number[], locale: string): string {
  const sorted = [...new Set(matchdays)].filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return '';
  const runs: Array<[number, number]> = [];
  for (const md of sorted) {
    const last = runs[runs.length - 1];
    if (last && md === last[1] + 1) last[1] = md;
    else runs.push([md, md]);
  }
  const parts = runs.map(([a, b]) => {
    if (a === b) return `${a}`;
    if (b === a + 1) return pt(locale) ? `${a}, ${b}` : `${a}, ${b}`;
    return pt(locale) ? `${a} a ${b}` : `${a}–${b}`;
  });
  if (parts.length === 1) return parts[0];
  const conj = pt(locale) ? ' e ' : ' and ';
  return `${parts.slice(0, -1).join(', ')}${conj}${parts[parts.length - 1]}`;
}

/** "jogos das jornadas 2 a 11" / "games from matchdays 2–11". */
export function gamesOfMatchdays(matchdays: number[], locale: string): string {
  const list = matchdayListPhrase(matchdays, locale);
  if (!list) return '';
  const single = new Set(matchdays).size === 1;
  return pt(locale)
    ? `jogos ${single ? 'da jornada' : 'das jornadas'} ${list}`
    : `games from matchday${single ? '' : 's'} ${list}`;
}

/* ---------------------------------------------------------------- verdicts */

/** One verdict per block, in words, with the 2 SE rule spelled out. */
export function verdictLine(block: ScorecardBlock, locale: string): string {
  const t = tStat(block.t, locale);
  const p = pt(locale);
  const limit = ruleWords(locale);
  switch (blockVerdict(block)) {
    case 'market_ahead':
      return p
        ? `O mercado está à frente. A diferença é de pelo menos ${limit} o erro padrão (t = ${t}).`
        : `The market is ahead. The gap is at least ${limit} its standard error (t = ${t}).`;
    case 'model_ahead':
      return p
        ? `O modelo está à frente. A diferença é de pelo menos ${limit} o erro padrão (t = ${t}).`
        : `The model is ahead. The gap is at least ${limit} its standard error (t = ${t}).`;
    case 'tie_market_sign':
      return p
        ? `Empate técnico. O sinal favorece o mercado, mas a diferença fica abaixo de ${limit} o erro padrão (t = ${t}).`
        : `Statistical tie. The sign favours the market, but the gap is under ${limit} its standard error (t = ${t}).`;
    case 'tie_model_sign':
      return p
        ? `Empate técnico. O sinal favorece o modelo, mas a diferença fica abaixo de ${limit} o erro padrão (t = ${t}).`
        : `Statistical tie. The sign favours the model, but the gap is under ${limit} its standard error (t = ${t}).`;
    default:
      return p
        ? `Empate técnico. A diferença é menor do que o erro padrão (t = ${t}).`
        : `Statistical tie. The gap is smaller than its standard error (t = ${t}).`;
  }
}

/** The short form for a sentence that names several blocks at once. */
function verdictShort(block: ScorecardBlock, locale: string): string {
  const p = pt(locale);
  switch (blockVerdict(block)) {
    case 'market_ahead':
      return p ? 'o mercado está à frente' : 'the market is ahead';
    case 'model_ahead':
      return p ? 'o modelo está à frente' : 'the model is ahead';
    default:
      return p ? 'é um empate técnico' : 'it is a statistical tie';
  }
}

export interface ScorecardForCopy {
  overall: ScorecardBlock;
  overall_vs_open?: ScorecardBlock;
  close_vs_open?: { n: number; delta: number; se: number; t: number };
  checkpoints: Array<ScorecardBlock & { checkpoint: number; matchday_predicted?: number; phase?: string }>;
  phases: {
    early: ScorecardBlock & { checkpoints: number[] };
    mid_late: ScorecardBlock & { checkpoints: number[] };
  };
}

/** The predicted matchdays behind a phase, from its checkpoints. */
export function phaseMatchdays(sc: ScorecardForCopy, phase: 'early' | 'mid_late'): number[] {
  const set = new Set(sc.phases[phase].checkpoints);
  return sc.checkpoints.filter(c => set.has(c.checkpoint)).map(predictedMatchday);
}

/**
 * The uncertainty note under "Como lemos isto", generated from the same
 * verdicts as the cards above it. With the October 2026 file: the market is
 * ahead overall and early in the season, and the rest is a statistical tie.
 */
export function uncertaintyNote(sc: ScorecardForCopy, locale: string): string {
  const p = pt(locale);
  const o = sc.overall;
  const early = sc.phases.early;
  const late = sc.phases.mid_late;
  const earlyGames = gamesOfMatchdays(phaseMatchdays(sc, 'early'), locale);
  const lateGames = gamesOfMatchdays(phaseMatchdays(sc, 'mid_late'), locale);
  const num = (v: number, d: number) => formatDecimal(v, locale, d);
  const sig = (v: number, d: number) => formatSigned(v, locale, d);
  const rule = p
    ? `Só contamos uma diferença quando chega a ${ruleWords(locale)} o erro padrão.`
    : `We only count a gap when it reaches ${ruleWords(locale)} its standard error.`;
  const overall = p
    ? `No conjunto, a diferença é ${sig(o.delta, 4)}, com erro padrão ${num(o.se, 4)} (t = ${tStat(o.t, locale)}): ${verdictShort(o, locale)}.`
    : `Overall, the gap is ${sig(o.delta, 4)}, with a standard error of ${num(o.se, 4)} (t = ${tStat(o.t, locale)}): ${verdictShort(o, locale)}.`;
  const phases = p
    ? `No início da época (${earlyGames}), t = ${tStat(early.t, locale)}: ${verdictShort(early, locale)}. No resto da época (${lateGames}), t = ${tStat(late.t, locale)}: ${verdictShort(late, locale)}.`
    : `Early in the season (${earlyGames}), t = ${tStat(early.t, locale)}: ${verdictShort(early, locale)}. In the rest of the season (${lateGames}), t = ${tStat(late.t, locale)}: ${verdictShort(late, locale)}.`;
  return `${rule} ${overall} ${phases}`;
}

/**
 * How the closing line compares with the opening line, and how the model
 * compares with the opening line (M-03). Null when the file carries neither.
 */
export function openingLineSentence(sc: ScorecardForCopy, locale: string): string | null {
  const p = pt(locale);
  const cvo = sc.close_vs_open;
  const mvo = sc.overall_vs_open;
  if (!cvo && !mvo) return null;
  const num = (v: number, d: number) => formatDecimal(v, locale, d);
  const parts: string[] = [];
  if (cvo) {
    const sharper = cvo.delta < 0;
    const sig = Math.abs(cvo.t) >= SIGNIFICANCE_T;
    const meaning = p
      ? sig
        ? sharper ? 'o mercado acerta mais perto do apito inicial' : 'a linha de abertura acertou mais nesta amostra'
        : 'a diferença pode ser acaso'
      : sig
        ? sharper ? 'the market improves as kick-off nears' : 'the opening line was closer in this sample'
        : 'the gap may be chance';
    parts.push(p
      ? `Na mesma amostra, a linha de fecho erra ${num(Math.abs(cvo.delta), 4)} ${sharper ? 'menos' : 'mais'} do que a de abertura (t = ${tStat(cvo.t, locale)}): ${meaning}.`
      : `In the same sample, the closing line errs ${num(Math.abs(cvo.delta), 4)} ${sharper ? 'less' : 'more'} than the opening line (t = ${tStat(cvo.t, locale)}): ${meaning}.`);
  }
  if (mvo) {
    parts.push(p
      ? `Frente à linha de abertura, a diferença do modelo é ${formatSigned(mvo.delta, locale, 4)} (t = ${tStat(mvo.t, locale)}): ${verdictShort(mvo, locale)}.`
      : `Against the opening line, the model’s gap is ${formatSigned(mvo.delta, locale, 4)} (t = ${tStat(mvo.t, locale)}): ${verdictShort(mvo, locale)}.`);
  }
  return parts.join(' ');
}

/* -------------------------------------------------------------- crossings */

/** Every place where the sign of model − market flips between neighbours. */
export function crossings(checkpoints: EvaluatedCheckpoint[]): Array<{ before: number; after: number }> {
  const out: Array<{ before: number; after: number }> = [];
  for (let i = 1; i < checkpoints.length; i++) {
    const a = Math.sign(checkpoints[i - 1].delta);
    const b = Math.sign(checkpoints[i].delta);
    if (a !== 0 && b !== 0 && a !== b) {
      out.push({ before: predictedMatchday(checkpoints[i - 1]), after: predictedMatchday(checkpoints[i]) });
    }
  }
  return out;
}

/**
 * "A diferença muda de sinal três vezes: entre as jornadas 2 e 3, …" (M-05).
 * Said of the difference, not of "the two lines": from matchday 15 the chart
 * draws separate points, with no line between them (audit METH3-14).
 */
export function crossingSentence(checkpoints: EvaluatedCheckpoint[], locale: string): string | null {
  const list = crossings(checkpoints);
  if (!list.length) return null;
  const p = pt(locale);
  const pair = (c: { before: number; after: number }) =>
    p ? `entre as jornadas ${c.before} e ${c.after}` : `between matchdays ${c.before} and ${c.after}`;
  if (list.length === 1) {
    return p
      ? `A diferença entre o modelo e o mercado muda de sinal uma vez, ${pair(list[0])}.`
      : `The gap between model and market changes sign once, ${pair(list[0])}.`;
  }
  const words = p ? ['', '', 'duas', 'três', 'quatro', 'cinco'] : ['', '', 'twice', 'three times', 'four times', 'five times'];
  const count = words[list.length] ?? (p ? `${list.length}` : `${list.length} times`);
  const pairs = list.map(pair);
  const joined = `${pairs.slice(0, -1).join(', ')}${p ? ' e ' : ' and '}${pairs[pairs.length - 1]}`;
  return p
    ? `A diferença entre o modelo e o mercado muda de sinal ${count} vezes: ${joined}.`
    : `The gap between model and market changes sign ${count}: ${joined}.`;
}

/* ------------------------------------------------------------ calibration */

export interface PointsCalibrationBlock {
  model?: string;
  interval_mass: number;
  coverage: number;
  n_seasons: number;
  first_season: string;
  last_season: string;
  checkpoints?: number[];
  n_team_seasons?: number;
}

/**
 * The final-points interval check in words, for the methodology (M-08). The
 * export's `n_team_seasons` counts forecasts (team-seasons × checkpoints), so
 * the team-season count is derived from it rather than quoted as 972.
 */
export function pointsCalibrationSentence(c: PointsCalibrationBlock | null | undefined, locale: string): string | null {
  if (!c || !Number.isFinite(c.coverage) || !Number.isFinite(c.interval_mass)) return null;
  const p = pt(locale);
  const nominal = formatInteger(Math.round(c.interval_mass * 100), locale);
  const observed = formatDecimal(c.coverage * 100, locale, 1);
  const moments = c.checkpoints?.length ?? 0;
  const forecasts = c.n_team_seasons ?? null;
  const teamSeasons = forecasts && moments ? Math.round(forecasts / moments) : null;
  const range = `${c.first_season} ${p ? 'a' : 'to'} ${c.last_season}`;
  const sample = teamSeasons && moments && forecasts
    ? p
      ? `, com ${formatInteger(teamSeasons, locale)} equipa-épocas avaliadas em ${moments} momentos (${formatInteger(forecasts, locale)} previsões não independentes)`
      : `, covering ${formatInteger(teamSeasons, locale)} team-seasons checked at ${moments} points (${formatInteger(forecasts, locale)} non-independent forecasts)`
    : '';
  return p
    ? `Em ${c.n_seasons} épocas (${range})${sample}, o intervalo de ${nominal}% para os pontos finais conteve o total real em ${observed}% dos casos.`
    : `Across ${c.n_seasons} past seasons (${range})${sample}, the ${nominal}% interval for final points contained the real total ${observed}% of the time.`;
}

/**
 * The title-probability check from the model repo's assessment of
 * 25 September 2026 (estimador-football docs/research/2026-09-model-assessment.md
 * §1–2). It is not in any exported file, so it is kept here, dated, with its
 * source; update it when the assessment is re-run.
 */
export const TITLE_CALIBRATION = {
  assessedOn: '2026-09-25',
  firstSeason: '2017-18',
  lastSeason: '2025-26',
  leadPoints: 3,
  cells: 19,
  cellsSeasons: 8,
  /** The 19 cells, the two matchday-one data artefacts included. */
  modelMean: 0.56,
  leadersWon: 0.74,
  /**
   * Without the two matchday-one cells (Famalicão 2019-20, Santa Clara
   * 2020-21) that a data error put in front: the 17 the page leads with
   * (audit METH3-15). The assessment calls the first pair "with artefacts".
   */
  cellsClean: 17,
  modelMeanClean: 0.63,
  leadersWonClean: 0.82,
  /** md07 2026-27, Porto: production and the range of untestable alternatives. */
  livePorto: 0.5149,
  livePortoAltLow: 0.574,
  livePortoAltHigh: 0.623,
} as const;
/**
 * The title-probability finding in plain words (audit F-H2), from the model
 * repo's assessment of 25 September 2026. Shared with the Liga methodology.
 */
export function titleCalibrationParagraphs(locale: string): string[] {
  const pt = locale !== "en";
  const c = TITLE_CALIBRATION;
  const pct = (v: number) => `${formatInteger(Math.round(v * 100), locale)}%`;
  const assessed = formatLongDate(c.assessedOn, locale);
  return pt
    ? [
        `Entre ${c.firstSeason} e ${c.lastSeason}, avaliámos ${c.cells} momentos (em ${c.cellsSeasons} épocas) em que um clube liderava com ${c.leadPoints} ou mais pontos de vantagem. Ficam de fora dois casos da primeira jornada, causados por um erro nos dados em que a mesma equipa aparece duas vezes na ronda. Nos restantes ${c.cellsClean}, o modelo atribuía em média ${pct(c.modelMeanClean)} ao líder, que acabou campeão em ${pct(c.leadersWonClean)}; com os dois casos errados, os números seriam ${pct(c.modelMean)} e ${pct(c.leadersWon)}.`,
        `A amostra é pequena e repete épocas e líderes, pelo que não sabemos o tamanho exato do desvio nem como corrigi-lo: nenhuma variante alternativa passou nos testes e o modelo publicado manteve-se. Variantes que os testes não distinguem do atual dariam ao Porto entre ${pct(c.livePortoAltLow)} e ${pct(c.livePortoAltHigh)} na jornada 7 de 2026-27, em vez de ${pct(c.livePorto)}. Não fizemos esta verificação para a despromoção (avaliação interna de ${assessed}).`,
      ]
    : [
        `Between ${c.firstSeason} and ${c.lastSeason}, we checked ${c.cells} moments (across ${c.cellsSeasons} seasons) when a club led by ${c.leadPoints} or more points. Two matchday-one cases are excluded because of a data error that listed the same team twice in the round. In the other ${c.cellsClean}, the model gave the leader ${pct(c.modelMeanClean)} on average and the leader won the title ${pct(c.leadersWonClean)} of the time; including the two faulty cases, those figures are ${pct(c.modelMean)} and ${pct(c.leadersWon)}.`,
        `The sample is small and counts the same seasons and leaders several times, so we do not know the exact size of the bias or how to fix it: no alternative passed our checks and the published model stayed unchanged. Variants the checks cannot tell apart from the current one would have given Porto ${pct(c.livePortoAltLow)} to ${pct(c.livePortoAltHigh)} after matchday 7 of 2026-27, instead of ${pct(c.livePorto)}. We have not run this check on relegation chances (internal assessment of ${assessed}).`,
      ];
}


/* --------------------------------------------------------- disagreements */

export interface DisagreementSummary {
  n_disagree: number;
  pct_of_matches: number;
  model_pick_won: number;
  market_pick_won: number;
  neither_won: number;
  delta: number;
  se: number;
}

/**
 * "Quando discordámos do mercado", in words, with its verdict from the same
 * 2 SE rule as the cards (audit MR2-01: a hard-coded "demasiado ruidosa" sat
 * beside t = 2,50). The subset is defined on the predictions (the two
 * favourites differ), so it is a fair question, but a subset all the same:
 * the headline answer is the whole sample's.
 */
export function disagreementSentence(s: DisagreementSummary, nMatches: number, locale: string): string {
  const p = pt(locale);
  const t = s.se > 0 ? s.delta / s.se : 0;
  const block: ScorecardBlock = { n: s.n_disagree, delta: s.delta, se: s.se, t };
  const num = (v: number, d: number) => formatDecimal(v, locale, d);
  const sig = (v: number, d: number) => formatSigned(v, locale, d);
  const opening = p
    ? `Em ${formatInteger(s.n_disagree, locale)} dos ${formatInteger(nMatches, locale)} jogos (${num(s.pct_of_matches, 1)}%), o modelo e o mercado deram favoritos diferentes. Ganhou o favorito do mercado ${s.market_pick_won} vezes, o do modelo ${s.model_pick_won} e saiu o terceiro resultado em ${s.neither_won}.`
    : `In ${formatInteger(s.n_disagree, locale)} of the ${formatInteger(nMatches, locale)} matches (${num(s.pct_of_matches, 1)}%), model and market picked different favourites. The market’s pick won ${s.market_pick_won} times, the model’s ${s.model_pick_won}, and the third outcome landed in ${s.neither_won}.`;
  const gap = p
    ? `Nesse subconjunto a diferença é ${sig(s.delta, 4)}, com erro padrão ${num(s.se, 4)} (t = ${tStat(t, locale)}):`
    : `On that subset the gap is ${sig(s.delta, 4)}, with a standard error of ${num(s.se, 4)} (t = ${tStat(t, locale)}):`;
  const verdict = verdictShort(block, locale);
  const scope = p
    ? `São apenas ${formatInteger(s.n_disagree, locale)} jogos, pelo que a referência principal é a amostra completa acima.`
    : `That is only ${formatInteger(s.n_disagree, locale)} matches, so the full sample above remains the main result.`;
  return `${opening} ${gap} ${verdict}. ${scope}`;
}

/**
 * The evaluation is not independent of the model's choice (audit MR2-V01):
 * the current model was picked among variants backtested on these same
 * seasons, which favours it. The first clean test is the season in course.
 */
export function selectionCaveat(currentSeason: string, locale: string): string {
  return pt(locale)
    ? `O modelo atual foi escolhido entre variantes testadas nestas mesmas épocas, o que tende a favorecê-lo, sobretudo onde fica empatado com o mercado. O primeiro teste em jogos novos será a época ${currentSeason}, ainda fora desta avaliação.`
    : `The current model was chosen among variants tested on these same seasons, which tends to favour it, especially where it ties with the market. The first test on unseen matches will be ${currentSeason}, which is not scored here yet.`;
}

/**
 * The page's verdict in one sentence (audit MR2-18: the three results were
 * stated three times before the chart). Built from the same verdicts as the
 * cards: "No conjunto e no início da época, o mercado está à frente; no resto
 * da época, é um empate técnico."
 */
export function leadVerdictSentence(sc: ScorecardForCopy, locale: string): string {
  const p = pt(locale);
  const parts: Array<{ name: string; verdict: string }> = [
    { name: p ? 'no conjunto' : 'overall', verdict: verdictShort(sc.overall, locale) },
    { name: p ? 'no início da época' : 'early in the season', verdict: verdictShort(sc.phases.early, locale) },
    { name: p ? 'no resto da época' : 'in the rest of the season', verdict: verdictShort(sc.phases.mid_late, locale) },
  ];
  const groups: Array<{ names: string[]; verdict: string }> = [];
  for (const part of parts) {
    const g = groups.find(x => x.verdict === part.verdict);
    if (g) g.names.push(part.name);
    else groups.push({ names: [part.name], verdict: part.verdict });
  }
  const and = p ? ' e ' : ' and ';
  const joinNames = (names: string[]) =>
    names.length <= 1 ? names[0] : `${names.slice(0, -1).join(', ')}${and}${names[names.length - 1]}`;
  const text = groups.map(g => `${joinNames(g.names)}, ${g.verdict}`).join('; ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
