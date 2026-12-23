/**
 * Words for Freguesia misteriosa, in European Portuguese ("tu") and English.
 * Sentence case, questions as headings, no emoji, no exclamation marks. The
 * other three parishes are named and placed, never described: no ranking,
 * "mais/menos" or comparison words anywhere in the game.
 */
import type { Locale } from '@/lib/population/labels';
import { clueOrdinal, errorsPhrase } from '@/lib/population/game';

const pt = {
  heroEyebrow: 'Jogo diário',
  heroTitle: 'Qual destas é a freguesia misteriosa?',
  heroLede: 'Todos os dias há quatro freguesias e pistas sobre a população sintética de uma delas. Acerta com o menor número de pistas.',
  heroMeta: 'Novo jogo à meia-noite de Lisboa',
  metaTitle: 'Qual destas é a freguesia misteriosa?',
  metaDescription: 'Jogo diário sobre a população sintética de Portugal. Quatro freguesias e pistas sobre idades, agregados, escolaridade e trabalho de uma delas.',

  howTitle: 'Como se joga?',
  howSummary: 'Descobre a qual das quatro freguesias pertencem as pistas.',
  howSteps: [
    'Uma das quatro freguesias é a resposta.',
    'As pistas mostram a população sintética dessa freguesia, a começar pelas idades. Cada erro, ou o botão «Próxima pista», abre a pista seguinte.',
    'A tua pontuação é a pista em que acertas. À meia-noite de Lisboa há um novo jogo.',
  ],
  howStorage: 'Os teus resultados ficam guardados só neste dispositivo.',

  loading: 'A carregar as freguesias de hoje…',
  loadError: 'Não foi possível carregar o jogo. Verifica a ligação e tenta outra vez.',
  retry: 'Tentar outra vez',

  dayLabel: (n: number) => `N.º ${n}`,
  clueProgress: (n: number, max: number) => `Pista ${n} de ${max}`,
  errorsShort: (n: number) => (n === 1 ? '1 erro' : `${n} erros`),
  practiceBanner: 'Jogo de um dia anterior. Não conta para as estatísticas.',
  backToToday: 'Voltar ao jogo de hoje',
  replay: 'Jogar em treino',
  replayBanner: 'Modo de treino. Este jogo não conta para as estatísticas nem fica guardado.',
  replayStop: 'Voltar ao resultado',
  replayStarted: 'Novo treino iniciado. A pista 1 está aberta.',

  choicesTitle: 'Qual destas é?',
  choicesLede: 'Escolhe a freguesia descrita pelas pistas.',
  ruledOut: 'não é esta',
  nextClue: 'Próxima pista',
  allClues: 'As seis pistas estão abertas. Escolhe entre as freguesias que restam.',
  announceWrong: (name: string, clue: number | null) => `${name} não é a resposta.${clue ? ` Abriu a pista ${clue}.` : ''}`,
  announceClue: (n: number) => `Abriu a pista ${n}.`,
  announceWon: (clue: number, errors: number, name: string, municipality: string) => `Acertaste ${clueOrdinal(clue, 'pt')}, ${errorsPhrase(errors, 'pt')}. É ${name}, concelho ${municipality}.`,

  cluesTitle: 'Pistas',
  clue: (n: number) => `Pista ${n}`,
  clueLocked: 'Fechada',
  newClue: 'Nova pista',
  mysteryFigures: 'Números da freguesia misteriosa.',
  answerFigures: (name: string) => `Números de ${name}.`,
  fallbackHidden: 'Mostram-se os números do concelho porque não há resultado publicado para a freguesia.',
  fallbackNamed: (name: string) => `Mostram-se os números do concelho (${name}) porque não há resultado publicado para a freguesia.`,
  refused: 'Não há resultado publicado para esta freguesia nesta versão, por não ter passado os critérios de qualidade.',

  locatorTitle: 'As quatro no mapa',
  locatorAnswer: 'Freguesia misteriosa',
  locatorRuledOut: 'Não é esta',
  locatorKey: 'Os números seguem a lista.',

  wonKicker: (clue: number, errors: number) => `Acertaste ${clueOrdinal(clue, 'pt')}, ${errorsPhrase(errors, 'pt')}`,
  revealHeading: 'A resposta',
  residents: 'Habitantes (INE, Censos 2021)',
  seePortrait: 'Ver a freguesia',
  share: 'Partilhar resultado',
  copied: 'Resultado copiado',
  shareFailed: 'Não foi possível partilhar. Copia o texto abaixo.',
  // After the badge, which names the size band: the release's note for it, one tap away.
  bandWhy: 'O que quer dizer?',
  next: 'Novo jogo dentro de',
  statsTitle: 'As tuas estatísticas',
  statsNote: 'Contam só os jogos feitos no próprio dia.',
  played: 'Jogos',
  currentStreak: 'Dias seguidos',
  distributionTitle: 'Pista em que acertaste',
  distributionRow: (n: number) => `${n}.ª pista`,
  attribution: 'Localização das freguesias: Direção-Geral do Território (DGT), CAOP 2021, licença',

  archiveTitle: 'Dias anteriores',
  archiveLede: 'Joga as quatro freguesias de outro dia.',
  archiveEmpty: 'Ainda não há dias anteriores. O jogo de hoje é o primeiro e amanhã passa para aqui.',
  archiveSelect: 'Escolher um dia',
  archivePlaceholder: 'Escolhe um dia…',
  archiveHint: 'O jogo abre acima e não conta para as estatísticas.',
  archiveWon: (clue: number) => `acertada ${clueOrdinal(clue, 'pt')}`,
  archivePlaying: 'em curso',
  archiveNew: 'por jogar',
};

