import type { SVGProps } from 'react';

/**
 * The site's one data shape in an SVG: a square centred on a point, standing for one thing
 * counted or placed (a seat, a poll, the end of a line). `turn` (degrees) faces it along an
 * arc, as the parliament's seats do. Plot charts use `symbol: "square"`.
 */
export function Square({ cx, cy, side, turn, ...rest }: Omit<SVGProps<SVGRectElement>, 'x' | 'y' | 'width' | 'height' | 'cx' | 'cy'> & { cx: number; cy: number; side: number; turn?: number }) {
  const r = (n: number) => Number(n.toFixed(2));
  return <rect x={r(cx - side / 2)} y={r(cy - side / 2)} width={r(side)} height={r(side)} transform={turn ? `rotate(${r(turn)} ${r(cx)} ${r(cy)})` : undefined} {...rest} />;
}
