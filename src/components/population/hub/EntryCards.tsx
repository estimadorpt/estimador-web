import { Action } from '@/components/brand/Action';
import { POPULATION_DOWNLOADS, POPULATION_RELEASE, POPULATION_ROUTES } from '@/lib/config/population';
import { PAGE } from '@/lib/homes/copy';
import { PAGE as CROSSES } from '@/lib/crosses/copy';
import { PAGE as COUPLES } from '@/lib/couples/copy';
import type { Locale } from '@/lib/population/labels';

interface Entry {
  key: string;
  kicker: string;
  title: string;
  text: string;
  action: string;
  href: string;
  external?: boolean;
}

function entries(locale: Locale): Entry[] {
  const pt = locale === 'pt';
  return [
    {
      key: 'homes',
      kicker: PAGE.tab[locale],
      title: PAGE.title[locale],
      text: PAGE.lede[locale],
      action: pt ? 'Fazer uma pergunta' : 'Ask a question',
      href: POPULATION_ROUTES.homes,
    },
    {
      key: 'crosses',
      kicker: CROSSES.tab[locale],
      title: CROSSES.title[locale],
      text: CROSSES.lede[locale],
      action: pt ? 'Cruzar perguntas' : 'Combine questions',
      href: POPULATION_ROUTES.crosses,
    },
    {
      key: 'couples',
      kicker: COUPLES.tab[locale],
      title: COUPLES.title[locale],
      text: COUPLES.lede[locale],
      action: pt ? 'Ver os casais' : 'See the couples',
      href: POPULATION_ROUTES.couples,
    },
    {
      key: 'quality',
      kicker: pt ? 'Qualidade' : 'Quality',
      title: pt ? 'Comparação com o INE' : 'Compared with INE',
      text: pt
        ? 'Vê a que distância a população gerada ficou das tabelas do INE, a auditoria de privacidade e as limitações.'
        : 'See how close the generated population came to INE’s tables, plus the privacy audit and limitations.',
      action: pt ? 'Ver a qualidade' : 'See the quality',
      href: POPULATION_ROUTES.quality,
    },
    {
      key: 'data',
      kicker: pt ? 'Dados' : 'Data',
      title: pt ? 'Descarregar os microdados' : 'Download the microdata',
      text: pt
        ? 'Os ficheiros de pessoas e agregados e o dicionário de variáveis estão no GitHub, sob licença CC BY-NC 4.0 (uso não comercial).'
        : 'The person and household files and the variable dictionary are on GitHub under a CC BY-NC 4.0 licence (non-commercial use).',
      action: pt ? `Abrir v${POPULATION_RELEASE}` : `Open v${POPULATION_RELEASE}`,
      href: POPULATION_DOWNLOADS.release,
      external: true,
    },
    {
      key: 'methodology',
      kicker: pt ? 'Metodologia' : 'Methodology',
      title: pt ? 'Como a população foi gerada' : 'How the population was made',
      text: pt
        ? 'Explica o modelo passo a passo, os dados usados e o que a população gerada não consegue dizer.'
        : 'Explains the model step by step, the data used and what the generated population cannot tell you.',
      action: pt ? 'Ler a metodologia' : 'Read the methodology',
      href: POPULATION_ROUTES.methodology,
    },
  ];
}

/**
 * Where to go next: the homes question, the crosstab, the couples, quality, data and method (the explainer is linked from the
 * hero, where a first-time reader starts). Each is a ruled entry (a rule above,
 * the name, a line, one action), not a card.
 */
export function EntryCards({ locale }: { locale: Locale }) {
  return (
    <ul className="grid gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
      {entries(locale).map(entry => (
        <li key={entry.key} className="flex flex-col border-t border-rule pt-3">
          <p className="mb-1 text-xs text-graphite">{entry.kicker}</p>
          <h3 className="text-lg leading-6 text-ink">{entry.title}</h3>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-graphite">{entry.text}</p>
          <div className="mt-auto pt-2">
            <Action
              href={entry.href}
              locale={entry.external ? undefined : locale}
              external={entry.external}
              variant="text"
              arrow
            >
              {entry.action}
            </Action>
          </div>
        </li>
      ))}
    </ul>
  );
}
