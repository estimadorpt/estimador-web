'use client';

import { Swatch } from '@/components/nowcast/parts';
import { Square } from '@/components/viz/Square';
import { BRAND } from '@/lib/brand';
import { leadRange, leadText, nightName, type NeedleReading, type NightPair, type NightReplay, type NightView } from '@/lib/election-night';
import { formatElectionNumber } from '@/lib/election-display';
import type { NowcastLocale } from '@/lib/nowcast-copy';
import { useGlide } from './useGlide';

/** The dial, in the drawing's own units. */
const W = 400, H = 214, CX = 200, CY = 196, R = 164;
/** The band runs between these radii, inside the ruler; its caps reach a little past it. */
const BAND = [R - 30, R - 10] as const;
/** Half a turn less a margin at each end, so the last labels stay on the drawing. */
const SWEEP = 82;
const SCALE = {
  votes: { max: 20, minor: 1, major: 5 },
  seats: { max: 60, minor: 5, major: 20 },
} as const;

const round = (v: number) => Number(v.toFixed(2));

/**
 * Who is ahead and by how much: the site's ruler bent into an arc, with a tie at the top. The needle is
 * the projection, the yellow band its 90% margin, the black square the plain count and the dash the
 * final result. It leans to the side of the party ahead, and glides as parishes come in.
 */
export function Needle({ reading, pair, result, view, replay, scene, locale }: {
  reading: NeedleReading;
  pair: NightPair;
  /** The final lead, for a past night. */
  result: number | null;
  view: NightView;
  replay: Pick<NightReplay, 'names'>;
  /** Changes when the dial is another one, so the needle does not sweep between two scales. */
  scene: string;
  locale: NowcastLocale;
}) {
  const pt = locale === 'pt';
  const { max, minor, major } = SCALE[view];
  const names = [nightName(replay, pair[0]), nightName(replay, pair[1])] as const;
  const counted = reading.count != null;
  const [low, mid, high, count] = useGlide([reading.low, reading.mid, reading.high, reading.count ?? 0], `${scene} ${counted}`);

  /** Degrees from the vertical, to the right for the right-hand party. */
  const turn = (v: number) => (Math.min(max, Math.max(-max, v)) / max) * SWEEP;
  const at = (v: number, r: number) => {
    const a = (turn(v) * Math.PI) / 180;
    return [round(CX + r * Math.sin(a)), round(CY - r * Math.cos(a))] as const;
  };
  const ray = (v: number, from: number, to: number) => { const [a, b] = [at(v, from), at(v, to)]; return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`; };
  const arc = (from: number, to: number, r: number) => { const [a, b] = [at(from, r), at(to, r)]; return `M${a[0]} ${a[1]}A${r} ${r} 0 0 1 ${b[0]} ${b[1]}`; };
  const band = () => {
    const [inner, outer] = BAND;
    const [a, b, c, d] = [at(low, outer), at(high, outer), at(high, inner), at(low, inner)];
    return `M${a[0]} ${a[1]}A${outer} ${outer} 0 0 1 ${b[0]} ${b[1]}L${c[0]} ${c[1]}A${inner} ${inner} 0 0 0 ${d[0]} ${d[1]}Z`;
  };
  const marks = Array.from({ length: (2 * max) / minor + 1 }, (_, k) => -max + k * minor);
  const [nx, ny] = at(count, R);
  // A result right under the needle is dashed outside the arc only, or it frays the needle's edge.
  const covered = result != null && Math.abs(turn(result) - turn(mid)) < 2;
  const lead = leadText(reading.mid, names, view, locale);
  const unit = view === 'votes' ? (pt ? 'pontos' : 'points') : pt ? 'deputados' : 'seats';

  return (
    <div className="mx-auto w-full max-w-[540px]">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden="true" focusable="false">
        <path d={arc(-max, max, R)} fill="none" stroke={BRAND.ink} strokeWidth={1} />
        {marks.map(v => (
          <path key={v} d={ray(v, R, R + (v % major === 0 ? 10 : 5))} stroke={v % major === 0 ? BRAND.ink : 'var(--color-scale)'} strokeWidth={1} />
        ))}
        {marks.filter(v => v % major === 0).map(v => {
          const [x, y] = at(v, R + 21);
          return <text key={v} x={x} y={y + 5} textAnchor="middle" fontSize={14} fill="var(--color-graphite)" className="tabular-nums">{formatElectionNumber(Math.abs(v), locale)}</text>;
        })}
        <path d={band()} fill="var(--color-signal)" />
        <path d={`${ray(low, BAND[0] - 4, BAND[1] + 4)}${ray(high, BAND[0] - 4, BAND[1] + 4)}`} stroke={BRAND.ink} strokeWidth={1.5} />
        {result != null && <path d={ray(result, covered ? R : BAND[0] - 12, R + 13)} stroke={BRAND.ink} strokeWidth={1.25} strokeDasharray="4 3" />}
        <path d={ray(mid, 0, R - 3)} stroke={BRAND.ink} strokeWidth={4} />
        <Square cx={CX} cy={CY} side={15} turn={turn(mid)} fill={BRAND.ink} />
        {counted && <Square cx={nx} cy={ny} side={12} turn={turn(count)} fill={BRAND.ink} stroke={BRAND.paper} strokeWidth={1.5} />}
      </svg>
      <div aria-hidden="true" className="flex justify-between text-sm font-semibold text-ink">
        {pair.map((party, k) => <span key={party} className="inline-flex items-center gap-1.5"><Swatch party={party} />{names[k]} {pt ? 'à frente' : 'ahead'}</span>)}
      </div>
      <p className="mt-2 text-center">
        <span className="fig block text-2xl leading-none text-ink">{lead}</span>
        <span className="mt-2 block text-sm text-graphite">{unit}, {leadRange(reading, names, view, locale)}</span>
      </p>
    </div>
  );
}
