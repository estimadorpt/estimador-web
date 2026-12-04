import { partyColors } from '@/lib/config/colors';
import { art, partyName } from '@/lib/nowcast-copy';
import type { LeadHistogram as LeadHistogramData } from '@/lib/nowcast-summary';

const colour = (p: string) => (p === 'tie' ? '#b5b5b5' : partyColors[p as keyof typeof partyColors] ?? '#5e5e5e');

/**
 * Every simulation, by one party's lead over another in votes, coloured by which of the two wins
 * more seats (after El País's "¿Quién queda primero?", Kiko Llaneras, 26 Nov 2026).
 * Two colours only: the first version also coloured the draws where a third party came first, and
 * the owner found it hard to read (4 Dec 2026). The heading's point is where the colour flips
 * against the dashed line at a tie in votes.
 */
export function LeadHistogram({ h, locale }: { h: LeadHistogramData; locale: string }) {
  const pt = locale !== 'en';
  const outcomes = [h.a, h.b, ...((h.share.tie ?? 0) >= 0.005 ? ['tie'] : [])];
  const pct = (p: number) => (p < 0.01 ? (pt ? 'menos de 1%' : 'under 1%') : `${Math.round(p * 100)}%`);
  const name = (o: string) => {
    if (o === 'tie') return pt ? 'empate nos deputados' : 'tied on seats';
    const other = o === h.a ? h.b : h.a;
    return pt ? `${partyName(o)} elege mais do que ${art(other)}` : `${partyName(o)} wins more than ${partyName(other)}`;
  };
  const max = Math.max(...h.bins.map(b => Object.values(b.counts).reduce((s, v) => s + v, 0)));
  const lo = h.bins[0]?.x ?? 0;
  const hi = (h.bins.at(-1)?.x ?? 0) + 1;
  const xPos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const ticks = Array.from({ length: Math.floor(hi / 5) - Math.ceil(lo / 5) + 1 }, (_, i) => (Math.ceil(lo / 5) + i) * 5);
  const sign = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
  // The heading's point, pointed at on the chart: in the bar next to the tie in votes, the party
  // behind on votes still wins more seats (the independent read of 4 Dec found it went unnoticed).
  const note = (() => {
    const c = h.crossover;
    if (c == null || c === 0 || Math.abs(c) > 5) return null;
    const bin = h.bins.find(b => b.x === (c > 0 ? 0 : -1));
    const [ahead, winner] = c > 0 ? [h.a, h.b] : [h.b, h.a];
    const seg = bin?.counts[winner] ?? 0;
    if (!bin || seg / max < 0.05) return null;
    const below = outcomes.slice(0, outcomes.indexOf(winner)).reduce((s, o) => s + (bin.counts[o] ?? 0), 0);
    return {
      left: c > 0,
      x: ((bin.x + 0.5 - lo) / (hi - lo)) * 100,
      y: 100 - ((below + seg / 2) / max) * 100,
      text: pt ? `${partyName(ahead)} com mais votos, ${partyName(winner)} com mais deputados` : `${partyName(ahead)} ahead on votes, ${partyName(winner)} ahead on seats`,
    };
  })();
  const zero = ((0 - lo) / (hi - lo)) * 100;
  return (
    <figure className="m-0">
      <ul className="space-y-0.5">
        {outcomes.map(o => (
          <li key={o} className="flex items-baseline gap-2">
            <i aria-hidden="true" className="inline-block h-3 w-3 shrink-0 self-center" style={{ background: colour(o) }} />
            <span className="w-[2.4em] shrink-0 font-display text-[20px] font-extrabold tabular-nums text-ink">{pct(h.share[o] ?? 0)}</span>
            <span className="text-[15px] text-ink">{name(o)}</span>
          </li>
        ))}
      </ul>
      {/* Above the bars, either side of the dashed line: the heading's point, and what the line is. */}
      <div className="relative mt-3 h-12" aria-hidden="true">
        {note && (
          <span className={`absolute bottom-1 max-w-[44%] text-[12.5px] font-semibold leading-4 text-ink ${note.left ? 'text-right' : 'text-left'}`} style={note.left ? { right: `${100 - zero + 2.5}%` } : { left: `${zero + 2.5}%` }}>{note.text}</span>
        )}
        <span className={`absolute bottom-1 whitespace-nowrap text-[12px] text-graphite ${note?.left === false ? '-translate-x-full pr-1.5' : 'pl-1.5'}`} style={{ left: xPos(0) }}>{pt ? 'empate nos votos' : 'tied on votes'}</span>
      </div>
      <div className="relative h-[180px] border-b border-ink sm:h-[220px]" role="img" aria-label={pt
        ? `Cada barra é uma diferença nos votos entre ${art(h.a)} e ${art(h.b)}; a cor diz qual dos dois elege mais deputados. ${outcomes.map(o => `${name(o)}: ${pct(h.share[o] ?? 0)}`).join('; ')}.`
        : `Each bar is a gap in votes between ${partyName(h.a)} and ${partyName(h.b)}; the colour shows which of the two wins more seats. ${outcomes.map(o => `${name(o)}: ${pct(h.share[o] ?? 0)}`).join('; ')}.`}>
        <div className="absolute inset-0 flex items-end gap-px" aria-hidden="true">
          {h.bins.map(b => (
            <div key={b.x} className="flex h-full flex-1 flex-col-reverse">
              {outcomes.map(o => (b.counts[o] ? <span key={o} className="block w-full" style={{ height: `${(b.counts[o] / max) * 100}%`, background: colour(o) }} /> : null))}
            </div>
          ))}
        </div>
        <span aria-hidden="true" className="absolute -top-12 bottom-0 border-l-2 border-dashed border-ink" style={{ left: xPos(0) }} />
        {note && (
          <>
            <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible text-ink" viewBox="0 0 100 100" preserveAspectRatio="none">
              <line x1={note.left ? zero - 2 : zero + 2} y1={-4} x2={note.x} y2={note.y} stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            </svg>
            <span aria-hidden="true" className="absolute h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" style={{ left: `${note.x}%`, top: `${note.y}%` }} />
          </>
        )}
      </div>
      <div className="relative h-5 text-[12px] tabular-nums text-graphite" aria-hidden="true">
        {ticks.map(t => (
          <span key={t} className="absolute top-1 -translate-x-1/2" style={{ left: xPos(t) }}>{sign(t)}</span>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[12.5px] text-graphite" aria-hidden="true">
        <span>← {pt ? `${partyName(h.b)} à frente nos votos` : `${partyName(h.b)} ahead on votes`}</span>
        <span>{pt ? `${partyName(h.a)} à frente nos votos` : `${partyName(h.a)} ahead on votes`} →</span>
      </div>
      <figcaption className="mt-2 text-[12.5px] text-graphite">
        {pt
          ? 'Quanto mais alta a barra, mais provável é essa diferença nos votos. A cor mostra quem elege mais deputados.'
          : 'The taller the bar, the likelier that gap in votes. The colour shows who wins more seats.'}
      </figcaption>
    </figure>
  );
}
