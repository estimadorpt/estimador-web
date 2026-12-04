import { getTranslations } from 'next-intl/server';
import { ChannelHead } from '@/components/instrument';
import { Disclosure } from '@/components/viz/Disclosure';
import { SeatBars } from '@/components/nowcast/SeatBars';
import { GovernBlock } from '@/components/nowcast/GovernBlock';
import { NowcastSource, SeatKey, SeatTable } from '@/components/nowcast/parts';
import { TextLink } from '@/components/brand/TextLink';
import { formatElectionLongDate, formatElectionShortDate } from '@/lib/election-display';
import { partyName } from '@/lib/nowcast-copy';
import { nowcastOverview, type AvailableNowcast } from '@/lib/nowcast-overview';

const PATH = '/eleicoes/proximas-legislativas';

/**
 * The homepage's lead: the live legislative nowcast, read from the same files and in the
 * same words as its Resumo page (`nowcastOverview`), so the two never disagree. The finding
 * is that page's h1; under it the standfirst, the seat columns (`SeatBars`, its table twin
 * folded underneath) and, beside them from `lg`, who could govern without Chega (`GovernBlock`,
 * the Resumo page's own).
 */
export async function NowcastHero({ locale, nowcast }: { locale: string; nowcast: AvailableNowcast }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const pt = locale !== 'en';
  const { file } = nowcast;
  const { run } = file;
  const { rows, title, lede, prevYear, firstPoll, emigrationNote } = nowcastOverview(nowcast, locale);
  const longDate = (iso: string) => formatElectionLongDate(iso, locale);
  const shortDate = (iso: string) => formatElectionShortDate(iso, locale);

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
          <GovernBlock nowcast={nowcast} locale={locale} heading="h3" headingClassName="text-[19px] font-semibold leading-6 text-ink" />
        </div>
      </div>

      <NowcastSource polls={file.polls.length} from={longDate(firstPoll)} to={longDate(run.last_poll)} note={emigrationNote} locale={locale} />
      <p className="mt-1">
        <TextLink href={PATH} locale={locale} className="text-[15px]">
          <span>{pt ? 'A estimativa inteira: sondagens, deputados e círculos' : 'The whole estimate: polls, seats and districts'}&nbsp;<span aria-hidden="true">→</span></span>
        </TextLink>
      </p>
    </section>
  );
}
