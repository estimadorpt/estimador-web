import { Link } from '@/i18n/routing';
import { partyColors } from '@/lib/config/colors';
import { formatElectionDayMonth } from '@/lib/election-display';
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { hundredTitle, recordWords, type HundredOutcomes, type RecordRow } from '@/lib/nowcast-outcomes';
import { nowcastOverview, type AvailableNowcast } from '@/lib/nowcast-overview';
import { HundredResults } from './HundredResults';

const PATH = '/eleicoes/proximas-legislativas';
const ARCHIVE = '/eleicoes/legislativas';
/** The parties on the ruler; the rest are one line under it. */
const SHOWN = 3;

const link = 'text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink';

/**
 * The homepage's lead: the live legislative estimate as one hundred possible results. The
 * headline counts who comes first; the seats, their margins and the parties' order are the
 * Resumo page's (`nowcastOverview`). Under them, what we forecast last time and what
 * happened: that sentence lives here only, so it is on the page while the estimate is.
 */
export function NowcastHero({ locale, nowcast, hundred, record }: { locale: string; nowcast: AvailableNowcast; hundred: HundredOutcomes; record: readonly RecordRow[] }) {
  const loc: NowcastLocale = locale === 'en' ? 'en' : 'pt';
  const pt = loc === 'pt';
  const { file } = nowcast;
  const { rows, prevYear } = nowcastOverview(nowcast, locale);
  const last = recordWords(record, prevYear, loc);
  const day = (iso: string) => formatElectionDayMonth(iso, locale);

  return (
    <section aria-labelledby="home-nowcast" className="min-w-0">
      <p className="mb-1 text-[15px] font-semibold leading-5 text-ink">{pt ? 'Se as legislativas fossem hoje' : 'If Portugal voted today'}</p>
      <h1 id="home-nowcast" className="text-balance text-[29px] leading-[1.08] min-[900px]:text-[44px] min-[900px]:leading-[1.04]">{hundredTitle(hundred, loc)}</h1>
      <HundredResults
        locale={loc}
        hundred={hundred}
        groups={nowcast.majorities.map(m => m.parties)}
        rows={rows.slice(0, SHOWN).map(({ party, seats, lo, hi, before }) => ({ party, seats, lo, hi, before }))}
        others={rows.slice(SHOWN).map(({ party, seats }) => ({ party, seats }))}
        colours={Object.fromEntries(hundred.parties.map(p => [p, partyColors[p as keyof typeof partyColors] ?? 'var(--color-graphite)']))}
        previousYear={prevYear}
      />
      {last && (
        <p className="mt-3 text-[15px] leading-[21px] text-ink">
          {last.before}<Link href={ARCHIVE} locale={locale} className={link}>{last.linked}</Link>{last.after}
        </p>
      )}
      <p className="mt-1.5 text-[15px] leading-[21px] text-graphite">
        <Link href={PATH} locale={locale} className={`${link} font-semibold`}>{pt ? 'Ver a estimativa completa' : 'See the full estimate'}</Link>{' '}
        {pt
          ? `de ${day(file.run.as_of)}, com ${file.polls.length} sondagens até ${day(file.run.last_poll)}. Não há eleições marcadas.`
          : `of ${day(file.run.as_of)}, with ${file.polls.length} polls up to ${day(file.run.last_poll)}. No election has been called.`}
      </p>
    </section>
  );
}
