import { loadTransferPlaces } from '@/lib/utils/data-loader';
import { loadPopulationPlaces } from '@/lib/utils/population-data-loader';
import { formatElectionLongDate, formatElectionNumber } from '@/lib/election-display';
import { withMinus } from '@/lib/typography';
import { NOWCAST_DIR } from '@/lib/legislative-nowcast';
import { ABSTAINED, counts, drawnParties, historyRows, OTHERS, partyNet, PLACES_FILE, TRANSFERS_FILE, unaskedGroups, type TransferRow, type VoteTransfers } from '@/lib/vote-transfers';
import { flowLabel, groupInList, groupName, historyTitle, netTitle, transfersCopy } from '@/lib/vote-transfers-copy';
import { ChartTable } from '@/components/viz/ChartTable';
import { Disclosure } from '@/components/viz/Disclosure';
import { TextLink } from '@/components/brand/TextLink';
import { Ruler } from '@/components/instrument';
import { PlaceTransfers, type PlaceGroup } from './PlaceTransfers';
import { LeastBlock, MonthsBlock, OriginBlock } from './TransferHistory';
import { TransferViews } from './TransferViews';
import { HundredVoters } from './HundredVoters';
import { BalanceRow, countText, GroupSwatch, people, rangeText } from './transfer-parts';

/** Lisboa, until the reader picks another or the homepage remembers their parish. */
const DEFAULT_PLACE = '1106';

/** The mainland municípios the file has, by district, for the select. */
async function placeGroups(): Promise<PlaceGroup[]> {
  const [file, index] = await Promise.all([loadTransferPlaces(), loadPopulationPlaces()]);
  if (!file || !index) return [];
  return index.regions
    .map(([id, region]) => ({
      region,
      places: index.municipalities.filter(([code, , at]) => at === id && file.places[code]).map(([code, name]) => [code, name] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], 'pt')),
    }))
    .filter(g => g.places.length > 0)
    .sort((a, b) => a.region.localeCompare(b.region, 'pt'));
}

/**
 * The page's body: the voters of the large party that keeps the fewest month by month, a hundred voters of
 * each group both ways, the balances between parties, the earlier elections, the reader's município and how it is
 * estimated. Every figure comes from the file, and a block whose figures it lacks is left out.
 */
