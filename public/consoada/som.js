// Square-wave sounds made in the browser: a blip per letter in each person's
// pitch, knocks, splats, and "Noite Feliz" (Gruber, 1818) at the end.
let ac = null, mudo = false;
function nota(f, t = 0, d = .06, v = .04, tipo = 'square', para) {
  if (!ac || mudo) return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
  o.type = tipo; o.frequency.setValueAtTime(f, s); if (para) o.frequency.exponentialRampToValueAtTime(para, s + d);
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d);
}
const FELIZ = [[392, 3], [440, 1], [392, 2], [330, 6], [392, 3], [440, 1], [392, 2], [330, 6], [587, 4], [587, 2], [494, 6], [523, 4], [523, 2], [392, 6]];
export const som = {
  ligar() { try { ac ||= new AudioContext(); ac.resume(); } catch { /* no audio here */ } },
  calar() { mudo = !mudo; return mudo; },
  voz(p, cara) { const base = p.age < 6 ? 700 : p.age < 13 ? 560 : p.sex === 'M' ? 330 : 170; const f = base * (p.age > 65 ? .85 : 1) * (cara === 'zanga' ? 1.25 : 1); nota(f * (.92 + Math.random() * .2), 0, .05, cara === 'zanga' ? .05 : .03); },
  bater() { for (const t of [0, .18, .36]) nota(110, t, .09, .2, 'triangle', 50); },
  porta() { nota(90, 0, .25, .15, 'sawtooth', 45); },
  pum() { nota(80, 0, .2, .25, 'triangle', 30); },
  splat() { nota(500, 0, .35, .06, 'triangle', 900); nota(200, .7, .12, .15, 'sawtooth', 40); },
  tchim() { nota(1568, 0, .3, .04, 'triangle'); nota(2093, .05, .4, .04, 'triangle'); },
  garfo() { nota(2600, 0, .02, .008, 'triangle'); },
  pop(k) { nota(300 + k * 60, 0, .08, .05, 'square', 500 + k * 60); },
  clique() { nota(660, 0, .05, .04); },
  musica() { let t = .2; for (const [f, n] of FELIZ) { nota(f, t, n * .16, .035); nota(f / 2, t, n * .16, .03, 'triangle'); t += n * .17; } }
};
