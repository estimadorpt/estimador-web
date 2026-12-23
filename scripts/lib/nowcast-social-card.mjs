/**
 * The legislative nowcast's post image: the Resumo page read at a glance. The
 * page's headline, then the five largest parties as its seat table draws them
 * (scripts/social.mts passes the rows nowcastOverview gives the page): the
 * estimated seats, the 90% margin as the yellow band on one ruler, the 2025
 * result as the black square, the majority of 116 marked on the ruler.
 */

import { h, svg, renderCard, COLOR, formatShortDate } from './og-render.mjs';
import { shell, headline, intervalBand, label, readingKey, CARD_WIDTH } from './og-cards.mjs';

export const NOWCAST_CARD_HEIGHT = 675;
const SCALE = { min: 0, max: 120 };
const TICKS = [0, 30, 60, 90];
const MAJORITY = 116;

/** The seat ruler: 0 to 120, with the majority line labelled. */
function seatRuler(width) {
  const x = v => ((v - SCALE.min) / (SCALE.max - SCALE.min)) * width;
  return h('div', { display: 'flex', flexDirection: 'column', width },
    h('div', { display: 'flex', position: 'relative', height: 18, width },
      ...TICKS.map((v, i) => h('div', { position: 'absolute', top: 0, display: 'flex', fontSize: 14, color: COLOR.muted, ...(i === 0 ? { left: 0 } : { left: x(v) - 20, width: 40, justifyContent: 'center' }) }, String(v))),
      h('div', { position: 'absolute', top: 0, right: width - x(MAJORITY) - 4, display: 'flex', fontSize: 14, fontWeight: 600, color: COLOR.ink }, String(MAJORITY))),
    svg('svg', { width, height: 8, viewBox: `0 0 ${width} 8` },
      svg('rect', { x: 0, y: 7, width, height: 1, fill: COLOR.scale }),
      ...TICKS.map(v => svg('rect', { x: Math.max(0, x(v) - 0.5), y: 2, width: 1, height: 6, fill: COLOR.scale })),
      svg('rect', { x: x(MAJORITY) - 1, y: 0, width: 2, height: 8, fill: COLOR.ink })));
}

/** The majority line through a row, under its band. */
function majorityLine(width, height) {
  const x = ((MAJORITY - SCALE.min) / (SCALE.max - SCALE.min)) * width;
  return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, style: { position: 'absolute', top: 0, left: 0 } },
    svg('rect', { x: x - 0.5, y: 0, width: 1, height, fill: COLOR.ink }));
}

export function buildNowcastCard({ title, asOf, lastPoll, rows }) {
  const BAND_W = 470;
  const col = { name: 250, seats: 140, band: BAND_W };
  const ROW_H = 50;
  const headRow = h('div', { display: 'flex', alignItems: 'flex-end', paddingBottom: 8 },
    h('div', { width: col.name, fontSize: 16, color: COLOR.muted }, 'Partido'),
    h('div', { width: col.seats, fontSize: 16, color: COLOR.muted, display: 'flex', justifyContent: 'flex-end', paddingRight: 30 }, 'Deputados'),
    h('div', { display: 'flex', flexDirection: 'column', width: col.band },
      h('div', { fontSize: 16, color: COLOR.muted, marginBottom: 2 }, 'Deputados, de 0 a 120 (maioria com 116)'),
      seatRuler(col.band)),
    h('div', { flexGrow: 1, fontSize: 16, color: COLOR.muted, display: 'flex', justifyContent: 'flex-end' }, 'Margem (90%)'));
  const row = (r, i) => h('div', { display: 'flex', alignItems: 'center', height: ROW_H, borderTop: i === 0 ? `2px solid ${COLOR.ink}` : `1px solid ${COLOR.grid}` },
    h('div', { width: col.name, display: 'flex', alignItems: 'center' },
      h('div', { width: 15, height: 15, backgroundColor: r.color, marginRight: 14 }),
      h('div', { fontSize: 29, fontWeight: 600 }, r.name)),
    h('div', { width: col.seats, display: 'flex', justifyContent: 'flex-end', paddingRight: 30 },
      h('div', { fontSize: 36, fontWeight: 700, letterSpacing: -0.5 }, String(r.seats))),
    h('div', { width: col.band, height: ROW_H - 2, display: 'flex', alignItems: 'center', position: 'relative' },
      majorityLine(col.band, ROW_H - 2),
      intervalBand({ lo: r.lo, md: r.seats, hi: r.hi, ...SCALE, now: r.before, width: col.band })),
    h('div', { flexGrow: 1, display: 'flex', justifyContent: 'flex-end', fontSize: 23, color: COLOR.muted }, `${r.lo}\u2013${r.hi}`));

  return shell({
    height: NOWCAST_CARD_HEIGHT,
    head: { title: 'Próximas legislativas', aside: `estimativa de ${formatShortDate(asOf)}` },
    footerLeft: readingKey(['now', 'band'], 'pt', { fontSize: 18, words: { now: 'resultado de 2025', band: 'margem do modelo (90%)' } }),
    footerRight: 'estimador.pt',
  },
    h('div', { display: 'flex', flexDirection: 'column', marginTop: 20 },
      headline(title, { lines: 2, size: 46 }),
      label(`Sondagens até ${formatShortDate(lastPoll)}. Sem eleições marcadas.`, { fontSize: 21, marginTop: 8 })),
    h('div', { display: 'flex', flexDirection: 'column', marginTop: 'auto', marginBottom: 16, paddingTop: 12 },
      headRow,
      ...rows.map(row)));
}

/** The card as PNG bytes; `scale` 1 gives 1200×675. */
export function renderNowcastCard(data, { scale = 2 } = {}) {
  return renderCard(buildNowcastCard(data), { width: CARD_WIDTH, height: NOWCAST_CARD_HEIGHT, scale });
}