export async function WhoSwitched({ file, locale }: { file: VoteTransfers; locale: string }) {
  const loc = locale === 'en' ? 'en' : 'pt';
  const copy = transfersCopy(locale);
  const year = file.run.previous.slice(0, 4);
  const long = (iso: string) => formatElectionLongDate(iso, locale);
  const drawn = drawnParties(file);
  const net = partyNet(file);
  const points = (v: number) => withMinus(formatElectionNumber(Math.abs(v) < 0.05 ? 0 : v, locale, 1));
  const netScale = { min: Math.floor(Math.min(0, ...net.map(n => n.points[1]))), max: Math.ceil(Math.max(1, ...net.map(n => n.points[2]))) };
  const netTicks = Array.from({ length: netScale.max - netScale.min + 1 }, (_, i) => netScale.min + i).filter(v => v % 2 === 0);
  const history = historyRows(file);
  const groups = await placeGroups();
  const codes = groups.flatMap(g => g.places.map(([code]) => code));
  const place = codes.includes(DEFAULT_PLACE) ? DEFAULT_PLACE : codes[0];
  const places = groups.length > 0 ? await loadTransferPlaces() : null;
  const polls = {
    n: file.surveys.length,
    houses: [...new Set(file.surveys.map(s => s.house))].sort((a, b) => a.localeCompare(b, 'pt')),
    from: long(file.surveys.map(s => s.fieldwork_start).sort()[0]),
    to: long(file.surveys.map(s => s.fieldwork_end).sort().at(-1)!),
  };
  // The fourth drawing: the next party whose voters the polls reached in enough numbers.
  const fourth = file.parties.slice(3).find(p => file.to[p]);

  // The twins: every group and every party, with the range beside each figure.
  const now = [...file.parties, OTHERS];
  const before = [...now, ABSTAINED];
  const asked = before.filter(g => file.to[g]);
  const twin = (rows: Record<string, TransferRow>, of: readonly string[], columns: readonly string[]) => of.map(g => {
    const parts = counts(rows[g], g);
    return [groupName(g, loc), ...columns.map(c => `${countText(parts[c])} (${rangeText(parts[c].range, locale)})`)];
  });
  const right = (n: number) => ['left' as const, ...Array.from({ length: n }, () => 'right' as const)];

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-6">
      <MonthsBlock file={file} locale={loc} />

      <section aria-labelledby="hoje-titulo" className="border-t border-ink pt-3">
        <h2 id="hoje-titulo" className="mb-3 text-xl text-ink">{copy.todayTitle}</h2>
        <TransferViews
          label={copy.viewsLabel}
          toLabel={copy.viewTo(year)}
          fromLabel={copy.viewFrom}
          to={(
            <>
              <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
                {[...drawn, ...(fourth ? [fourth] : [])].map(g => <HundredVoters key={g} id={`de-${g}`} title={copy.groupTo(g, year)} row={file.to[g]} own={g} columnHead={copy.today} locale={loc} />)}
              </div>
              <ChartTable caption={copy.twinTo(year)} columns={[copy.inYear(year), ...now.map(c => groupName(c, loc))]} align={right(now.length)} rows={twin(file.to, asked, now)} summaryLabel={copy.twinLabel} className="max-w-5xl" />
            </>
          )}
          from={(
            <>
              <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
                {file.parties.slice(0, 4).map(g => <HundredVoters key={g} id={`para-${g}`} title={copy.groupFrom(g)} row={file.from[g]} own={g} columnHead={copy.inYear(year)} locale={loc} />)}
              </div>
              <ChartTable caption={copy.twinFrom(year)} columns={[copy.today, ...before.map(c => groupName(c, loc))]} align={right(before.length)} rows={twin(file.from, file.parties, before)} summaryLabel={copy.twinLabel} className="max-w-5xl" />
            </>
          )}
        />
        <p className="mt-3 max-w-3xl text-xs leading-[19px] text-graphite">
          {copy.source(polls.n, polls.houses, polls.from, polls.to)}
          <span className="mt-1 flex flex-wrap gap-x-5">
            <a href="#como-estimamos" className="tap-target text-ink underline underline-offset-2">{copy.howLink}</a>
            <a href={`/data/${NOWCAST_DIR}/${TRANSFERS_FILE}`} className="tap-target text-ink underline underline-offset-2">{copy.download}</a>
          </span>
        </p>
      </section>

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <section aria-labelledby="saldo-titulo" className="border-t border-ink pt-3">
          <h2 id="saldo-titulo" className="text-xl text-ink">{netTitle(file, loc)}</h2>
          <p className="mt-1 text-sm text-graphite">{copy.netNote(year)}</p>
          <table className="mt-3 w-full table-fixed border-collapse text-sm">
            <caption className="sr-only">{copy.netCaption(year)}</caption>
            <colgroup><col className="w-[12rem] max-sm:w-[10rem]" /><col className="w-[2.8rem]" /><col /></colgroup>
            <thead>
              <tr className="border-b border-ink align-bottom text-xs text-graphite">
                <th scope="col" className="pb-1 text-left font-normal">{copy.balance}</th>
                <th scope="col" className="pb-1 text-right font-normal">{copy.pointsHead}</th>
                <th scope="col" className="pb-1 pl-3 font-normal"><span className="sr-only">{copy.nineInTen}</span><Ruler {...netScale} minor={1} major={2} labels={netTicks} format={v => withMinus(String(v))} /></th>
              </tr>
            </thead>
            <tbody>
              {net.map(n => <BalanceRow key={n.from + n.to} from={n.from} to={n.to} label={flowLabel(n.from, n.to, loc)} value={n.points} scale={netScale} write={points} locale={locale} />)}
            </tbody>
          </table>
        </section>

        <OriginBlock file={file} locale={loc} />
      </div>

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <LeastBlock file={file} locale={loc} />

        {history.periods.length > 1 && (
          <section aria-labelledby="antes-titulo" className="border-t border-ink pt-3 lg:row-span-2">
            <h2 id="antes-titulo" className="text-xl text-ink">{historyTitle(file, loc)}</h2>
            <p className="mt-1 text-sm text-graphite">{copy.historyNote}</p>
            <table className="mt-3 w-full border-collapse text-sm">
              <caption className="sr-only">{copy.historyCaption}</caption>
              <thead>
                <tr className="border-b border-ink text-xs text-graphite">
                  <th scope="col" className="pb-1 text-left font-normal"><span className="sr-only">{copy.balance}</span></th>
                  {history.periods.map(([a, b]) => <th key={a} scope="col" className="pb-1 pl-3 text-right font-normal">{copy.period(a, b)}</th>)}
                </tr>
              </thead>
              <tbody>
                {history.rows.map(r => (
                  <tr key={r.from + r.to} className="border-b border-grid">
                    <th scope="row" className="py-1.5 text-left font-normal text-ink">
                      <span className="flex items-center gap-1.5 text-base leading-5"><GroupSwatch group={r.from} />{r.from !== r.to && <GroupSwatch group={r.to} />}<span>{flowLabel(r.from, r.to, loc)}</span></span>
                    </th>
                    {r.values.map((v, i) => (
                      <td key={history.periods[i][0]} className="py-1.5 pl-3 text-right tabular-nums">
                        <span className={i === r.values.length - 1 ? 'font-display text-lg font-bold leading-5 text-ink' : 'text-base leading-5 text-ink'}>{countText(v)}</span>
                        <span className="block whitespace-nowrap text-xs leading-4 text-graphite">{rangeText(v.range, locale)}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {places && place && (
          <section aria-labelledby="concelho-titulo" className="border-t border-ink pt-3">
            <h2 id="concelho-titulo" className="text-xl text-ink">{copy.placeTitle(places.from, places.to)}</h2>
            <p className="mb-3 mt-1 text-sm text-graphite">{copy.placeNote(places.from, places.to, Object.keys(places.places).length)}</p>
            <PlaceTransfers url={`/data/${NOWCAST_DIR}/${PLACES_FILE}`} groups={groups} initial={place} locale={loc} caption={copy.placeCaption(places.from, places.to)} headVotes={copy.votesHead} />
          </section>
        )}

      </div>

      <section id="como-estimamos" aria-labelledby="como-titulo" className="grid gap-x-14 border-t border-ink pt-3 lg:grid-cols-2">
        <div>
          <h2 id="como-titulo" className="text-xl text-ink">{copy.howTitle}</h2>
          {copy.how(year, file.months?.dates[0]).map(p => <p key={p} className="mt-2 text-base leading-[25px] text-ink">{p}</p>)}
          <p className="mt-2"><TextLink href="/eleicoes/proximas-legislativas/metodologia" locale={locale}>{copy.methodLink}</TextLink></p>
        </div>
        <div>
          <Disclosure summary={copy.memorySummary} className="mt-2">
            <p className="text-base leading-[25px] text-ink">{copy.memory(year, file.run.memory)}</p>
            <table className="mt-3 w-full max-w-lg border-collapse text-sm">
              <caption className="sr-only">{copy.memorySummary}</caption>
              <thead>
                <tr className="border-b border-ink text-xs text-graphite">
                  <th scope="col" className="pb-1 text-left font-normal">{copy.inHundred}</th>
                  <th scope="col" className="pb-1 pl-3 text-right font-normal">{copy.withCorrection}</th>
                  <th scope="col" className="pb-1 pl-3 text-right font-normal">{copy.withoutCorrection}</th>
                </tr>
              </thead>
              <tbody>
                {drawn.map(p => (
                  <tr key={p} className="border-b border-grid">
                    <th scope="row" className="py-2 text-left font-normal text-ink"><span className="flex items-center gap-1.5 text-base"><GroupSwatch group={p} />{flowLabel(p, p, loc)}</span></th>
                    <td className="pl-3 text-right text-base tabular-nums text-ink">{counts(file.to[p], p)[p].n}</td>
                    <td className="pl-3 text-right text-base tabular-nums text-ink">{people(file.if_nobody_forgot[p]?.[p] ?? NaN)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Disclosure>
          <Disclosure summary={copy.testsSummary}>
            {copy.tests.map(p => <p key={p} className="mb-2 text-base leading-[25px] text-ink">{p}</p>)}
          </Disclosure>
          <Disclosure summary={copy.limitsSummary}>
            {copy.limits(year, polls, unaskedGroups(file).map(g => groupInList(g, loc)), Math.round(100 * file.run.new_voters)).map(p => <p key={p} className="mb-2 text-base leading-[25px] text-ink">{p}</p>)}
          </Disclosure>
        </div>
      </section>
    </div>
  );
}
