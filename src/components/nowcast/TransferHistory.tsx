import type { NowcastLocale } from '@/lib/nowcast-copy';
import { ABSTAINED, leastChanged, monthSeries, pastOrigin, type VoteTransfers } from '@/lib/vote-transfers';
import { flowLabel, leastTitle, monthsTitle, monthText, originTitle, transfersCopy } from '@/lib/vote-transfers-copy';
import { formatSignedNumber } from '@/lib/typography';
import { ProbBar } from '@/components/instrument';
import { ChartTable } from '@/components/viz/ChartTable';
import { HundredVoters } from './HundredVoters';
import { MonthLines } from './MonthLines';
import { countText, GroupSwatch, rangeText } from './transfer-parts';

interface Props { file: VoteTransfers; locale: NowcastLocale }

/** The voters of the large party that keeps the fewest, from the first survey to today: a line a party, and the two ends with the difference. */
export function MonthsBlock({ file, locale }: Props) {
  const series = monthSeries(file);
  if (!series) return null;
  const copy = transfersCopy(locale);
  const { party, dates, lines } = series;
  const year = file.run.previous.slice(0, 4);
  const signed = (v: number) => formatSignedNumber(v, locale, 0);
  const cell = (p: (typeof lines)[number]['values'][number], strong = false) => (
    <td className="py-1.5 pl-3 text-right tabular-nums">
      <span className={strong ? 'font-display text-lg font-bold leading-5 text-ink' : 'text-base leading-5 text-ink'}>{countText(p)}</span>
      <span className="block whitespace-nowrap text-xs leading-4 text-graphite">{rangeText(p.range, locale)}</span>
    </td>
  );
  return (
    <section id="meses" aria-labelledby="meses-titulo" className="border-t border-ink pt-3">
      <h2 id="meses-titulo" className="text-xl text-ink">{monthsTitle(file, locale)}</h2>
      <p className="mt-1 max-w-3xl text-sm text-graphite">{copy.monthsNote(party, year)}</p>
      <div className="mt-4 grid items-start gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <MonthLines series={series} locale={locale} />
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{copy.monthsTable(party)}</caption>
          <thead>
            <tr className="border-b border-ink text-xs text-graphite">
              <th scope="col" className="pb-1 text-left font-normal"><span className="sr-only">{copy.inHundred}</span></th>
              <th scope="col" className="pb-1 pl-3 text-right font-normal">{monthText(dates[0], locale, 'short')}</th>
              <th scope="col" className="pb-1 pl-3 text-right font-normal">{copy.today}</th>
              <th scope="col" className="pb-1 pl-3 text-right font-normal">{copy.difference}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(l => (
              <tr key={l.to} className="border-b border-grid">
                <th scope="row" className="py-1.5 text-left font-normal text-ink">
                  <span className="flex items-center gap-1.5 text-base leading-5"><GroupSwatch group={party} />{l.to !== party && <GroupSwatch group={l.to} />}<span>{flowLabel(party, l.to, locale)}</span></span>
                </th>
                {cell(l.values[0])}
                {cell(l.values.at(-1)!, true)}
                <td className="py-1.5 pl-3 text-right tabular-nums">
                  <span className="text-base leading-5 text-ink">{signed(l.values.at(-1)!.n - l.values[0].n)}</span>
                  <span className="block whitespace-nowrap text-xs leading-4 text-graphite">{rangeText(l.change, locale, signed)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ChartTable
        caption={copy.monthsCaption(party, year)}
        columns={[copy.monthHead, ...lines.map(l => flowLabel(party, l.to, locale))]}
        align={['left', ...lines.map(() => 'right' as const)]}
        rows={dates.map((d, i) => [i === dates.length - 1 ? copy.today : monthText(d, locale, 'short'), ...lines.map(l => `${countText(l.values[i])} (${rangeText(l.values[i].range, locale)})`)])}
        summaryLabel={copy.monthsTwin}
        className="max-w-3xl"
      />
    </section>
  );
}

/** A hundred voters of the past election that brought the most people who had not voted at the one before. */
export function OriginBlock({ file, locale }: Props) {
  const origin = pastOrigin(file);
  if (!origin) return null;
  const copy = transfersCopy(locale);
  return (
    <section id="origem" aria-labelledby="origem-titulo" className="border-t border-ink pt-3">
      <h2 id="origem-titulo" className="text-xl text-ink">{originTitle(file, locale)}</h2>
      <p className="mb-4 mt-1 text-sm text-graphite">{copy.originNote(origin.from)}</p>
      <HundredVoters id="origem-cem" title={copy.originGroup(origin.party, origin.to)} row={origin.row} own={ABSTAINED} columnHead={copy.inYear(String(origin.from))} locale={locale} />
    </section>
  );
}

/** The fewest people who can have done something else at each election, from the official results alone. */
export function LeastBlock({ file, locale }: Props) {
  const rows = leastChanged(file);
  if (rows.length === 0) return null;
  const copy = transfersCopy(locale);
  return (
    <section id="minimo" aria-labelledby="minimo-titulo" className="border-t border-ink pt-3">
      <h2 id="minimo-titulo" className="text-xl text-ink">{leastTitle(file, locale)}</h2>
      <p className="mt-1 text-sm text-graphite">{copy.leastNote}</p>
      <table className="mt-3 w-full border-collapse text-sm">
        <caption className="sr-only">{copy.leastCaption}</caption>
        <thead>
          <tr className="border-b border-ink text-xs text-graphite">
            <th scope="col" className="pb-1 text-left font-normal"><span className="sr-only">{copy.electionsHead}</span></th>
            <th scope="col" className="pb-1 pl-3 text-right font-normal">{copy.leastHead}</th>
            <td className="w-[11rem] max-sm:w-[7rem]" />
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.to} className="border-b border-grid">
              <th scope="row" className="whitespace-nowrap py-2 text-left text-base font-normal text-ink">{copy.period(r.from, r.to)}</th>
              <td className="pl-3 text-right font-display text-lg font-bold tabular-nums text-ink">{r.people}</td>
              <td className="pl-4"><ProbBar p={r.people / 100} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