type Copy = typeof pt;

const en: Copy = {
  heroEyebrow: 'Daily game',
  heroTitle: 'Which of these is the mystery parish?',
  heroLede: 'Every day brings four parishes and clues from the synthetic population of one of them. Work out which one in as few clues as you can.',
  heroMeta: 'New game at midnight, Lisbon time',
  metaTitle: 'Which of these is the mystery parish?',
  metaDescription: 'A daily game built on Portugal’s synthetic population. Four parishes, and clues on the ages, households, education and work of one of them.',

  howTitle: 'How do you play?',
  howSummary: 'Work out which of the four parishes the clues describe.',
  howSteps: [
    'One of the four parishes is the answer.',
    'The clues show that parish’s synthetic population, starting with ages. Each wrong pick, or “Next clue”, opens the next one.',
    'Your score is the clue you get it on. A new game starts at midnight, Lisbon time.',
  ],
  howStorage: 'Your results stay on this device only.',

  loading: 'Loading today’s parishes…',
  loadError: 'Could not load the game. Check your connection and try again.',
  retry: 'Try again',

  dayLabel: (n: number) => `No. ${n}`,
  clueProgress: (n: number, max: number) => `Clue ${n} of ${max}`,
  errorsShort: (n: number) => (n === 1 ? '1 wrong pick' : `${n} wrong picks`),
  practiceBanner: 'Game from an earlier day. It does not count towards your stats.',
  backToToday: 'Back to today’s game',
  replay: 'Play as practice',
  replayBanner: 'Practice mode. This game is not saved and does not count towards your stats.',
  replayStop: 'Back to your result',
  replayStarted: 'Practice game started. Clue 1 is open.',

  choicesTitle: 'Which one is it?',
  choicesLede: 'Pick the parish described by the clues.',
  ruledOut: 'not this one',
  nextClue: 'Next clue',
  allClues: 'All six clues are open. Pick from the parishes left.',
  announceWrong: (name: string, clue: number | null) => `${name} is not the answer.${clue ? ` Clue ${clue} is now open.` : ''}`,
  announceClue: (n: number) => `Clue ${n} is now open.`,
  announceWon: (clue: number, errors: number, name: string, municipality: string) => `You got it ${clueOrdinal(clue, 'en')}, ${errorsPhrase(errors, 'en')}. It is ${name}, ${municipality} municipality.`,

  cluesTitle: 'Clues',
  clue: (n: number) => `Clue ${n}`,
  clueLocked: 'Locked',
  newClue: 'New clue',
  mysteryFigures: 'Figures for the mystery parish.',
  answerFigures: (name: string) => `Figures for ${name}.`,
  fallbackHidden: 'These figures are for the municipality because no result was published for the parish.',
  fallbackNamed: (name: string) => `These figures are for ${name} municipality because no result was published for the parish.`,
  refused: 'No result was published for this parish in this release because it did not pass the quality checks.',

  locatorTitle: 'The four on the map',
  locatorAnswer: 'Mystery parish',
  locatorRuledOut: 'Not this one',
  locatorKey: 'The numbers match the list.',

  wonKicker: (clue: number, errors: number) => `Got it ${clueOrdinal(clue, 'en')}, ${errorsPhrase(errors, 'en')}`,
  revealHeading: 'The answer',
  residents: 'Residents (INE, 2021 Census)',
  seePortrait: 'See parish page',
  share: 'Share result',
  copied: 'Result copied',
  shareFailed: 'Could not share. Copy the text below.',
  bandWhy: 'What does this mean?',
  next: 'Next game in',
  statsTitle: 'Your stats',
  statsNote: 'Only games played on the day count.',
  played: 'Played',
  currentStreak: 'Days in a row',
  distributionTitle: 'Clue you got it on',
  distributionRow: (n: number) => `Clue ${n}`,
  attribution: 'Parish locations: Direção-Geral do Território (DGT), CAOP 2021, licence',

  archiveTitle: 'Earlier days',
  archiveLede: 'Play the four parishes of another day.',
  archiveEmpty: 'There are no earlier days yet. Today’s game is the first and moves here tomorrow.',
  archiveSelect: 'Choose a day',
  archivePlaceholder: 'Choose a day…',
  archiveHint: 'Opens on the board above and does not count towards your stats.',
  archiveWon: (clue: number) => `got ${clueOrdinal(clue, 'en')}`,
  archivePlaying: 'in progress',
  archiveNew: 'not played',
};

export const GAME_COPY: Record<Locale, Copy> = { pt, en };
export type GameCopy = Copy;
