'use client';

import * as Tabs from '@radix-ui/react-tabs';
import { Link2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Disclosure } from '@/components/viz/Disclosure';

// The "prices" statement below is the site's one canonical phrasing of the
// inflation distinction — the home economy panel (EconomyPanel.tsx,
// home.economyTitlePaused and home.economyPausedText) and this component must
// say the same thing, so a reader who arrives from either place reads the same.
// Each topic is stated, not asked (findings, not questions); the FAQ
// disclosures under them stay questions, since the reader opens them to ask.
const topics = [
  {
    id: 'prices', label: ['Preços', 'Prices'],
    title: ['Inflação mais baixa não quer dizer preços mais baixos', 'Lower inflation does not mean lower prices'],
    body: ['Inflação mais baixa significa que os preços sobem mais devagar. Só descem se a inflação for negativa.', 'Lower inflation means prices are rising more slowly. They only fall if inflation turns negative.'],
    insight: ['A 2% de inflação, um cabaz de 100 euros custa 102 um ano depois.', 'At 2% inflation, a €100 basket costs €102 a year later.'],
    question: ['O que entra no cabaz?', 'What goes into the basket?'],
    answer: ['O cabaz junta bens e serviços, cada um com o peso que tem na despesa média das famílias. Quem gasta mais em renda ou energia sente uma inflação diferente da média.', 'The basket combines goods and services, weighted by average household spending. Anyone spending more on rent or energy faces a different rate from the average.'],
  },
  {
    id: 'work', label: ['Emprego', 'Jobs'],
    title: ['Menos desemprego nem sempre significa mais emprego', 'Lower unemployment does not always mean more jobs'],
    body: ['A taxa conta quem procura trabalho na população ativa. Se alguém desiste de procurar, sai da população ativa e a taxa desce sem haver mais empregos.', 'The rate counts jobseekers within the labour force. When people stop looking, they leave the labour force and the rate drops without new jobs.'],
    insight: ['Lê a taxa de desemprego junto ao total de pessoas empregadas.', 'Read the unemployment rate beside total employment.'],
    question: ['Quem conta na população ativa?', 'Who is in the labour force?'],
    answer: ['A população ativa junta empregados e desempregados. Para contar como desempregado é preciso não ter trabalho, procurá-lo e poder começar.', 'The labour force includes people in work and the unemployed. To count as unemployed you must have no job, be looking for one and be able to start.'],
  },
  {
    id: 'activity', label: ['Atividade', 'Activity'],
    title: ['O PIB pode subir só por causa dos preços', 'GDP can rise just because prices did'],
    body: ['O PIB nominal inclui a subida dos preços. O PIB real desconta-a e mede a variação efetiva da produção.', 'Nominal GDP includes price rises. Real GDP strips them out to measure actual output.'],
    insight: ['Quando se fala de crescimento do PIB, refere-se quase sempre o crescimento real.', 'Headline GDP growth almost always refers to real growth.'],
    question: ['Porque mudam os números depois de publicados?', 'Why are figures revised after release?'],
    answer: ['As primeiras estimativas usam dados incompletos. Quando chega o resto, o INE revê os valores anteriores.', 'Initial estimates rely on incomplete data. Once the full figures arrive, INE revises earlier releases.'],
  },
];

/**
 * The three readings of /economia: one statement per topic, its explanation,
 * the point to keep and a question the reader can open. Typographic tabs over
 * a rule, no boxes, no fills, no painting.
 */
