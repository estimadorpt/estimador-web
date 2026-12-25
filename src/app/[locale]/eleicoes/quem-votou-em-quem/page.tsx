import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadVoterGroups } from '@/lib/utils/data-loader';
import { formatElectionNumber } from '@/lib/election-display';
import { ALL, readGroup, scaleTop, smallestGroups, type Group } from '@/lib/voter-groups';
import { ageRuns, electorateTitle, groupName, optionName, pageLede, pageTitle, whole } from '@/lib/voter-groups-copy';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { EmptyStateMark } from '@/components/brand/EmptyStateMark';
import { TextLink } from '@/components/brand/TextLink';
import { ChannelHead } from '@/components/instrument';
import { ChartTable } from '@/components/viz/ChartTable';
import { Disclosure } from '@/components/viz/Disclosure';
import { Electorates } from '@/components/voters/Electorates';
import { GroupExplorer } from '@/components/voters/GroupExplorer';

/**
 * Who voted for whom in 2025, by sex, age and education: the simulator's group table read with its
 * margins (src/lib/voter-groups.ts). While the published table has no margins the page says so, is
 * noindex and is linked from nowhere.
 */
const PATH = '/eleicoes/quem-votou-em-quem';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Quem votou em quem nas legislativas de 2025' : 'Who voted for whom in Portugal’s 2025 election',
    description: pt
      ? 'O voto em cada partido por sexo, idade e escolaridade, no país e em cada distrito. Escolhe um grupo para ver como votou.'
      : 'Each party’s vote by sex, age and education, across the country and in every district. Pick a group to see how they voted.',
    index: (await loadVoterGroups()) !== null,
  });
}

