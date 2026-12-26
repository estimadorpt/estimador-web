// The pixel art: a low-res canvas stretched over the screen. Everything is
// drawn from rectangles, so there are no image files.

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const CORES = ['#e63946', '#2a9d8f', '#4f86c6', '#f4a261', '#9b5de5', '#06b58a', '#f15bb5', '#d9a520', '#7fb7e6'];
const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const HAIR = ['#2b1d14', '#4a2f1b', '#7a4a21', '#c9a227', '#1a1a1a', '#8b3a1a'];
const WEATHER = { minhoto: 'rain', micaelense: 'rain', acoriano: 'rain', mirandes: 'snow', transmontano: 'snow', beirao: 'snow' };
const FOOD = ['#f0e2bd', '#c1121f', '#d98c3f', '#6a994e'];

const brush = cx => (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

export function looks(p) {
  const h = (p.i * 7919 + p.age * 104729 + p.name.length * 31) % 9973;
  const dark = ['AO', 'CV', 'GW', 'ST', 'MZ', 'AFR'].includes(p.born);
  const man = p.sex === 'H';
  return {
    skin: dark ? SKIN[3] : p.born === 'SASIA' ? SKIN[2] : SKIN[h % 3 === 0 ? 4 : h % 2],
    hair: p.age >= 68 ? '#e8e8e8' : p.age >= 55 && h % 2 ? '#a0a0a0' : HAIR[h % HAIR.length],
    bald: man && p.age >= 45 && h % 3 === 0,
    beard: man && p.age >= 25 && h % 4 === 1,
    tash: man && p.age >= 45 && h % 4 === 2,
    glasses: p.age >= 50 ? h % 2 === 0 : p.age > 5 && h % 5 === 0,
    bun: !man && p.age >= 62,
    long: !man && p.age < 62,
    hat: h % 7 === 3
  };
}

// The big face in the dialogue box, 32 x 32.
export function retrato(canvas, p, cara, talking, frame, estado) {
  const cx = canvas.getContext('2d'); const px = brush(cx); const L = looks(p);
  const shade = 'rgba(0,0,0,.18)', baby = p.age < 6;
  const shake = cara === 'zanga' && talking && !still ? frame % 2 : 0;
  px(0, 0, 32, 32, '#24244a');
  for (let k = 0; k < 32; k += 4) px(k, (k * 3) % 32, 1, 1, '#3a3a6c');
  const x = 6 + shake, y = baby ? 8 : 6;
  if (L.long) px(x - 3, y - 1, 26, 23, L.hair);
  px(3, 27, 26, 5, p.color); px(3, 29, 26, 1, '#f4f1de'); px(11, 24, 10, 4, L.skin); px(11, 26, 10, 1, shade);
  px(x, y, 20, 20, L.skin); px(x - 1, y + 8, 22, 5, L.skin); px(x + 1, y + 20, 18, 1, L.skin);
  px(x, y + 18, 20, 2, shade);
  if (L.bald) { px(x - 1, y + 5, 2, 6, L.hair); px(x + 19, y + 5, 2, 6, L.hair); px(x + 4, y + 2, 4, 1, '#fff8'); }
  else if (baby) px(x + 8, y - 2, 4, 3, L.hair);
  else {
    px(x, y - 3, 20, 6, L.hair); px(x - 1, y - 1, 3, 9, L.hair); px(x + 18, y - 1, 3, 9, L.hair);
    if (p.sex === 'H') px(x + 4, y + 2, 6, 2, L.hair); else px(x + 2, y + 2, 9, 2, L.hair);
    if (L.bun) px(x + 6, y - 6, 8, 4, L.hair);
  }
  if (L.hat) { px(x - 1, y - 2, 22, 3, '#f4f1de'); px(x + 1, y - 5, 18, 3, '#c1121f'); px(x + 5, y - 6, 12, 2, '#c1121f'); px(x + 19, y - 4, 3, 3, '#f4f1de'); }
  // eyes and brows by mood
  const ey = y + 8, l = x + 4, r = x + 12;
  const blink = !still && (frame + p.i * 7) % 38 === 0;
  const brow = L.hair === '#e8e8e8' ? '#9a9a9a' : '#3b2416';
  if (estado?.dorme) { px(l, ey + 2, 4, 1, '#111'); px(r, ey + 2, 4, 1, '#111'); }
  else if (cara === 'riso') { px(l, ey + 1, 4, 1, '#111'); px(l, ey + 2, 1, 1, '#111'); px(l + 3, ey + 2, 1, 1, '#111'); px(r, ey + 1, 4, 1, '#111'); px(r, ey + 2, 1, 1, '#111'); px(r + 3, ey + 2, 1, 1, '#111'); }
  else if (blink) { px(l, ey + 2, 4, 1, '#111'); px(r, ey + 2, 4, 1, '#111'); }
  else {
    const big = cara === 'choque' ? 1 : 0;
    px(l, ey - big, 4, 4 + big, '#fff'); px(r, ey - big, 4, 4 + big, '#fff');
    const lx = cara === 'tonto' ? 0 : 1, rx = cara === 'tonto' ? 2 : 1;
    px(l + lx, ey + 1, 2, 2, '#111'); px(r + rx, ey + 1, 2, 2, '#111');
  }
  if (cara === 'zanga') { px(l - 1, ey - 3, 2, 1, brow); px(l + 1, ey - 2, 2, 1, brow); px(l + 3, ey - 1, 2, 1, brow); px(r - 1, ey - 1, 2, 1, brow); px(r + 1, ey - 2, 2, 1, brow); px(r + 3, ey - 3, 2, 1, brow); px(x + 1, y + 11, 18, 4, 'rgba(220,30,30,.28)'); }
  else if (cara === 'choro') { px(l, ey - 2, 2, 1, brow); px(l + 2, ey - 3, 2, 1, brow); px(r, ey - 3, 2, 1, brow); px(r + 2, ey - 2, 2, 1, brow); const t = still ? 2 : frame % 6; px(l + 1, ey + 4 + t, 2, 3, '#6cc5ff'); px(r + 1, ey + 4 + (t + 3) % 6, 2, 3, '#6cc5ff'); }
  else { const by = ey - (cara === 'choque' ? 4 : 2); px(l, by, 4, 1, brow); px(r, by, 4, 1, brow); }
  if (L.glasses) for (const g of [l - 1, r - 1]) { px(g, ey - 1, 6, 1, '#222'); px(g, ey + 4, 6, 1, '#222'); px(g, ey, 1, 4, '#222'); px(g + 5, ey, 1, 4, '#222'); }
  px(x + 9, y + 11, 2, 3, shade);
  if ((estado?.copos || 0) > 1 || cara === 'tonto') { px(x + 8, y + 11, 4, 3, '#e05252'); px(x + 2, y + 13, 3, 2, 'rgba(230,57,70,.5)'); px(x + 15, y + 13, 3, 2, 'rgba(230,57,70,.5)'); }
  if (L.beard) { px(x, y + 14, 20, 6, L.hair); }
  if (L.tash) px(x + 5, y + 14, 10, 2, L.hair);
  // mouth
  const open = talking && !still && frame % 3 !== 0;
  if (baby && !talking) { px(x + 8, y + 15, 4, 3, '#4cc9f0'); px(x + 9, y + 16, 2, 1, '#fff'); }
  else if (cara === 'zanga' && open) { px(x + 5, y + 15, 10, 4, '#5a1a1a'); px(x + 5, y + 15, 10, 1, '#fff'); }
  else if (cara === 'riso') { px(x + 5, y + 15, 10, open ? 4 : 2, '#5a1a1a'); px(x + 6, y + 15, 8, 1, '#fff'); }
  else if (cara === 'choque') px(x + 8, y + 15, 4, 4, '#5a1a1a');
  else px(x + 7, y + 16, 6, open ? 3 : 1, open ? '#5a1a1a' : '#8a3b2b');
}

// One person at the table, 18 wide. `y` is the table line they sit behind.
function pessoa(px, p, x, y, e, frame, talking) {
  const L = looks(p), small = p.age < 6 ? 7 : p.age < 13 ? 4 : 0;
  const g = e.gesto, a = still ? 0 : frame;
  const up = (g === 'levanta' || g === 'grita' ? 6 : 0) + (talking && a % 4 < 2 ? 1 : 0) - (e.dorme ? 3 : 0);
  const sh = g === 'grita' && !still ? (a % 2 ? 1 : -1) : 0;
  const t = y - 25 + small - up; x = Math.round(x + sh);
  if (L.long) px(x - 8, t - 1, 16, 15, L.hair);
  px(x - 8, t + 13, 16, y - t - 11, p.color); px(x - 3, t + 11, 6, 3, L.skin); px(x - 8, t + 16, 16, 2, '#f4f1de'); px(x - 8, t + 20, 16, 1, 'rgba(0,0,0,.2)');
  if (g === 'brinda') { px(x + 7, t + 1, 3, 11, p.color); px(x + 7, t - 5, 4, 4, '#8c1c3a'); px(x + 8, t - 1, 2, 2, '#ddd'); }
  else if (g === 'atira') { px(x + 7, t + 3, 3, 9, p.color); px(x + 7, t, 3, 3, L.skin); }
  else if (g === 'bate') { const d = a % 4 < 2 ? 0 : 5; px(x - 11, t + 10 + d, 3, 6, p.color); px(x + 8, t + 10 + d, 3, 6, p.color); }
  else { px(x - 10, t + 13, 2, 9, p.color); px(x + 8, t + 13, 2, 9, p.color); }
  px(x - 6, t, 12, 11, L.skin); px(x - 6, t + 10, 12, 1, 'rgba(0,0,0,.15)');
  if (L.bald) { px(x - 7, t + 3, 1, 4, L.hair); px(x + 6, t + 3, 1, 4, L.hair); }
  else if (p.age < 3) px(x - 1, t - 2, 2, 2, L.hair);
  else { px(x - 6, t - 2, 12, 4, L.hair); px(x - 7, t, 2, 4, L.hair); px(x + 5, t, 2, 4, L.hair); if (L.bun) px(x - 2, t - 5, 5, 3, L.hair); }
  if (L.hat) { px(x - 7, t - 1, 14, 2, '#f4f1de'); px(x - 5, t - 4, 10, 3, '#c1121f'); px(x + 5, t - 3, 2, 2, '#f4f1de'); }
  const blink = !still && (a + p.i * 5) % 40 === 0, ey = t + 4;
  if (e.dorme || blink) { px(x - 4, ey + 1, 2, 1, '#111'); px(x + 2, ey + 1, 2, 1, '#111'); }
  else { px(x - 4, ey, 2, 2, '#111'); px(x + 2, ey, 2, 2, '#111'); }
  if (e.cara === 'zanga') { px(x - 5, ey - 2, 2, 1, '#111'); px(x - 3, ey - 1, 1, 1, '#111'); px(x + 3, ey - 2, 2, 1, '#111'); px(x + 2, ey - 1, 1, 1, '#111'); }
  if (L.glasses) { px(x - 5, ey - 1, 4, 1, '#222'); px(x + 1, ey - 1, 4, 1, '#222'); }
  if (L.beard) px(x - 6, t + 8, 12, 4, L.hair); if (L.tash) px(x - 3, t + 7, 6, 1, L.hair);
  if (e.copos > 1) { px(x - 1, t + 6, 2, 2, '#e05252'); }
  if (e.cara === 'choro' && !still) { px(x - 4, ey + 3 + a % 4, 1, 2, '#6cc5ff'); px(x + 3, ey + 3 + (a + 2) % 4, 1, 2, '#6cc5ff'); }
  const open = talking && a % 2;
  px(x - 2, t + 9, 4, open ? 2 : 1, open ? '#5a1a1a' : '#8a3b2b');
  if (e.nodoa) { px(x - 5, t + 1, 5, 3, e.nodoa); px(x - 3, t + 4, 2, 3, e.nodoa); }
  if (e.dorme) { const z = still ? 0 : (a >> 2) % 5; px(x + 7, t - 2 - z, 3, 1, '#fff'); px(x + 8, t - 1 - z, 1, 1, '#fff'); px(x + 7, t - z, 3, 1, '#fff'); }
  if (g === 'grita') for (const s of [-1, 1]) { px(x + s * 11, t + 2, 3, 1, '#ffd166'); px(x + s * 10, t - 2, 2, 1, '#ffd166'); px(x + s * 10, t + 6, 2, 1, '#ffd166'); }
}

export class Cena {
  constructor(canvas) { this.cv = canvas; this.cx = canvas.getContext('2d'); this.frame = 0; this.flakes = Array.from({ length: 90 }, () => [Math.random(), Math.random()]); this.voos = []; this.abalo = 0; }

  // Big pixels: the free area above the dialogue must fit the table.
  medir(vw, vh, painel, n = 9) {
    const free = vh - painel, filas = n >> 1;
    this.alto = vw < free * 1.15;
    const need = this.alto ? [122, 98 + filas * 24] : [Math.max(170, 60 + n * 19), 104];
    const dpr = devicePixelRatio || 1;
    this.z = Math.max(1.5, Math.floor(Math.min(vw / need[0], free / need[1]) * dpr) / dpr);
    this.W = Math.ceil(vw / this.z); this.H = Math.ceil(vh / this.z); this.F = Math.floor(free / this.z);
    // Upright: the table is as long as the family, and the wall takes the rest.
    this.passo = Math.min(36, (this.F - 104) / Math.max(1, filas - 1));
    this.topo = Math.round(Math.max(64, Math.min(96, this.F - 40 - (filas - 1) * this.passo - 22)));
    this.pe = Math.min(this.F - 14, this.topo + 40 + (filas - 1) * this.passo);
    this.cv.width = this.W; this.cv.height = this.H;
    this.cv.style.width = this.W * this.z + 'px'; this.cv.style.height = this.H * this.z + 'px';
  }

  // Where each of n people sits: [x, y of the table line].
  lugar(i, n) {
    const { W, F } = this;
    if (!this.alto) { const gap = Math.min(32, (W - 36) / n); return [W / 2 + (i - (n - 1) / 2) * gap, F - 30]; }
    const head = n % 2;
    if (head && i === 0) return [W / 2, this.topo + 2];
    const k = i - head;
    return [W / 2 + (k % 2 ? 1 : -1) * 41, this.topo + 24 + (k >> 1) * this.passo];
  }

  casa(voz) {
    const { cx, W, H, F } = this, px = brush(cx), a = still ? 0 : this.frame;
    px(0, 0, W, H, '#0b1026');
    for (let k = 0; k < 40; k++) px((k * 53) % W, (k * 37) % Math.max(1, F - 40), 1, 1, (k + (a >> 3)) % 9 ? '#8d99c9' : '#fff');
    px(W - 30, 12, 10, 10, '#f4f1de'); px(W - 32, 14, 14, 6, '#f4f1de');
    const g = F - 8, c = Math.round(W / 2);
    px(0, g - 12, W, H, '#16302b'); px(0, g, W, H, WEATHER[voz] === 'snow' ? '#dfe7f2' : '#23402f');
    px(c - 40, g - 46, 80, 48, '#efe6d2'); px(c - 40, g - 6, 80, 8, '#3a6ea5');
    for (let r = 0; r < 14; r++) px(c - 46 + r * 2, g - 46 - r, 92 - r * 4, 1, r % 2 ? '#a4432b' : '#8a3522');
    if (WEATHER[voz] === 'snow') px(c - 30, g - 60, 60, 2, '#fff');
    px(c + 20, g - 68, 9, 16, '#efe6d2'); for (let k = 0; k < 4; k++) px(c + 23 + Math.sin((a + k * 9) / 6) * 3, g - 74 - k * 7 - (a % 7), 4, 4, `rgba(220,220,230,${.5 - k * .1})`);
    for (const x of [c - 31, c + 17]) { px(x, g - 34, 15, 15, '#3b2416'); px(x + 1, g - 33, 13, 13, (a >> 3) % 11 ? '#ffd166' : '#ffbe3d'); px(x + 7, g - 33, 1, 13, '#3b2416'); px(x + 1, g - 27, 13, 1, '#3b2416'); const s = x + 3 + (((a >> 2) + (x > c ? 5 : 0)) % 9); px(s, g - 27, 4, 7, '#5a3825'); px(s, g - 30, 4, 3, '#5a3825'); }
    px(c - 8, g - 30, 16, 30, '#7a1f1f'); px(c + 4, g - 15, 2, 2, '#ffd166'); px(c - 4, g - 25, 8, 8, '#24813f'); px(c - 2, g - 23, 4, 4, '#7a1f1f'); px(c - 1, g - 18, 2, 2, '#e63946');
    for (let k = 0; k < 14; k++) px(c - 42 + k * 6, g - 45 + (k % 2), 2, 2, ['#e63946', '#ffd166', '#4cc9f0', '#06d6a0'][(k + (a >> 3)) % 4]);
    this.tempo(voz, 0, 0, W, H);
    this.frame++;
  }

  tempo(voz, x, y, w, h) {
    const px = brush(this.cx), kind = WEATHER[voz]; if (!kind) return;
    this.flakes.slice(0, w > 60 ? 90 : 16).forEach(f => { if (!still) f[1] = (f[1] + (kind === 'rain' ? 5 : .7) / Math.max(h, 40)) % 1; px(x + f[0] * (w - 1), y + f[1] * (h - 2), 1, kind === 'rain' ? 3 : 1, kind === 'rain' ? '#6c8ebf' : '#fff'); });
  }

  sala(j) {
    const { cx, W, H, F } = this, px = brush(cx), a = still ? 0 : this.frame, c = Math.round(W / 2), n = j.ppl.length;
    cx.save();
    if (this.abalo > 0) { if (!still) cx.translate((a % 2 ? 1 : -1) * Math.min(3, this.abalo), 0); this.abalo--; }
    const wall = this.alto ? this.topo - 20 : F - 38;
    px(-4, 0, W + 8, wall, '#7d2f35'); for (let x = 2; x < W; x += 10) { px(x, 0, 4, wall, '#8a363c'); for (let y = 5; y < wall - 6; y += 12) px(x + 1, y + (x % 20 ? 6 : 0), 2, 2, '#c97b63'); }
    px(-4, wall - 5, W + 8, 5, '#4a2416'); px(-4, wall, W + 8, H, '#9c6b43');
    for (let y = wall + 7; y < H; y += 8) { px(-4, y, W + 8, 1, '#855836'); for (let x = (y * 7) % 23; x < W; x += 31) px(x, y - 7, 1, 7, '#855836'); }
    // window
    const wy = this.alto ? 6 : 12; px(8, wy, 32, 26, '#4a2416'); px(10, wy + 2, 28, 22, '#0b1026'); px(31, wy + 4, 4, 4, '#f4f1de'); this.tempo(j.v, 10, wy + 2, 28, 22); px(23, wy + 2, 2, 22, '#4a2416'); px(10, wy + 12, 28, 1, '#4a2416');
    px(5, wy - 1, 5, 28, '#2a6f4e'); px(38, wy - 1, 5, 28, '#2a6f4e');
    // the ancestor, who disapproves more as the night goes on
    const ax = this.alto ? c - 21 : c - 7, tilt = j.caos > 60 ? 2 : 0; px(ax, 4 + tilt, 15, 19, '#d9a520'); px(ax + 2, 6 + tilt, 11, 15, '#2a1a10'); px(ax + 4, 9 + tilt, 7, 7, '#e0ac69'); px(ax + 3, 16 + tilt, 9, 5, '#222'); px(ax + 5, 11 + tilt, 1, 1, '#111'); px(ax + 9, 11 + tilt, 1, 1, '#111'); px(ax + 5, 13 + tilt, 5, 1, '#fff'); if (j.caos > 40) { px(ax + 4, 10 + tilt, 2, 1, '#111'); px(ax + 9, 10 + tilt, 2, 1, '#111'); }
    // tree
    const tx = W - 22, ty = wall + 2, lean = j.caos > 75 ? 4 : j.caos > 50 ? 2 : 0;
    for (let r = 0; r < 6; r++) px(tx - 3 - r * 2 - lean * (5 - r) / 5, ty - 41 + r * 6, 7 + r * 4, 7, r % 2 ? '#1f6b3a' : '#24813f');
    px(tx - 1 - lean, ty - 45, 3, 4, '#ffd166'); px(tx - 1, ty - 5, 3, 5, '#4a2416');
    [[-3, 32], [2, 28], [-6, 21], [5, 18], [-9, 11], [8, 9], [0, 13], [-1, 23]].forEach(([bx, by], k) => px(tx + bx, ty - by, 2, 2, ['#e63946', '#ffd166', '#4cc9f0'][(k + (a >> 2)) % 3]));
    // people behind, then the table, then what is on it
    const seat = p => this.lugar(p.ordem, n);
    const draw = p => { const e = j.estado[p.i]; const [x, y] = seat(p); if (!e.aqui) return; if (e.fora) { px(x - 6, y - 14, 12, 16, '#4a2416'); px(x - 4, y - 12, 8, 6, '#7a4a21'); return; } pessoa(px, p, x, y, e, this.frame, j.fala === p.i); if (j.foco === p.i) { const b = still ? 0 : (a >> 1) % 3; px(x - 2, y - 39 - b, 5, 2, '#ffd166'); px(x - 1, y - 37 - b, 3, 1, '#ffd166'); px(x, y - 36 - b, 1, 1, '#ffd166'); } };
    const cloth = (x, y, w, h) => { px(x, y, w, h, '#f4f1de'); px(x, y + h, w, 5, '#d8d0b8'); for (let k = x + 1; k < x + w - 2; k += 6) px(k, y + h + 3, 3, 1, '#e63946'); };
    const sorted = [...j.ppl].sort((p, q) => seat(p)[1] - seat(q)[1]);
    if (this.alto) {
      const top = this.topo, bot = this.pe; if (n % 2) draw(sorted[0]);
      cloth(c - 29, top, 58, bot - top); px(c - 5, top, 10, bot - top, '#c1121f'); px(c - 4, top, 1, bot - top, '#f4a6a6'); px(c + 3, top, 1, bot - top, '#f4a6a6');
      sorted.slice(n % 2).forEach(draw);
      for (const p of j.ppl) { const [x, y] = seat(p); if (n % 2 && p.ordem === 0) prato(px, c, top + 3); else prato(px, x < c ? c - 21 : c + 21, y - 6); }
      comida(px, c, top + 16, a, j.caos); comida2(px, c, Math.min(bot - 14, top + 50), a, j.caos);
    } else {
      sorted.forEach(draw); const l = Math.max(4, seat({ ordem: 0 })[0] - 24), w = W - 2 * l, y = F - 32;
      cloth(l, y, w, 13); for (const p of j.ppl) prato(px, seat(p)[0], y + 2); comida(px, c - 22, y + 8, a, j.caos); comida2(px, c + 24, y + 9, a, j.caos);
      px(l + 4, F - 14, 4, 14, '#4a2416'); px(l + w - 8, F - 14, 4, 14, '#4a2416');
    }
    // what has been thrown stays where it fell
    for (const [sx, sy, k, cor] of j.nodoas) { const x = sx * W, y = sy * F; px(x, y, k + 3, k + 1, cor); px(x + 1, y - 1, k + 1, k + 3, cor); px(x + k + 4, y - 1, 1, 1, cor); px(x - 2, y + 2, 1, 1, cor); if (y < wall) px(x + 2, y + k + 2, 1, 3, cor); }
    // the guest, from behind
    const gy = this.alto ? this.pe + 14 : F - 2, gx = c;
    px(gx - 14, gy - 4, 28, 60, '#2f3e6b'); px(gx - 12, gy - 6, 24, 3, '#2f3e6b'); px(gx - 14, gy + 3, 28, 1, '#3d4f86');
    px(gx - 7, gy - 14, 14, 9, '#4a2f1b'); px(gx - 8, gy - 12, 1, 4, '#e0ac69'); px(gx + 7, gy - 12, 1, 4, '#e0ac69');
    px(gx - 8, gy - 17, 16, 4, '#f4f1de'); px(gx - 7, gy - 22, 14, 5, '#c1121f'); px(gx - 5, gy - 24, 10, 2, '#c1121f'); px(gx + 5, gy - 24, 4, 4, '#f4f1de');
    // flying food
    this.voos = this.voos.filter(v => {
      v.t += still ? 1 : .14; const t = Math.min(1, v.t), x = v.de[0] + (v.para[0] - v.de[0]) * t, y = v.de[1] + (v.para[1] - v.de[1]) * t - Math.sin(t * Math.PI) * 26;
      px(x - 2, y - 2, 5, 4, v.cor); px(x - 1, y - 3, 3, 1, v.cor); if (t < 1) return true; v.fim(); return false;
    });
    if (j.caos > 85) for (let k = 0; k < 7; k++) { const h = 4 + ((a + k * 3) % 5) * 2; px(tx - 9 + k * 3, ty - 8 - h, 3, h, k % 2 ? '#ffb703' : '#fb5607'); }
    cx.restore(); this.frame++;
  }

  atirar(j, de, para) {
    const n = j.ppl.length, A = this.lugar(j.ppl[de].ordem, n), B = para == null ? [this.W / 2, this.F - 12] : this.lugar(j.ppl[para].ordem, n), cor = FOOD[Math.floor(Math.random() * FOOD.length)];
    this.voos.push({ de: [A[0] + 8, A[1] - 24], para: [B[0], B[1] - 20], t: 0, cor, fim: () => { if (para != null) j.estado[para].nodoa = cor; j.nodoas.push([Math.random() * .9, .05 + Math.random() * .85, 2 + Math.floor(Math.random() * 3), cor]); this.abalo = 4; } });
  }
}

function prato(px, x, y) { px(x - 5, y, 10, 4, '#cfd8dc'); px(x - 4, y, 8, 3, '#fff'); px(x - 2, y, 4, 2, '#e8c98a'); }
function comida(px, x, y, a, caos) {
  px(x - 13, y - 2, 26, 7, '#b8c4ca'); px(x - 11, y - 3, 22, 6, '#eef2f3'); px(x - 8, y - 5, 14, 5, '#f3e3b3'); px(x + 5, y - 5, 4, 3, '#d9c48a'); px(x - 6, y - 2, 3, 2, '#6a994e'); px(x, y - 3, 3, 3, '#f0c04a');
  if (caos > 35) { px(x + 15, y + 2, 9, 3, '#1f5f3f'); px(x + 13, y + 3, 2, 1, '#1f5f3f'); px(x + 8, y + 5, 9, 2, '#8c1c3a'); } else { px(x + 17, y - 9, 4, 13, '#1f5f3f'); px(x + 18, y - 13, 2, 4, '#1f5f3f'); px(x + 17, y - 4, 4, 4, '#f4f1de'); }
}
function comida2(px, x, y, a, caos) {
  px(x - 10, y - 3, 20, 8, '#a86a32'); px(x - 8, y - 4, 16, 6, '#d98c3f'); px(x - 3, y - 2, 6, 3, '#7a4a21'); px(x - 7, y - 3, 2, 2, '#c1121f'); px(x + 5, y - 3, 2, 2, '#06a77d'); px(x, y - 4, 2, 2, '#c1121f');
  if (caos < 70) { px(x - 18, y - 9, 3, 12, '#c1121f'); const f = a % 3; px(x - 18 + (f === 1 ? 1 : 0), y - 13, 2, 4, '#ffd166'); }
}
