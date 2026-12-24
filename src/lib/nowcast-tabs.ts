export type NowcastPage = 'resumo' | 'sondagens' | 'deputados' | 'circulos' | 'concelhos' | 'quem-mudou' | 'metodologia';

const BASE = '/eleicoes/proximas-legislativas';

/** The live nowcast's pages, in the order a reader goes: the overview, the polls, the seats, the districts, the municipalities, who switched, the method. */
const NOWCAST_TABS: ReadonlyArray<{ key: NowcastPage; href: string; pt: string; en: string }> = [
  { key: 'resumo', href: BASE, pt: 'Resumo', en: 'Overview' },
  { key: 'sondagens', href: `${BASE}/sondagens`, pt: 'Sondagens', en: 'Polls' },
  { key: 'deputados', href: `${BASE}/deputados`, pt: 'Deputados', en: 'Seats' },
  { key: 'circulos', href: `${BASE}/circulos`, pt: 'Círculos', en: 'Districts' },
  { key: 'concelhos', href: `${BASE}/concelhos`, pt: 'Concelhos', en: 'Municipalities' },
  { key: 'quem-mudou', href: `${BASE}/quem-mudou`, pt: 'Quem mudou', en: 'Who switched' },
  { key: 'metodologia', href: `${BASE}/metodologia`, pt: 'Metodologia', en: 'Method' },
];

/** The pages a reader is offered: "Quem mudou" joins once its file is published. */
export const nowcastTabs = (hasTransfers: boolean) => NOWCAST_TABS.filter(tab => hasTransfers || tab.key !== 'quem-mudou');