export default async function WhoVotedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: param } = await params;
  setRequestLocale(param);
  const t = await getTranslations({ locale: param });
  const locale = param === 'en' ? 'en' : 'pt';
  const pt = locale === 'pt';
  const v = await loadVoterGroups();
  const hero = { compact: true, back: { href: '/eleicoes/arquivo', label: t('nav.elections'), locale }, eyebrow: pt ? 'Legislativas de 2025' : '2025 parliamentary election' };

  if (!v) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <main id="main-content" tabIndex={-1}>
          <PageHero {...hero} title={pt ? 'Os dados de quem votou em quem ainda não estão publicados' : 'The breakdown of who voted for whom is not published yet'} />
          <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-6 px-4 py-10">
            <EmptyStateMark />
            <TextLink href="/eleicoes/legislativas" locale={locale}>{pt ? 'Legislativas de 2025' : 'The 2025 election'}</TextLink>
          </div>
        </main>
        <SiteFooter locale={locale} />
      </div>
    );
  }

  // The reading opens on the first age that somebody else than the winner led: the title's own.
  const runs = ageRuns(v);
  const winner = readGroup(v, { sex: ALL, band: ALL, edu: ALL }).parties[0].list;
  const start: Group = { sex: ALL, band: (runs.find(r => r.clear && r.list !== winner) ?? runs[0]).from, edu: ALL };
  const groups = smallestGroups(v);
  const source = pt
    ? 'Resultados oficiais (SGMAI), INE (Censos 2021), sondagem à boca das urnas da Universidade Católica para a RTP e Estudo Eleitoral Português 2024 (ICS). Cálculos do estimador.pt.'
    : 'Official results (SGMAI), INE (2021 Census), Universidade Católica exit poll for RTP and the 2024 Portuguese Election Study (ICS). Calculations by estimador.pt.';

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <PageHero {...hero} title={pageTitle(v, locale)} lede={pageLede(v, locale)} />
        <div className="mx-auto max-w-7xl space-y-12 px-4 pb-14 pt-2">
          <div>
            <GroupExplorer v={v} start={start} top={scaleTop(v)} locale={locale} />
            <ChartTable
              caption={pt ? 'Os 36 grupos em todo o país' : 'The 36 groups across the country'}
              summaryLabel={pt ? 'Ver os 36 grupos em tabela' : 'View the 36 groups as a table'}
              columns={[pt ? 'Grupo' : 'Group', ...v.parties.map(p => optionName(p, locale)), pt ? 'Não votaram' : 'Did not vote']}
              rows={groups.map(g => {
                const r = readGroup(v, g);
                const cell = (s: { share: number; low: number; high: number }) => `${whole(s.share, locale)} (${whole(s.low, locale)}–${whole(s.high, locale)})`;
                return [groupName(g, locale), ...v.parties.map(p => cell(r.parties.find(x => x.list === p)!)), cell(r.away)];
              })}
              align={['left', ...v.parties.map(() => 'right' as const), 'right']}
            />
          </div>

          <section aria-labelledby="de-quem-sao-os-votos">
            <ChannelHead id="de-quem-sao-os-votos" title={electorateTitle(v, locale)} />
            <div className="mt-4"><Electorates v={v} title={electorateTitle(v, locale)} locale={locale} /></div>
          </section>

          <section id="metodo" aria-label={pt ? 'Método' : 'Method'} className="border-t border-ink pt-2">
            <Disclosure summary={pt ? 'Como chegámos a estes números' : 'How we worked this out'}>
              <div className="mt-2 max-w-3xl space-y-3 text-base text-ink">
                {(pt ? [
                  'Ninguém sabe em quem votou cada pessoa. Os Censos de 2021 dizem quantas pessoas de cada sexo, idade e escolaridade vivem em cada distrito. Os resultados oficiais dão o total de votos de cada partido em cada distrito. A sondagem à boca das urnas da Universidade Católica para a RTP, com 35\u00a0022 entrevistas, mostra como se distribuiu o voto por sexo, idade e escolaridade. As nossas estimativas respeitam estas três fontes ao mesmo tempo.',
                  'Quem ficou em casa não aparece numa sondagem à boca das urnas. Esses dados vêm do Estudo Eleitoral Português de 2024, do Instituto de Ciências Sociais.',
                  `Repetimos o cálculo ${formatElectionNumber(400, locale)} vezes com outras amostras possíveis. A margem é o intervalo que cobre nove em cada dez desses resultados.`,
                  'A sondagem só foi feita no continente. Nos distritos, nos Açores e na Madeira, aplicamos as diferenças entre grupos do continente ao resultado oficial de cada círculo, com margens mais largas. Supomos também que a escolaridade tem o mesmo peso em todas as idades. Seis inquéritos desde 2009 apoiam essa ideia, mas são pequenos.',
                  'Contamos cidadãos portugueses com 18 ou mais anos que viviam em Portugal em 2021. Por isso, a percentagem de quem não votou é menor do que a abstenção oficial, que inclui todos os inscritos, muitos dos quais já não vivem no país. Os votos da emigração ficam de fora.',
                ] : [
                  'Nobody knows how any individual voted. The 2021 Census shows how many people of each sex, age and level of education live in each district. The official results give each party’s vote total in each district. The Universidade Católica exit poll for RTP, with 35,022 interviews, shows how voting broke down by sex, age and education. Our estimates match all three sources at once.',
                  'People who stayed at home do not appear in an exit poll. Those figures come from the 2024 Portuguese Election Study, by the Institute of Social Sciences in Lisbon.',
                  `We repeated the calculation ${formatElectionNumber(400, locale)} times with other possible samples. The margin is the range that covers nine in ten of those results.`,
                  'The exit poll covered the mainland only. For the districts, the Azores and Madeira, we apply the mainland differences between groups to the local official result, with wider margins. We also assume education carries the same weight at every age. Six surveys since 2009 support this, but they are small.',
                  'We count Portuguese citizens aged 18 or over who lived in Portugal in 2021. As a result, the share who did not vote is lower than the official abstention rate, which includes everyone on the electoral roll, many of whom no longer live in the country. Votes from abroad are excluded.',
                ]).map(p => <p key={p.slice(0, 24)}>{p}</p>)}
              </div>
            </Disclosure>
            <p className="mt-2 text-xs text-graphite">{source}</p>
            <TextLink href="/eleicoes/simulador" locale={locale}>{pt ? 'Muda o voto de um grupo no simulador de mandatos' : 'Change a group’s vote in the seat simulator'}</TextLink>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
