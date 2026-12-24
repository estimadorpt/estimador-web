import { BRAND } from '@/lib/brand';
import { HEMICYCLE, SEAT_ORDER, hemicycleLayout } from '@/lib/simulator/hemicycle';
import { Square } from '@/components/viz/Square';
import { listColor } from './copy';
import styles from './Simulator.module.css';

export { SEAT_ORDER };

const { width: W, cx: CX, cy: CY, rIn: R_IN, rOut: R_OUT } = HEMICYCLE;

const LAYOUT = hemicycleLayout(230);
/** A seat's side: each square turns to face the centre, so the rows stay even along the arc. */
const SEAT = 9.2;

/**
 * The scenario's parliament: 230 seats as squares facing the centre, coloured by list, with the 116-seat line at the
 * top of the arc. Drawn from seat totals alone; the readout beside it says the same in words,
 * so the drawing is hidden from screen readers. The majority is text of the page over the drawing,
 * not text inside it, so it keeps its size on a narrow phone.
 */
export function Hemicycle({ seats, majority = 116, caption }: { seats: Record<string, number>; majority?: number; caption: string }) {
  const fills: string[] = [];
  for (const list of SEAT_ORDER) for (let i = 0; i < (seats[list] ?? 0); i++) fills.push(listColor(list));
  return (
    <div className="relative" aria-hidden="true">
    <svg viewBox={`0 0 ${W} ${CY + 14}`} className={`block h-auto w-full ${styles.inkMarks}`} focusable="false">
      {LAYOUT.map((p, i) => (
        <Square
          key={i}
          className={fills[i] ? styles.dot : undefined}
          cx={p.x}
          cy={p.y}
          side={SEAT}
          turn={90 - (p.angle * 180) / Math.PI}
          fill={fills[i] ?? BRAND.paper}
          stroke={fills[i] ? 'none' : BRAND.faint}
          strokeWidth={fills[i] ? 0 : 1}
        />
      ))}
      <line x1={CX} x2={CX} y1={CY - R_OUT - 12} y2={CY - R_IN + 10} stroke={BRAND.ink} strokeWidth={1.5} />
    </svg>
    <p className="absolute inset-x-0 bottom-[9%] text-center text-xs text-graphite">
      <span className="fig block text-xl text-ink">{majority}</span>
      {caption}
    </p>
    </div>
  );
}