export function EconomyReading({
  locale,
  status,
}: {
  locale: string;
  /** Paused/unavailable/live status + last-reading date, rendered right beside
   * the question and answer — never as a separate section above them. */
  status?: ReactNode;
}) {
  const lang = locale === 'pt' ? 0 : 1;
  const [topicId, setTopicId] = useState('prices');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('topic');
    if (topics.some(topic => topic.id === fromUrl)) setTopicId(fromUrl!);
    const onPopState = () => {
      const next = new URLSearchParams(window.location.search).get('topic');
      if (topics.some(topic => topic.id === next)) setTopicId(next!);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function chooseTopic(value: string) {
    setTopicId(value);
    const url = new URL(window.location.href);
    url.searchParams.set('topic', value);
    url.hash = 'compreender';
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }

  async function shareTopic(topic: string) {
    const url = new URL(window.location.href);
    url.searchParams.set('topic', topic);
    url.hash = 'compreender';
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    try {
      await navigator.clipboard.writeText(url.toString());
      setNotice(lang === 0 ? 'Link copiado.' : 'Link copied.');
    } catch {
      setNotice(lang === 0 ? 'O link está na barra de endereços.' : 'The link is in the address bar.');
    }
  }

  return (
    <section id="compreender" style={{ scrollMarginTop: 90 }} aria-label={lang === 0 ? 'Ler os indicadores económicos' : 'Reading economic indicators'} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_250px]">
      <Tabs.Root value={topicId} onValueChange={chooseTopic} activationMode="automatic" className="min-w-0">
        <Tabs.List aria-label={lang === 0 ? 'Tema' : 'Topic'} className="mb-5 flex gap-x-6 border-b border-rule">
          {topics.map(topic => <Tabs.Trigger key={topic.id} value={topic.id} className="-mb-px min-h-12 min-w-0 border-b-2 border-transparent text-[15px] text-graphite hover:text-ink data-[state=active]:border-ink data-[state=active]:font-semibold data-[state=active]:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink forced-colors:data-[state=active]:outline-2 forced-colors:data-[state=active]:outline-solid">{topic.label[lang]}</Tabs.Trigger>)}
        </Tabs.List>
        {/* No id on the panels: Radix names them, and each tab's
            aria-controls points at that name. */}
        {topics.map(topic => (
          <Tabs.Content key={topic.id} value={topic.id} className="focus-visible:outline-2 focus-visible:outline-ink">
            {status && <div className="text-[12px] text-graphite">{status}</div>}
            <div className="mt-2 min-w-0">
              <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:gap-4"><h2 className="text-2xl leading-tight">{topic.title[lang]}</h2><button type="button" onClick={() => shareTopic(topic.id)} className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-semibold text-ink underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"><Link2 aria-hidden="true" size={15}/>{lang === 0 ? 'Partilhar' : 'Share'}</button></div>
              <p className="mt-3 max-w-[68ch] leading-relaxed text-ink-muted">{topic.body[lang]}</p>
            </div>
            {/* The point to keep: a ruled line in semibold ink, no tinted box. */}
            <p className="mt-6 mb-4 max-w-[68ch] border-t border-rule pt-3 text-[15px] font-semibold leading-relaxed text-ink">{topic.insight[lang]}</p>
            <Disclosure className="border-t border-line pt-2" summary={topic.question[lang]}><p className="mt-2 text-sm leading-relaxed text-ink-muted">{topic.answer[lang]}</p></Disclosure>
          </Tabs.Content>
        ))}
      </Tabs.Root>
      {/* A checklist of three labels, each with its reason: ruled, no card. */}
      <div className="border-t border-ink pt-3">
        <h2 className="text-xl">{lang === 0 ? 'Para comparar dois números' : 'Comparing two figures'}</h2>
        <ol className="mt-3 text-sm text-ink-muted">
          {(lang === 0 ? [
            ['Mesmo período', 'Não se compara a variação de um mês com a de um ano.'],
            ['Mesma unidade', 'Pontos percentuais são diferentes de percentagens, tal como euros são diferentes de índices.'],
            ['Mesma versão', 'Os números oficiais são muitas vezes revistos depois da primeira publicação.'],
          ] : [
            ['Same period', 'Do not compare a monthly change with a yearly one.'],
            ['Same unit', 'Percentage points differ from per cent, just as euros differ from indices.'],
            ['Same release', 'Official figures are often revised after their first release.'],
          ]).map(([title, body], i) => <li key={title} className="flex gap-3 border-b border-grid py-3"><span className="disp pt-px text-[13px] text-ink" aria-hidden="true">{i + 1}</span><div><h3 className="text-sm leading-snug font-semibold text-ink">{title}</h3><p className="mt-1 leading-relaxed">{body}</p></div></li>)}
        </ol>
      </div>
      <p className="sr-only" role="status">{notice}</p>
    </section>
  );
}
