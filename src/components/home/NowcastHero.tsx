import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { ChannelHead } from '@/components/instrument';
import { Disclosure } from '@/components/viz/Disclosure';
import { ParliamentBar } from '@/components/charts/ParliamentBar';
import { SeatBars } from '@/components/nowcast/SeatBars';
import { NowcastSource, SeatKey, SeatTable, SumRow } from '@/components/nowcast/parts';
import { majorityThreshold } from '@/lib/config/blocs';
import { formatElectionLongDate, formatElectionShortDate } from '@/lib/election-display';
import { governTitle, partyName } from '@/lib/nowcast-copy';
import { groupLabel, nowcastOverview, type AvailableNowcast } from '@/lib/nowcast-overview';
import { seatTotal } from '@/lib/nowcast-summary';
import { NOWCAST_HOUSE_ORDER } from '@/lib/utils/data-loader';

const PATH = '/eleicoes/proximas-legislativas';

/**
 * The homepage's lead: the live legislative nowcast, read from the same files and in the
 * same words as its Resumo page (`nowcastOverview`), so the two never disagree. The finding
 * is that page's h1; under it the standfirst, the seat columns (`SeatBars`, its table twin
 * folded underneath) and, beside them from `lg`, who could govern without Chega.
 */
export async function NowcastHero({ locale, nowcast }: { locale: string; nowcast: AvailableNowcast }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const pt = locale !== 'en';
  const { file, seats, majorities } = nowcast;
  const { run } = file;
  const { rows, title, lede, prevYear, firstPoll, emigrationNote } = nowcastOverview(nowcast, locale);
  const longDate = (iso: string) => formatElectionLongDate(iso, locale);
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);
  const house = NOWCAST_HOUSE_ORDER.map(p => seats.seats.find(s => s.party === p)).filter((s): s is { party: string; seats: number } => s != null);

  return (
    <section aria-labelledby="home-nowcast" className="min-w-0">
      <ChannelHead
        id="home-nowcast"
        title={t('nowcastTitle')}
        href={PATH}
        locale={locale}
        aside={<>{pt ? 'estimativa de ' : 'estimate of '}<b className="font-semibold text-ink">{shortDate(run.as_of)}</b>{pt ? `, sondagens até ${shortDate(run.last_poll)}` : `, polls up to ${shortDate(run.last_poll)}`}</>}
      />
      <p className="disp mt-4 max-w-[30ch] text-balance text-[34px] leading-[0.98] md:text-[46px] lg:text-[56px]">{title}</p>
      <p className="mt-3 max-w-[70ch] text-[15.5px] leading-[22px]">{lede}</p>
      <p className="mt-2 max-w-[70ch] text-[13px] leading-[18px] text-graphite">{t('nowcastNote')}</p>

      <div className="mt-6 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0">
          <h3 className="sr-only">{pt ? 'Deputados por partido' : 'Seats by party'}</h3>
          <SeatBars
            rows={rows}
            locale={locale}
            label={rows.map(r => (pt ? `${partyName(r.party)} ${r.seats} deputados, entre ${r.lo} e ${r.hi}` : `${partyName(r.party)} ${r.seats} seats, ${r.lo} to ${r.hi}`)).join('; ')}
          />
          <Disclosure summary={pt ? 'Ver como tabela, com os votos' : 'Show as a table, with the votes'} className="mt-1">
            <SeatTable rows={rows} locale={locale} sinceYear={prevYear} />
            <SeatKey locale={locale} />
          </Disclosure>
        </div>

        <div className="min-w-0 lg:border-l lg:border-rule lg:pl-12">
          <h3 className="text-[19px] font-semibold leading-6 text-ink">{governTitle(majorities, pt ? 'pt' : 'en')}</h3>
          <p className="mb-2 mt-3 text-[12.5px] text-graphite">{pt ? 'Os 230 deputados, da esquerda para a direita' : 'The 230 seats, left to right'}</p>
          <ParliamentBar
            seats={house}
            majority={majorityThreshold}
            label={house.map(s => `${partyName(s.party)} ${s.seats}`).join(', ')}
            majorityLabel={pt ? `${majorityThreshold} para a maioria` : `${majorityThreshold} for a majority`}
            locale={locale}
          />
          <table className="mt-4 w-full border-collapse border-t border-ink">
            <caption className="sr-only">{pt ? 'Deputados de cada soma de partidos sem o Chega, face aos 116 da maioria.' : 'Seats for each group of parties without Chega, against the 116 of a majority.'}</caption>
            <tbody>
              {[...majorities].reverse().map(m => <SumRow key={m.parties.join('+')} parties={m.parties} label={groupLabel(m.parties, locale)} total={seatTotal(seats.seats, m.parties)} locale={locale} />)}
            </tbody>
          </table>
        </div>
      </div>

      <NowcastSource polls={file.polls.length} from={longDate(firstPoll)} to={longDate(run.last_poll)} note={emigrationNote} locale={locale} />
      <p className="mt-3 flex flex-wrap gap-x-6">
        <Link href={PATH} locale={locale} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-ink underline underline-offset-4">
          {pt ? 'A estimativa inteira: sondagens, deputados e círculos' : 'The whole estimate: polls, seats and districts'}&nbsp;<span aria-hidden="true">→</span>
        </Link>
      </p>
    </section>
  );
}
