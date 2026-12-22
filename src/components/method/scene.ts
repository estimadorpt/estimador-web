import { BRAND, FONT_STACK } from '@/lib/brand';
import type { Box, Mark } from '@/lib/scroll-scenes';

/** What a scene writes with: canvas calls that carry the scene's own opacity, so its words come and go with it. */
export class Pen {
  constructor(readonly g: CanvasRenderingContext2D, readonly alpha: number) {}
  text(s: string, x: number, y: number, o: { size?: number; bold?: boolean; align?: CanvasTextAlign; color?: string; a?: number; halo?: boolean } = {}) {
    const { g } = this;
    g.globalAlpha = this.alpha * (o.a ?? 1);
    g.font = `${o.bold ? 700 : 400} ${o.size ?? 13}px ${FONT_STACK}`;
    g.textAlign = o.align ?? 'left';
    g.textBaseline = 'middle';
    if (o.halo) {
      g.strokeStyle = BRAND.paper;
      g.lineWidth = 4;
      g.lineJoin = 'round';
      g.strokeText(s, x, y);
    }
    g.fillStyle = o.color ?? BRAND.ink;
    g.fillText(s, x, y);
  }
  width(s: string, size = 13, bold = false) {
    this.g.font = `${bold ? 700 : 400} ${size}px ${FONT_STACK}`;
    return this.g.measureText(s).width;
  }
  rect(x: number, y: number, w: number, h: number, color: string, a = 1) {
    this.g.globalAlpha = this.alpha * a;
    this.g.fillStyle = color;
    this.g.fillRect(x, y, w, h);
  }
  line(points: ReadonlyArray<readonly [number, number]>, color: string = BRAND.ink, width = 1, a = 1, dash: number[] = []) {
    if (points.length < 2) return;
    const { g } = this;
    g.globalAlpha = this.alpha * a;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.setLineDash(dash);
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    g.setLineDash([]);
  }
  area(points: ReadonlyArray<readonly [number, number]>, color: string, a = 1) {
    if (points.length < 3) return;
    const { g } = this;
    g.globalAlpha = this.alpha * a;
    g.fillStyle = color;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }
  /** The site's margin: a yellow band between ink caps, with the median tick. */
  band(lo: number, md: number, hi: number, y: number, h: number, a = 1) {
    this.rect(lo, y - h * 0.32, hi - lo, h * 0.64, BRAND.signal, a);
    for (const x of [lo, hi]) this.rect(x - 1, y - h / 2, 2, h, BRAND.ink, a);
    this.rect(md - 1.5, y - h / 2, 3, h, BRAND.ink, a);
  }
}

export interface Scene {
  /** Where every mark is once the scene is `play` through. */
  marks: (box: Box, play: number) => Array<Mark | undefined>;
  /** What is drawn under and over the marks: axes, names, counts. */
  under?: (pen: Pen, box: Box, play: number) => void;
  over?: (pen: Pen, box: Box, play: number) => void;
  /** The same picture as the scene before, carried on: it does not fade in. */
  carriesOn?: boolean;
  /** One sentence under the drawing: what it shows and where it is from. */
  note: string;
}
