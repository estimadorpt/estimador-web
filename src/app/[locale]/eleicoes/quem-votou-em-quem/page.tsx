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
      ? 'O voto de cada partido por sexo, idade e escolaridade, no país e em cada distrito. Escolhe um grupo e vê como votou.'
      : 'Each party’s vote by sex, age and education, for the country and every district. Pick a group and see how it voted.',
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
          <PageHero {...hero} title={pt ? 'Quem votou em quem ainda não está publicado' : 'Who voted for whom is not published yet'} />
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
    ? 'Resultados oficiais (SGMAI), INE (Censos 2021), sondagem à boca das urnas da Universidade Católica para a RTP e Estudo Eleitoral Português 2024 (ICS). Contas do estimador.pt.'
    : 'Official results (SGMAI), INE (2021 Census), exit poll by Universidade Católica for RTP and 2024 Portuguese Election Study (ICS). estimador.pt calculations.';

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
              summaryLabel={pt ? 'Ver os 36 grupos como tabela' : 'View the 36 groups as a table'}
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
            <Disclosure summary={pt ? 'Como fizemos estas contas' : 'How we worked this out'}>
              <div className="mt-2 max-w-3xl space-y-3 text-base text-ink">
                {(pt ? [
                  'Ninguém sabe em quem votou cada pessoa. Sabemos quantas pessoas de cada sexo, idade e escolaridade vivem em cada distrito, pelos Censos de 2021. Sabemos quantos votos teve cada partido em cada distrito, pelos resultados oficiais. E a sondagem que a Universidade Católica fez para a RTP à porta das assembleias de voto, com 35 022 entrevistas, diz como votou cada idade e cada nível de escolaridade. A tabela desta página respeita tudo isto ao mesmo tempo.',
                  'Quem ficou em casa não aparece numa sondagem à boca das urnas. Essa parte vem do Estudo Eleitoral Português de 2024, do Instituto de Ciências Sociais.',
                  `Refizemos a tabela ${formatElectionNumber(400, locale)} vezes com outras amostras possíveis. A margem é o intervalo onde ficaram nove em cada dez dessas tabelas.`,
                  'A sondagem só foi feita no continente. Nos distritos, nos Açores e na Madeira, juntamos as diferenças entre grupos do continente ao resultado oficial de lá, com margens mais largas. Supomos também que a escolaridade pesa o mesmo em todas as idades: seis inquéritos desde 2009 apoiam essa ideia, mas são pequenos.',
                  'Contamos cidadãos portugueses com 18 ou mais anos que viviam em Portugal em 2021. Por isso há aqui menos gente a não votar do que na abstenção oficial, que conta todos os inscritos, incluindo muitos que já não vivem cá. Os votos da emigração ficam de fora.',
                ] : [
                  'Nobody knows how each person voted. We know how many people of each sex, age and level of education live in each district, from the 2021 Census. We know how many votes each party had in each district, from the official results. And the exit poll that Universidade Católica ran for RTP, with 35,022 interviews, says how each age and each level of education voted. This page’s table agrees with all of it at once.',
                  'People who stayed at home are not in an exit poll. That part comes from the 2024 Portuguese Election Study, by the Institute of Social Sciences in Lisbon.',
                  `We made the table ${formatElectionNumber(400, locale)} times over with other possible samples. The margin is the range that held nine in ten of those tables.`,
                  'The poll covered the mainland only. In the districts, the Azores and Madeira we add the mainland’s gaps between groups to the official result there, with wider margins. We also take education to matter as much at every age: six surveys since 2009 back that, but they are small.',
                  'We count Portuguese citizens of 18 or over who lived in Portugal in 2021. That is why fewer people stay at home here than in the official turnout, which counts everyone on the electoral roll, many of whom no longer live in the country. Votes from abroad are left out.',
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
