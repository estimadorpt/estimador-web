import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createPageMetadata, siteTitle } from '@/lib/metadata';
import { Header } from "@/components/Header";
import { PageHero } from '@/components/PageHero';
import { LigaSectionNav } from "@/components/football/LigaSectionNav";
import { SiteFooter } from '@/components/SiteFooter';
import { Link } from "@/i18n/routing";
import { ArrowRight } from "lucide-react";
import { loadPublishedFootballData } from "@/lib/utils/football-data-loader";
import type { PublishedFile, PublishedSeason } from "@/lib/utils/football-data-loader";
import type { Metadata } from "next";
import { teamDisplayName } from "@/lib/config/football";
import { formatKickoff, formatLongDate } from "@/lib/football-format";
import {
  earlyLocks,
  frozenBeforePreviousRoundEnded,
  latePublications,
  roundsWithoutSource,
  type ManifestRoundLike,
} from "@/lib/utils/prediction-game-record";
import { setRequestLocale } from '@/i18n/request-locale';
import {
  compareNextMatchdays,
  nextMatchdayDriftSentence,
  nextMatchdayPartialSentence,
  type MatchdayFileNext,
} from "@/lib/football-next-matchday";

const SITE = "https://estimador.pt";

/* ------------------------------------------------------------------- copy */

const copy = {
  pt: {
    title: "Dados abertos da Liga Portugal",
    description:
      "Previsões da Liga Portugal em JSON estático, sem chave nem registo: ficheiros publicados, campos principais e licença.",
    back: "Liga Portugal",
    kicker: "Dados abertos",
    standfirstA:
      "As previsões da Liga Portugal vêm de ficheiros JSON estáticos que podes descarregar diretamente, sem chave nem limite de pedidos.",
    standfirstB:
      "As saídas do modelo estão sob licença CC BY-NC 4.0, para uso não comercial com atribuição. Os dados de terceiros incluídos em alguns ficheiros ficam fora dessa licença.",
    filesTitle: "Ficheiros publicados",
    filesIntro:
      "Ficheiros disponíveis na última atualização da página.",
    currentSeason: "época atual",
    archived: "época arquivada",
    schemaTitle: "Campos principais",
    schemaIntro:
      "Campos mais usados nos ficheiros de jornada (mdNN.json).",
    usageTitle: "Como usar",
    usageIntro:
      "Os ficheiros de jornada chamam-se mdNN.json, com dois dígitos. O mais recente da época atual é o do número mais alto.",
    licenceTitle: "Licença e atribuição",
    licenceOwn:
      "As saídas do modelo do estimador.pt (probabilidades, simulações, cenários, avaliações de jogadores e a avaliação do modelo) estão sob licença Creative Commons Atribuição-NãoComercial 4.0 Internacional",
    licenceOwnAfter:
      ". Podes usá-las, redistribuí-las e transformá-las para fins não comerciais, desde que indiques o estimador.pt como fonte com ligação para a página de origem. Para uso comercial, escreve para info@estimador.pt.",
    licenceThirdParty:
      "A licença não abrange os dados de terceiros presentes em alguns ficheiros, assinalados acima como «Fora da licença»: resultados e estatísticas de jogo (SofaScore), xG (FotMob), cotações de casas de apostas (Pinnacle e Bet365, via football-data.co.uk), baixas por lesão ou castigo (SofaScore) e valores de mercado (Transfermarkt). Para os reutilizares, segue os termos de cada fonte.",
    licenceWarranty:
      "Os dados são fornecidos sem garantias.",
    licenceUrl: "https://creativecommons.org/licenses/by-nc/4.0/deed.pt",
    thirdPartyLabel: "Fora da licença:",
    provenanceTitle: "Fontes e modelo",
    provenance:
      "Resultados e estatísticas de jogo (incluindo remates à baliza) da SofaScore; xG da FotMob; cotações de fecho (Pinnacle e Bet365) via football-data.co.uk; baixas por lesão ou castigo lidas nos onzes da SofaScore (até 16 de outubro de 2026, do Transfermarkt); valores de mercado do Transfermarkt. As probabilidades vêm de um modelo bayesiano de Poisson bivariado (bivcross), ajustado aos golos e remates à baliza das últimas quatro épocas da Primeira Liga e da Liga 2, com menor peso para jogos mais antigos e o valor de cada plantel como ponto de partida, e de 50\u00a0000 simulações de Monte Carlo por publicação. A pré-época (md00) foi publicada pelo modelo anterior, joint_sot.",
    unavailable: "Não foi possível listar os ficheiros publicados.",
    methodology: "Como funciona o modelo",
    review: "Revisão da época 2025-26",
    files: "ficheiros",
    field: "Campo",
    meaning: "O que é",
    file: "Ficheiro",
    size: "Tamanho",
  },
  en: {
    title: "Liga Portugal open data",
    description:
      "Liga Portugal forecasts as static JSON, with no key or sign-up: published files, main fields and licence.",
    back: "Liga Portugal",
    kicker: "Open data",
    standfirstA:
      "The Liga Portugal forecasts come from static JSON files you can download directly, with no key and no rate limit.",
    standfirstB:
      "The model’s outputs are under the CC BY-NC 4.0 licence, for non-commercial use with attribution. Third-party data carried in some files are not covered.",
    filesTitle: "Published files",
    filesIntro:
      "Files available when this page was last updated.",
    currentSeason: "current season",
    archived: "archived season",
    schemaTitle: "Main fields",
    schemaIntro:
      "Most-used fields in the matchday files (mdNN.json).",
    usageTitle: "How to use",
    usageIntro:
      "Matchday files are named mdNN.json, with two digits. The latest of the current season is the one with the highest number.",
    licenceTitle: "Licence and attribution",
    licenceOwn:
      "Outputs of the estimador.pt model (probabilities, simulations, scenarios, player ratings and model evaluation) are licensed under Creative Commons Attribution-NonCommercial 4.0 International",
    licenceOwnAfter:
      ". You may use, redistribute and adapt them for non-commercial purposes if you credit estimador.pt with a link to the source page. For commercial use, write to info@estimador.pt.",
    licenceThirdParty:
      "The licence does not cover third-party data carried in some files, marked “Not under the licence” above: results and match statistics (SofaScore), xG (FotMob), bookmaker odds (Pinnacle and Bet365, via football-data.co.uk), absences through injury or suspension (SofaScore), and market values (Transfermarkt). To reuse them, follow each source’s terms.",
    licenceWarranty:
      "The data are provided with no warranty.",
    licenceUrl: "https://creativecommons.org/licenses/by-nc/4.0/",
    thirdPartyLabel: "Not under the licence:",
    provenanceTitle: "Sources and model",
    provenance:
      "Results and match statistics (shots on target included) from SofaScore; xG from FotMob; closing odds (Pinnacle and Bet365) via football-data.co.uk; absences through injury or suspension from SofaScore line-ups (until 16 October 2026, from Transfermarkt); market values from Transfermarkt. The probabilities come from a bivariate Poisson Bayesian model (bivcross), fitted to goals and shots on target from the last four seasons of Primeira Liga and Liga 2, with older games counting for less and each squad’s value as the starting point, plus 50,000 Monte Carlo simulations per publication. The pre-season file (md00) was published by the previous model, joint_sot.",
    unavailable: "Could not list the published files.",
    methodology: "How the model works",
    review: "2025-26 season review",
    files: "files",
    field: "Field",
    meaning: "What it is",
    file: "File",
    size: "Size",
  },
} as const;

/* ------------------------------------------------ per-file documentation */

type Doc = { pt: string; en: string };

/**
 * `thirdParty` names the fields a file reproduces from another source, which
 * the CC BY-NC 4.0 grant does not cover (audit PRO3-03): the page marks them
 * "Fora da licença" rather than grant what is not ours to grant.
 */
const FILE_DOCS: { match: RegExp; label: string; doc: Doc; thirdParty?: Doc }[] = [
  {
    match: /^md\d+\.json$/,
    label: "mdNN.json",
    doc: {
      pt: "Previsão publicada após uma jornada: classificação simulada com probabilidades de título, top 3 e despromoção (17.º ou 18.º lugar), forças de ataque e defesa, xPts e classificação real nessa altura.",
      en: "Forecast published after a matchday: simulated standings with title, top-three and relegation (17th or 18th place) probabilities, attack and defence strengths, xPts and the real table at that moment.",
    },
    thirdParty: {
      pt: "os resultados (actual_standings, matchday_results), da SofaScore, e o xG da FotMob em xpts_table (xgf, xga e os xPts calculados a partir desse xG).",
      en: "the results (actual_standings, matchday_results), from SofaScore, and FotMob’s xG in xpts_table (xgf, xga and the xPts computed from it).",
    },
  },
  {
    match: /^md\d+_scenarios\.json$/,
    label: "mdNN_scenarios.json",
    doc: {
      pt: "Análise condicional da mesma jornada: jogos decisivos, caminhos para o título e para a manutenção e probabilidades condicionadas a cada resultado. São ficheiros grandes.",
      en: "Conditional analysis for the same matchday: decisive fixtures, paths to the title and survival, and probabilities conditioned on each result. These files are large.",
    },
  },
  {
    match: /^samples\.json$/,
    label: "samples.json",
    doc: {
      pt: "Épocas completas sorteadas da simulação de Monte Carlo: posição, pontos e diferença de golos de cada equipa por época sorteada, além dos quantis de pontos.",
      en: "Complete seasons drawn from the Monte Carlo simulation: position, points and goal difference for each team in every drawn season, plus points quantiles.",
    },
  },
  {
    match: /^players\.json$/,
    label: "players.json",
    doc: {
      pt: "Lista de finalização: golos por 90 minutos acima do nível de substituição (SAR), com intervalo de credibilidade de 90% e variação face à época anterior. O campo generated_from.seasons indica as épocas usadas.",
      en: "Finishing list: goals per 90 minutes above replacement level (SAR), with a 90% credible interval and the change from last season. generated_from.seasons lists the seasons used.",
    },
    thirdParty: {
      pt: "minutos, jogos e golos de cada jogador (SofaScore).",
      en: "each player’s minutes, matches and goals (SofaScore).",
    },
  },
  {
    match: /^contrib_ratings\.json$/,
    label: "contrib_ratings.json",
    doc: {
      pt: "Contribuição ofensiva: golos mais assistências por 90 minutos acima do nível de substituição, com intervalo e distribuição por posição. Os campos rank_goals_only e rank_change_vs_goals_only contam posições entre todos os jogadores do modelo, não apenas na lista de finalização publicada; /jogadores compara com essa lista.",
      en: "Attacking contribution: goals plus assists per 90 minutes above replacement, with interval and positional distribution. rank_goals_only and rank_change_vs_goals_only count places among every player in the model, not just the published finishing list; /jogadores compares against that list.",
    },
    thirdParty: {
      pt: "minutos, golos e assistências de cada jogador (SofaScore).",
      en: "each player’s minutes, goals and assists (SofaScore).",
    },
  },
  {
    match: /^gk_ratings\.json$/,
    label: "gk_ratings.json",
    doc: {
      pt: "Guarda-redes: golos evitados face ao xGOT dos remates enfrentados, em bruto e modelado, por 90 minutos e com intervalo. Inclui a validação fora da amostra e as regras de exclusão de remates.",
      en: "Goalkeepers: goals prevented against the xGOT of shots faced, raw and modelled, per 90 minutes and with an interval. Also includes out-of-sample validation and shot-exclusion rules.",
    },
    thirdParty: {
      pt: "remates enfrentados, respetivo xGOT e golos sofridos (SofaScore).",
      en: "shots faced, their xGOT and goals conceded (SofaScore).",
    },
  },
  {
    match: /^def_ratings\.json$/,
    label: "def_ratings.json",
    doc: {
      pt: "Defesas: mais-valia ajustada sobre golos sofridos. Pode trazer apenas diagnósticos se o modelo concluir que os jogadores não se separam dos colegas de equipa.",
      en: "Defenders: adjusted plus-minus on goals conceded. May carry diagnostics only if the model finds players cannot be separated from their team-mates.",
    },
    thirdParty: {
      pt: "contagens de ações em descriptive_actions (SofaScore).",
      en: "action counts in descriptive_actions (SofaScore).",
    },
  },
  {
    match: /^contested_ratings\.json$/,
    label: "contested_ratings.json",
    doc: {
      pt: "Posse disputada: probabilidade de ganhar duelos aéreos e no chão, para defesas e médios, agregada nas épocas listadas em seasons (quatro nesta versão, 2023-24 a 2026-27). As listas que não passaram nos critérios definidos antes trazem ranking: null.",
      en: "Contested possession: probability of winning aerial and ground duels, for defenders and midfielders, pooled over the seasons listed in seasons (four in this version, 2023-24 to 2026-27). Lists that did not meet the pre-set criteria carry ranking: null.",
    },
    thirdParty: {
      pt: "contagens de duelos (duels, won, rate_raw), da SofaScore.",
      en: "duel counts (duels, won, rate_raw), from SofaScore.",
    },
  },
  {
    match: /^gk_channels\.json$/,
    label: "gk_channels.json",
    doc: {
      pt: "As três métricas de guarda-redes, sempre em separado: intervenção em cruzamentos (distingue guarda-redes), saídas da área (mostra o estilo) e defesa de remates (não os distingue). As épocas usadas estão em seasons (quatro nesta versão, 2023-24 a 2026-27).",
      en: "The three goalkeeper metrics, always separate: cross intervention (distinguishes keepers), sweeping (shows style) and shot-stopping (does not distinguish them). The seasons used are in seasons (four in this version, 2023-24 to 2026-27).",
    },
    thirdParty: {
      pt: "contagens de cada guarda-redes (y, n), da SofaScore.",
      en: "each goalkeeper’s counts (y, n), from SofaScore.",
    },
  },
  {
    match: /^injuries\.json$/,
    label: "injuries.json",
    doc: {
      pt: "Lesionados e suspensos de cada clube no último jogo (com data e adversário), incluindo motivo, regresso previsto quando conhecido e valor de mercado.",
      en: "Each club’s injured and suspended players at its last match (with date and opponent), including reason, expected return where known and market value.",
    },
    thirdParty: {
      pt: "todo o ficheiro: lesões e castigos da SofaScore, valores de mercado do Transfermarkt.",
      en: "the entire file: injuries and suspensions from SofaScore, market values from Transfermarkt.",
    },
  },
  {
    match: /^market_scorecard\.json$/,
    label: "market_scorecard.json",
    doc: {
      pt: "Avaliação do modelo face à linha de fecho do mercado: número de jogos e de épocas, erro padrão emparelhado por bloco, casas de apostas usadas (market_sources), verificação dos intervalos de pontos finais (calibration) e, em model, o modelo avaliado (que pode não coincidir com o das previsões publicadas).",
      en: "Evaluation of the model against the market’s closing line: number of matches and seasons, paired standard error per block, bookmakers used (market_sources), final-points interval check (calibration) and, in model, the model evaluated (which may differ from the one behind the published forecasts).",
    },
    thirdParty: {
      pt: "probabilidades e erros do mercado (campos market_*), calculados a partir das cotações de fecho da Pinnacle e da Bet365 via football-data.co.uk.",
      en: "the market’s probabilities and errors (market_* fields), derived from Pinnacle and Bet365 closing odds via football-data.co.uk.",
    },
  },
  {
    match: /^game_fixtures\.json$/,
    label: "game_fixtures.json",
    doc: {
      pt: "Calendário da época para o jogo Contra o Modelo: hora de início (kickoff em UTC; kickoff_confirmed indica se já é oficial), hora de fecho (locks_at), probabilidades do modelo e momento de publicação (published_at; probs_source indica o ficheiro de origem) e resultado. No jogo, cada jornada fecha inteira no locks_at mais cedo dos seus jogos; as exceções estão nas notas abaixo.",
      en: "Season schedule for the Beat the Model game: kick-off time (kickoff in UTC; kickoff_confirmed says whether it is official), lock time (locks_at), model probabilities and publication time (published_at; probs_source names the source file) and result. In the game, each round locks as a whole at its earliest locks_at; exceptions are listed in the notes below.",
    },
    thirdParty: {
      pt: "resultados (home_goals, away_goals), da SofaScore.",
      en: "results (home_goals, away_goals), from SofaScore.",
    },
  },
  {
    match: /^players_detail\.json$/,
    label: "players_detail.json",
    doc: {
      pt: "Detalhe por jogador por trás das páginas individuais: histórico época a época e jogos recentes. O campo appearances_through indica a data do último jogo incluído. As páginas mostram apenas os jogadores listados em players.json, com a posição e os números dessa lista; team é o plantel atual.",
      en: "Per-player detail behind the individual pages: season history and recent matches. appearances_through is the date of the last match included. Pages show only players listed in players.json, with that list’s position and figures; team is the current squad.",
    },
    thirdParty: {
      pt: "minutos, jogos, golos e assistências por época e por jogo, além da nota de cada jogo (rating), da SofaScore.",
      en: "minutes, matches, goals and assists by season and by match, plus each match’s rating, from SofaScore.",
    },
  },
  {
    match: /^ask\.json$/,
    label: "ask.json",
    doc: {
      pt: "Dados para perguntas condicionais sobre a época («e se o Porto perder em Braga?»): probabilidades de título, top 3, Europa e despromoção por equipa e jogos em aberto cobertos. Ainda não tem página própria no site.",
      en: "Data for conditional questions about the season (“what if Porto lose at Braga?”): each team’s probabilities for the title, top three, Europe and relegation, plus the open fixtures covered. It has no page of its own on the site yet.",
    },
  },
  {
    match: /^ask_samples\.json$/,
    label: "ask_samples.json",
    doc: {
      pt: "Amostra compactada de épocas simuladas usada nessas perguntas: em cada época traz o resultado de cada jogo em aberto e a posição final de cada equipa (a codificação está descrita no próprio ficheiro).",
      en: "Compact sample of simulated seasons used for those questions: each season holds the result of every open fixture and every team’s final position (the encoding is described inside the file).",
    },
  },
  {
    match: /^review\.json$/,
    label: "review.json",
    doc: {
      pt: "Revisão de uma época terminada: classificação final, xPts por equipa, diferença entre pontos e xPts (luck) e evolução das probabilidades de título e despromoção. Em 2025-26, as previsões das jornadas 4 a 22 foram reconstituídas depois, a 4 de março de 2026, o que se vê no timestamp de cada mdNN.json.",
      en: "Review of a finished season: final table, per-team xPts, the gap between points and xPts (luck) and how title and relegation probabilities moved through the year. In 2025-26, forecasts for matchdays 4 to 22 were reconstructed afterwards, on 4 March 2026, as each mdNN.json’s timestamp shows.",
    },
    thirdParty: {
      pt: "classificação final (SofaScore) e o xG por trás dos xPts (FotMob).",
      en: "final table (SofaScore) and the xG behind xPts (FotMob).",
    },
  },
];

const MD_FIELDS: { name: string; doc: Doc }[] = [
  {
    name: "table[]",
    doc: {
      pt: "Uma entrada por equipa: mean_pts, std_pts, mean_gd e as probabilidades p_champion, p_top3 e p_relegation (despromoção significa acabar em 17.º ou 18.º; o 16.º vai ao play-off e não conta). p_champion e p_relegation incluem ainda _lo/_hi: os percentis 3 e 97 da mesma probabilidade calculada em 100 blocos de 500 simulações. Isso mede a dispersão de uma estimativa com 500 simulações, cerca de dez vezes o erro de Monte Carlo do número publicado (±0,4 pontos percentuais com 50\u00a0000 simulações), e não a incerteza do modelo. O site não mostra esses campos, e p_top3 não tem _lo/_hi.",
      en: "One entry per team: mean_pts, std_pts, mean_gd and the probabilities p_champion, p_top3 and p_relegation (relegation means finishing 17th or 18th; 16th goes to the play-off and is not counted). p_champion and p_relegation also carry _lo/_hi: the 3rd and 97th percentiles of the same probability across 100 blocks of 500 simulations. That is the spread of a 500-simulation estimate, about ten times the Monte Carlo error of the published figure (±0.4 percentage points with 50,000 simulations), not the model’s uncertainty. The site does not display them, and p_top3 has no _lo/_hi.",
    },
  },
  {
    name: "actual_standings[]",
    doc: {
      pt: "Classificação real no momento da previsão: played, points, gf, ga e gd.",
      en: "Real table at forecast time: played, points, gf, ga and gd.",
    },
  },
  {
    name: "xpts_table[]",
    doc: {
      pt: "Pontos esperados a partir do xG de cada jogo: xpts, xgf, xga e played. Não usa os parâmetros do modelo.",
      en: "Expected points from each match’s xG: xpts, xgf, xga and played. Does not use the model’s parameters.",
    },
  },
  {
    name: "team_strengths{}",
    doc: {
      pt: "Ataque e defesa por equipa, em escala logarítmica centrada em zero. Valores positivos de defense significam pior defesa.",
      en: "Attack and defence per team, on a log scale centred at zero. Positive values of defense mean a worse defence.",
    },
  },
  {
    name: "position_probs{}",
    doc: {
      pt: "Por equipa, a probabilidade de acabar em cada posição, do 1.º ao último lugar. A soma é 1.",
      en: "Per team, the probability of finishing in each position, from first to last. Sums to 1.",
    },
  },
  {
    name: "next_matchday{}",
    doc: {
      pt: "A jornada seguinte com p_home, p_draw e p_away por jogo. Pode incluir jogos adiados de jornadas anteriores.",
      en: "The next matchday with p_home, p_draw and p_away per fixture. May include postponed matches from earlier rounds.",
    },
  },
  {
    name: "matchday_results[] / matches_remaining[]",
    doc: {
      pt: "matchday_results reúne os resultados entrados desde a publicação anterior, que podem ser de mais do que uma jornada (jogos adiados ou antecipados). matches_remaining lista os jogos da jornada em curso ainda por disputar quando o ficheiro foi gerado (com kickoff quando conhecido) e fica vazio quando a jornada termina, mesmo havendo jogos adiados. Um mdNN.json não corta exatamente na jornada NN: actual_standings indica quantos jogos cada equipa já tinha.",
      en: "matchday_results holds the results that came in since the previous publication, which may span more than one round (postponed or brought-forward matches). matches_remaining lists games of the current round still to play when the file was generated (with kickoff where known) and empties once the round finishes, even with postponed games outstanding. An mdNN.json is not cut strictly at matchday NN: actual_standings shows how many games each team had played.",
    },
  },
  {
    name: "season, matchday, model, n_sims, timestamp",
    doc: {
      pt: "Metadados do ficheiro: época, jornada, modelo, número de simulações e data da última geração (UTC, ISO 8601). Um mdNN.json é regenerado no mesmo endereço enquanto a jornada decorre, à medida que entram resultados, pelo que timestamp marca a última regeneração e não a primeira publicação. Em 2026-27, model é joint_sot (o modelo anterior) na pré-época (md00) e bivcross (o modelo atual, Poisson bivariado com remates à baliza) a partir da jornada 1; toda a época 2025-26 usa joint_sot.",
      en: "File metadata: season, matchday, model, simulation count and time of last generation (UTC, ISO 8601). An mdNN.json is regenerated at the same address while its round is under way as results come in, so timestamp is the last regeneration rather than the first publication. In 2026-27, model is joint_sot (the previous model) in pre-season (md00) and bivcross (the current model, bivariate Poisson with shots on target) from matchday 1 onward; all of 2025-26 uses joint_sot.",
    },
  },
];

/* ---------------------------------------------------------------- helpers */

/** The current season's game manifest, raw (null when absent). */
async function loadGameManifest(): Promise<{ season?: string; matchdays?: ManifestRoundLike[] } | null> {
  try {
    const file = path.join(process.cwd(), "public", "data", "football", "liga-2026-27", "game_fixtures.json");
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Where the game's lock and scoring rules part from the calendar, from the
 * manifest itself (audit M2, F18): a round published after its games began,
 * and a postponed game scored on its original round's forecast.
 */
function gameNotes(rounds: ManifestRoundLike[], locale: string): string[] {
  const pt = locale !== "en";
  const notes: string[] = [];
  for (const l of latePublications(rounds)) {
    notes.push(pt
      ? `Jornada ${l.matchday}: as probabilidades do modelo foram publicadas a ${formatLongDate(l.publishedAt, locale)}, depois de ${l.startedBefore} dos ${l.total} jogos terem começado. Ninguém podia jogar essa jornada. A partir da jornada ${l.matchday + 1}, as probabilidades são publicadas antes do primeiro jogo.`
      : `Matchday ${l.matchday}: the model's probabilities were published on ${formatLongDate(l.publishedAt, locale)}, after ${l.startedBefore} of its ${l.total} games had started. Nobody could play that round. From matchday ${l.matchday + 1} on, the probabilities are published before the first game.`);
  }
  // Postponed games close with their own round (audit FA2-05): the rule is
  // said once, then each game with its new date and the round's lock.
  const postponed = earlyLocks(rounds).map(e => pt
    ? `${teamDisplayName(e.home)} – ${teamDisplayName(e.away)} (jornada ${e.matchday}, fechada a ${formatLongDate(e.roundLocksAt, locale)}, jogo a ${formatKickoff(e.kickoff, locale)})`
    : `${teamDisplayName(e.home)} – ${teamDisplayName(e.away)} (matchday ${e.matchday}, closed on ${formatLongDate(e.roundLocksAt, locale)}, game on ${formatKickoff(e.kickoff, locale)})`);
  if (postponed.length) {
    notes.push(pt
      ? `Os jogos adiados fecham com a sua jornada e contam com as probabilidades que o modelo publicou para ela: ${postponed.join("; ")}.`
      : `Postponed games close with their matchday and are scored on the probabilities the model published for it: ${postponed.join("; ")}.`);
  }
  // Odds frozen while the previous round was still being played (audit
  // FA2-04, FRESH-02): they miss the results still to come.
  const frozen = frozenBeforePreviousRoundEnded(rounds);
  if (frozen.length) {
    const list = frozen.map(f => f.matchday);
    const last = frozen[frozen.length - 1];
    const join = (xs: number[]) => xs.length > 1 ? `${xs.slice(0, -1).join(", ")}${pt ? " e " : " and "}${xs[xs.length - 1]}` : `${xs[0]}`;
    notes.push(pt
      ? `As probabilidades ${list.length > 1 ? "das jornadas" : "da jornada"} ${join(list)} foram fixadas antes do fim da jornada anterior, sem os resultados que faltavam (por exemplo, as da jornada ${last.matchday} a ${formatLongDate(last.publishedAt, locale)}, com a jornada ${last.previous} ainda a decorrer até ${formatLongDate(last.previousLastKickoff, locale)}). É com essas probabilidades que o modelo é avaliado no jogo.`
      : `The probabilities for matchday${list.length > 1 ? "s" : ""} ${join(list)} were fixed before the previous round ended, without the results still to come (for example, matchday ${last.matchday}'s on ${formatLongDate(last.publishedAt, locale)}, with matchday ${last.previous} still being played until ${formatLongDate(last.previousLastKickoff, locale)}). The model is scored in the game on those probabilities.`);
  }
  const noSource = roundsWithoutSource(rounds);
  notes.push(pt
    ? `O registo de cada jogo está em game_fixtures.json: published_at diz quando as probabilidades foram fixadas e probs_source de que publicação vieram (ficheiro e commit). O mdNN.json com esse nome pode ter sido regenerado depois, por isso o seu timestamp e os seus números podem não coincidir com os do jogo.${noSource.length ? ` ${noSource.length > 1 ? "As jornadas" : "A jornada"} ${noSource.join(pt ? " e " : " and ")} não ${noSource.length > 1 ? "têm" : "tem"} probs_source.` : ""}`
    : `Each game's record is in game_fixtures.json: published_at says when the probabilities were fixed and probs_source which publication they came from (file and commit). The mdNN.json of that name may have been regenerated since, so its timestamp and numbers may not match the game's.${noSource.length ? ` Matchday${noSource.length > 1 ? "s" : ""} ${noSource.join(" and ")} ${noSource.length > 1 ? "have" : "has"} no probs_source.` : ""}`);
  return notes;
}

/** Every mdNN.json's next_matchday in the current season (empty when unreadable). */
async function loadNextMatchdays(): Promise<MatchdayFileNext[]> {
  const dir = path.join(process.cwd(), "public", "data", "football", "liga-2026-27");
  try {
    const names = (await readdir(dir)).filter(n => /^md\d+\.json$/.test(n)).sort();
    return await Promise.all(
      names.map(async file => ({
        file,
        next_matchday: (JSON.parse(await readFile(path.join(dir, file), "utf8")) as MatchdayFileNext).next_matchday ?? null,
      })),
    );
  } catch {
    return [];
  }
}

function docFor(name: string) {
  return FILE_DOCS.find(d => d.match.test(name));
}

function formatBytes(bytes: number, pt: boolean) {
  const loc = pt ? "pt-PT" : "en-GB";
  if (bytes >= 1024 * 1024)
    return `${new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024))} MB`;
  return `${new Intl.NumberFormat(loc).format(Math.round(bytes / 1024))} KB`;
}

/** Collapse repeated patterns (28 matchday files) into one documented row. */
function groupFiles(files: PublishedFile[]) {
  const groups = new Map<
    string,
    { label: string; doc: Doc | null; thirdParty: Doc | null; names: string[]; bytes: number }
  >();

  for (const f of files) {
    const d = docFor(f.name);
    const key = d?.label ?? f.name;
    const existing = groups.get(key);
    if (existing) {
      existing.names.push(f.name);
      existing.bytes += f.bytes;
    } else {
      groups.set(key, {
        label: key,
        doc: d?.doc ?? null,
        thirdParty: d?.thirdParty ?? null,
        names: [f.name],
        bytes: f.bytes,
      });
    }
  }
  return [...groups.values()];
}

/* ------------------------------------------------------------------- page */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = locale === "en" ? copy.en : copy.pt;
  return createPageMetadata({
    locale,
    path: `/desporto/liga/dados`,
    title: siteTitle(c.title),
    description: c.description,
  });
}

export default async function LigaDataPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== "en";
  const c = pt ? copy.pt : copy.en;
  const [seasons, manifest, nextMatchdays]: [
    PublishedSeason[],
    Awaited<ReturnType<typeof loadGameManifest>>,
    MatchdayFileNext[],
  ] = await Promise.all([
    loadPublishedFootballData(),
    loadGameManifest(),
    loadNextMatchdays(),
  ]);
  const notes = gameNotes(manifest?.matchdays ?? [], locale);
  // Read from the files (audit FA3-06), beside the two field rows they qualify.
  const comparison = compareNextMatchdays(nextMatchdays, manifest?.matchdays ?? []);
  const fieldExtra: Record<string, string | null> = {
    "next_matchday{}": nextMatchdayPartialSentence(comparison, locale),
    "season, matchday, model, n_sims, timestamp": nextMatchdayDriftSentence(comparison, locale),
  };

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <LigaSectionNav current="dados" locale={locale} />
      <PageHero
        measure="wide"
        compact
        back={{ href: "/desporto/liga", label: c.back, locale }}
        eyebrow={c.kicker}
        title={c.title}
        lede={c.standfirstA}
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-10"><div className="max-w-5xl">
        <p className="max-w-3xl mb-10 text-base text-stone-700 leading-relaxed">
          {c.standfirstB}
        </p>

        {/* Published files */}
        <section className="mb-14">
          <h2 className="text-2xl md:text-[28px] mb-1">{c.filesTitle}</h2>
          <p className="text-sm text-stone-500 mb-6 max-w-3xl">{c.filesIntro}</p>

          {seasons.length === 0 ? (
            <p className="text-sm text-stone-500">{c.unavailable}</p>
          ) : (
            seasons.map(season => {
              const groups = groupFiles(season.files);
              return (
                <div key={season.season} className="mb-10">
                  <div className="flex items-baseline gap-3 mb-1">
                    <h3 className="text-base text-stone-900">
                      {pt ? "Época" : "Season"} {season.season}
                    </h3>
                    <span className="text-[12px] font-semibold text-graphite">
                      {season.current ? c.currentSeason : c.archived}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mb-4 font-mono break-all">
                    {SITE}
                    {season.basePath}/
                  </p>

                  <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${c.filesTitle}, ${season.season}`}>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-stone-300">
                          <th
                            scope="col"
                            className="text-[12px] font-semibold text-graphite py-2 text-left w-28 sm:w-52"
                          >
                            {c.file}
                          </th>
                          <th
                            scope="col"
                            className="text-[12px] font-semibold text-graphite py-2 text-left"
                          >
                            {c.meaning}
                          </th>
                          <th
                            scope="col"
                            className="text-[12px] font-semibold text-graphite py-2 text-right w-20"
                          >
                            {c.size}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {groups.map(g => {
                          const sample = g.names[g.names.length - 1];
                          return (
                            <tr key={g.label} className="border-b border-stone-100 align-top">
                              <td className="py-3 pr-3">
                                <a
                                  href={`${season.basePath}/${sample}`}
                                  className="inline-flex min-h-11 items-center font-mono text-xs text-ink underline underline-offset-4 break-all"
                                >
                                  {g.label}
                                </a>
                                {g.names.length > 1 && (
                                  <div className="text-[11px] text-stone-500 mt-0.5">
                                    {g.names.length} {c.files} ({g.names[0]} …{" "}
                                    {g.names[g.names.length - 1]})
                                  </div>
                                )}
                              </td>
                              <td className="py-3 pr-3 text-stone-600 leading-relaxed [overflow-wrap:anywhere]">
                                {g.doc ? (pt ? g.doc.pt : g.doc.en) : "—"}
                                {g.thirdParty && (
                                  <span className="mt-1 block text-xs text-stone-500">
                                    <strong className="font-semibold text-stone-700">{c.thirdPartyLabel}</strong>{" "}
                                    {pt ? g.thirdParty.pt : g.thirdParty.en}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 text-right tabular-nums text-stone-500 text-xs whitespace-nowrap">
                                {formatBytes(g.bytes, pt)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* Schema */}
        <section className="mb-14">
          <h2 className="text-2xl md:text-[28px] mb-1">{c.schemaTitle}</h2>
          <p className="text-sm text-stone-500 mb-6 max-w-3xl">{c.schemaIntro}</p>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={c.schemaTitle}>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-300">
                  <th
                    scope="col"
                    className="text-[12px] font-semibold text-graphite py-2 text-left w-64"
                  >
                    {c.field}
                  </th>
                  <th
                    scope="col"
                    className="text-[12px] font-semibold text-graphite py-2 text-left"
                  >
                    {c.meaning}
                  </th>
                </tr>
              </thead>
              <tbody>
                {MD_FIELDS.map(f => (
                  <tr key={f.name} className="border-b border-stone-100 align-top">
                    <td className="py-3 pr-3 font-mono text-xs text-stone-800 break-all">
                      {f.name}
                    </td>
                    <td className="py-3 text-stone-600 leading-relaxed">
                      {pt ? f.doc.pt : f.doc.en}
                      {fieldExtra[f.name] ? ` ${fieldExtra[f.name]}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Game manifest notes */}
        {notes.length > 0 && (
          <section className="mb-14" aria-labelledby="notas-jogo">
            <h2 id="notas-jogo" className="text-2xl md:text-[28px] mb-1">
              {pt ? "Notas sobre o jogo Contra o Modelo" : "Notes on the Beat the Model game"}
            </h2>
            <p className="text-sm text-stone-500 mb-4 max-w-3xl">
              {pt
                ? "Jogos e jornadas em que o fecho das escolhas ou a avaliação não seguem o calendário."
                : "Games and matchdays where the lock or the scoring does not follow the calendar."}
            </p>
            <ul className="max-w-3xl list-disc space-y-2 pl-5 text-sm leading-relaxed text-stone-700">
              {notes.map((n) => <li key={n.slice(0, 40)}>{n}</li>)}
            </ul>
          </section>
        )}

        {/* Usage */}
        <section className="mb-14">
          <h2 className="text-2xl md:text-[28px] mb-1">{c.usageTitle}</h2>
          <p className="text-sm text-stone-500 mb-4 max-w-3xl">{c.usageIntro}</p>
          <pre tabIndex={0} role="region" aria-label={c.usageTitle} className="bg-forest text-paper text-xs overflow-x-auto p-4 leading-relaxed max-sm:whitespace-pre-wrap max-sm:[overflow-wrap:anywhere]">
            <code>{pt
              ? `# um ficheiro de jornada (o mais recente é o NN mais alto)
curl -s ${SITE}/data/football/liga-2026-27/md01.json | jq '.table[0]'

# a classificação final e a diferença pontos − xPts de 2025-26
curl -s ${SITE}/data/football/liga-2025-26/review.json | jq '.luck[:3]'`
              : `# one matchday file (the latest is the highest NN)
curl -s ${SITE}/data/football/liga-2026-27/md01.json | jq '.table[0]'

# the 2025-26 final table and the points − xPts gap
curl -s ${SITE}/data/football/liga-2025-26/review.json | jq '.luck[:3]'`}</code>
          </pre>
        </section>

        {/* Licence + provenance */}
        <section className="pt-8 border-t border-stone-200">
          <h2 className="text-sm font-bold text-stone-500 mb-3">
            {c.licenceTitle}
          </h2>
          <div className="space-y-3 text-sm text-stone-500 leading-relaxed max-w-3xl">
            <p>
              {c.licenceOwn} (
              <a href={c.licenceUrl} className="font-semibold text-ink underline underline-offset-4">
                CC BY-NC 4.0
              </a>
              ){c.licenceOwnAfter}
            </p>
            <p>{c.licenceThirdParty}</p>
            <p>{c.licenceWarranty}</p>
          </div>

          <h2 className="text-sm font-bold text-stone-500 mb-3 mt-8">
            {c.provenanceTitle}
          </h2>
          <p className="text-sm text-stone-500 leading-relaxed max-w-3xl">
            {c.provenance}
          </p>

          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link
              href="/desporto/liga/metodologia"
              locale={locale}
              className="text-sm font-medium text-ink underline underline-offset-4 inline-flex min-h-11 items-center gap-1 group"
            >
              {c.methodology}
              <ArrowRight aria-hidden="true" className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              href="/desporto/liga/2025-26"
              locale={locale}
              className="text-sm font-medium text-ink underline underline-offset-4 inline-flex min-h-11 items-center gap-1 group"
            >
              {c.review}
              <ArrowRight aria-hidden="true" className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </section>
      </div></div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
