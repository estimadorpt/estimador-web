import { BRAND } from '@/lib/brand';
import { unpackSeason } from '@/lib/method-liga';
import { clamp01, ease, lerp, shuffled, within, type Box, type Mark } from '@/lib/scroll-scenes';
import { formatInteger } from '@/lib/football-format';
import { countScene } from './count-scene';
import type { Pen, Scene } from './scene';

export interface LigaStoryData {
  /** Four seasons of games, oldest first, each game's weight today. */
  games: Array<{ season: string; weights: number[] }>;
  /** Every club, in the seasons' index order. */
  clubs: Array<{ name: string; color: string; scored: number; conceded: number }>;
  game: { matchday: number; home: string; away: string; shares: number[]; texts: string[]; colors: string[] };
  /** Simulated seasons, packed by `packSeason`. */
  seasons: string[];
  /** The champions among them, likeliest first. */
  champions: Array<{ club: number; color: string; published: string }>;
  followed: { club: number; band: [number, number, number] };
  sims: number;
}

/** Whole seasons shown one after the other before the count. */
const SHOWN_SEASONS = 6;
const SQUARE = 0.86;

/** The scenes, in the order of the page's beats. */
export function ligaScenes(d: LigaStoryData, locale: string): Scene[] {
  const pt = locale !== 'en';
  const int = (n: number) => formatInteger(n, locale);
  const weights = d.games.flatMap(s => s.weights);
  const clubs = d.clubs.length;
  const tables = d.seasons.map(unpackSeason);
  const winners = tables.map(t => d.champions.findIndex(c => c.club === t[0].team));
  const name = (club: number) => d.clubs[club].name;

  // 1 and 2: every game, a column of them for each stretch of time.
  const field = (b: Box) => {
    const top = b.phone ? 46 : 70;
    const height = b.h - top - 48;
    const gaps = 3 * (b.phone ? 6 : 14);
    const columns = (rows: number) => d.games.reduce((sum, s) => sum + Math.ceil(s.weights.length / rows), 0);
    // The fewest rows that still fit the height at the width's own cell.
    let rows = 4;
    while (rows < 200 && ((b.w - gaps) / columns(rows)) * rows < height) rows++;
    const cell = Math.min(height / rows, (b.w - gaps) / columns(rows));
    const starts: number[] = [];
    let x = 0;
    for (const s of d.games) { starts.push(x); x += Math.ceil(s.weights.length / rows) * cell + gaps / 3; }
    return { rows, cell, starts, bottom: top + rows * cell, width: x - gaps / 3 };
  };
  const games = (b: Box, squash: number): Mark[] => {
    const f = field(b);
    return d.games.flatMap((s, k) => s.weights.map((weight, i) => {
      const h = f.cell * lerp(1, weight, squash);
      return { x: f.starts[k] + (Math.floor(i / f.rows) + 0.5) * f.cell, y: f.bottom - ((i % f.rows) + 0.5) * h, w: f.cell * SQUARE, h: h * SQUARE, c: BRAND.ink, a: 1 };
    }));
  };
  const seasonNames = (pen: Pen, b: Box) => {
    const f = field(b);
    d.games.forEach((s, k) => {
      const end = k === d.games.length - 1;
      pen.text(s.season, end ? f.width : f.starts[k], f.bottom + 16, { size: b.phone ? 12 : 14, color: BRAND.muted, align: end ? 'right' : 'left' });
    });
  };

  // 3: the clubs, by what they score and what they let in.
  const map = (b: Box) => {
    const m = { l: b.phone ? 10 : 30, r: b.phone ? 46 : 90, t: 40, b: 44 };
    const span = (vs: number[]) => {
      const logs = vs.map(Math.log);
      const [lo, hi] = [Math.min(0, ...logs), Math.max(0, ...logs)];
      return { lo, hi: hi === lo ? lo + 1 : hi };
    };
    const sx = span(d.clubs.map(c => c.scored));
    const sy = span(d.clubs.map(c => c.conceded));
    const size = b.phone ? 17 : 34;
    const X = (v: number) => m.l + size / 2 + ((Math.log(v) - sx.lo) / (sx.hi - sx.lo)) * (b.w - m.l - m.r - size);
    const Y = (v: number) => m.t + size / 2 + ((Math.log(v) - sy.lo) / (sy.hi - sy.lo)) * (b.h - m.t - m.b - size);
    return { X, Y, size };
  };

  // 4: one game, played a hundred times.
  const order = shuffled(100);
  const outcomeOf = d.game.shares.flatMap((n, k) => Array.from({ length: n }, () => k));
  const grid = (b: Box) => {
    const side = b.phone ? Math.min(b.w * 0.56, b.h - 80) : Math.min(b.w * 0.5, b.h - 160, 460);
    return { side, cell: side / 10, left: 0, top: b.phone ? 48 : (b.h - side) / 2 };
  };

  // 5: whole tables, a stroke for each point.
  const rowsOf = (b: Box) => {
    const top = b.phone ? 34 : 60;
    return { top, h: (b.h - top - 8) / clubs, left: b.phone ? 92 : 170, right: b.phone ? 30 : 48 };
  };
  const most = Math.max(...tables.slice(0, SHOWN_SEASONS).flatMap(t => t.map(r => r.points)), 1);
  const placed = tables.slice(0, SHOWN_SEASONS).map(t => {
    const at = Array.from({ length: clubs }, () => ({ place: 0, points: 0 }));
    t.forEach((r, place) => { at[r.team] = { place, points: r.points }; });
    return at;
  });
  const seasonAt = (play: number) => {
    const s = play * (placed.length - 1);
    const from = Math.min(placed.length - 1, Math.floor(s));
    const to = Math.min(placed.length - 1, from + 1);
    // Each table holds for half its stretch, then turns into the next.
    const t = ease(within(s - from, 0.5, 1));
    return { shown: t < 0.5 ? from : to, club: (i: number) => ({ place: lerp(placed[from][i].place, placed[to][i].place, t), points: lerp(placed[from][i].points, placed[to][i].points, t) }) };
  };

  // 7: the same seasons, by the followed club's points.
  const own = tables.map(t => t.find(r => r.team === d.followed.club)?.points ?? 0);
  const [lo, md, hi] = d.followed.band;
  const [from, to] = [Math.min(...own, lo) - 1, Math.max(...own, hi) + 1];
  const height = own.map((p, i) => own.slice(0, i).filter(v => v === p).length);
  // The title seasons at the foot of each column, so their share of it can be read.
  const byWinner = own.map((_, i) => i).sort((a, b) => winners[a] - winners[b] || a - b);
  const level = new Array<number>(own.length);
  const seen = new Map<number, number>();
  for (const i of byWinner) { level[i] = seen.get(own[i]) ?? 0; seen.set(own[i], level[i] + 1); }
  const points = (b: Box) => {
    const step = b.w / (to - from + 1);
    const bottom = b.h - (b.phone ? 84 : 110);
    return { X: (p: number) => (p - from + 0.5) * step, step, bottom, cell: Math.min(step, (bottom - 50) / (Math.max(...height) + 1)) };
  };

  return [
    {
      marks: b => games(b, 0),
      under: (pen, b) => {
        pen.text(pt ? `${int(weights.length)} jogos` : `${int(weights.length)} games`, 0, b.phone ? 22 : 34, { size: b.phone ? 26 : 40, bold: true });
        seasonNames(pen, b);
      },
      note: pt ? 'Cada quadrado é um jogo da Primeira Liga, do mais antigo ao mais recente.' : 'Each square is a Primeira Liga game, from the oldest to the latest.',
    },
    {
      marks: (b, q) => games(b, ease(q)),
      carriesOn: true,
      under: (pen, b, q) => {
        const f = field(b);
        pen.text(pt ? 'Quanto conta cada jogo hoje' : 'What each game counts for today', 0, b.phone ? 22 : 34, { size: b.phone ? 17 : 26, bold: true });
        seasonNames(pen, b);
        const show = within(q, 0.6, 1);
        d.games.forEach((s, k) => {
          const text = `${Math.round(s.weights[0] * 100)}%`;
          // Clear of the taller columns the label reaches over.
          const under = Math.ceil(pen.width(text, b.phone ? 13 : 17, true) / f.cell) * f.rows - 1;
          const w = s.weights[Math.min(under, s.weights.length - 1)];
          pen.text(text, f.starts[k], f.bottom - w * f.rows * f.cell - 11, { size: b.phone ? 13 : 17, bold: true, a: show });
        });
      },
      note: pt ? 'A altura é o peso do jogo no modelo. A percentagem é a do primeiro jogo de cada época.' : 'The height is the game’s weight in the model. The percentage is for each season’s first game.',
    },
    {
      marks: b => {
        const { X, Y, size } = map(b);
        const cell = size / 8;
        return Array.from({ length: Math.floor(weights.length / clubs) * clubs }, (_, i) => {
          const c = d.clubs[i % clubs];
          const k = Math.floor(i / clubs);
          return { x: X(c.scored) - size / 2 + ((k % 8) + 0.5) * cell, y: Y(c.conceded) - size / 2 + (Math.floor(k / 8) + 1) * cell, w: cell * SQUARE, h: cell * SQUARE, c: c.color, a: k < 56 ? 1 : 0 };
        });
      },
      under: (pen, b) => {
        const { X, Y } = map(b);
        pen.line([[X(1), 24], [X(1), b.h - 26]], BRAND.line, 1);
        pen.line([[0, Y(1)], [b.w, Y(1)]], BRAND.line, 1);
        const size = b.phone ? 12 : 14;
        pen.text(pt ? '↑ sofre menos golos' : '↑ concedes fewer', 0, 10, { size, color: BRAND.muted });
        pen.text(pt ? 'marca mais golos →' : 'scores more →', b.w, b.h - 10, { size, color: BRAND.muted, align: 'right' });
        pen.text(pt ? 'clube médio' : 'average club', X(1) + 5, b.h - 34, { size: b.phone ? 11 : 13, color: BRAND.muted });
      },
      over: (pen, b) => {
        const { X, Y, size } = map(b);
        const font = b.phone ? 12 : 15;
        // The names that fit: the followed club first, then the ones farthest from the middle.
        const taken: Array<[number, number, number, number]> = d.clubs.map(c => [X(c.scored) - size / 2, Y(c.conceded) - size / 2, X(c.scored) + size / 2, Y(c.conceded) + size / 2]);
        const far = (i: number) => (i === d.followed.club ? 99 : Math.abs(Math.log(d.clubs[i].scored)) + Math.abs(Math.log(d.clubs[i].conceded)));
        d.clubs.map((_, i) => i).sort((i, j) => far(j) - far(i)).forEach(i => {
          const c = d.clubs[i];
          const bold = i === d.followed.club;
          const w = pen.width(c.name, font, bold);
          const [x, y] = [X(c.scored), Y(c.conceded)];
          const tries: Array<[number, number]> = [[x + size / 2 + 4, y], [x - size / 2 - 4 - w, y], [x - w / 2, y - size / 2 - font * 0.7], [x - w / 2, y + size / 2 + font * 0.7]];
          const spot = tries.find(([l, m]) => l >= 0 && l + w <= b.w && m > 20 && m < b.h - 42 && taken.every(([a, t, r, u]) => l + w < a || l > r || m + font / 2 < t || m - font / 2 > u));
          if (!spot) return;
          taken.push([spot[0], spot[1] - font / 2, spot[0] + w, spot[1] + font / 2]);
          pen.text(c.name, spot[0], spot[1], { size: font, bold });
        });
      },
      note: pt ? 'Cada clube, contra o mesmo adversário e sem o fator casa. Os nomes que faltam estão na tabela do fim.' : 'Each club, against the same opponent and without home advantage. Names left out are in the table at the end.',
    },
    {
      marks: (b, q) => {
        const gr = grid(b);
        const played = Math.round(within(q, 0, 0.62) * 100);
        const sort = ease(within(q, 0.7, 1));
        return outcomeOf.map((k, i) => {
          const at = order[i];
          const on = at < played;
          return {
            x: gr.left + (lerp(at % 10, i % 10, sort) + 0.5) * gr.cell, y: gr.top + (lerp(Math.floor(at / 10), Math.floor(i / 10), sort) + 0.5) * gr.cell,
            w: gr.cell * 0.88, h: gr.cell * 0.88, c: on ? d.game.colors[k] : BRAND.grid, a: 1,
          };
        });
      },
      under: (pen, b, q) => {
        const gr = grid(b);
        const played = Math.round(within(q, 0, 0.62) * 100);
        pen.text(`${d.game.home} – ${d.game.away}`, 0, b.phone ? 18 : gr.top - 34, { size: b.phone ? 18 : 28, bold: true });
        const x = gr.side + (b.phone ? 16 : 48);
        const step = b.phone ? 58 : 96;
        const y0 = gr.top + (b.phone ? 16 : 30);
        d.game.texts.forEach((label, k) => {
          const n = outcomeOf.filter((o, i) => o === k && order[i] < played).length;
          const y = y0 + k * step;
          pen.rect(x, y - 6, 12, 12, d.game.colors[k]);
          pen.text(String(n), x + 20, y, { size: b.phone ? 26 : 44, bold: true });
          pen.text(label, x, y + (b.phone ? 22 : 36), { size: b.phone ? 12 : 16, color: BRAND.muted });
        });
        pen.text(pt ? `${played} vezes jogado` : `played ${played} times`, 0, gr.top + gr.side + 18, { size: b.phone ? 13 : 16, color: BRAND.muted });
      },
      note: pt ? `Jornada ${d.game.matchday}. As probabilidades publicadas, arredondadas a 100 jogos.` : `Matchday ${d.game.matchday}. The published probabilities, rounded to 100 games.`,
    },
    {
      marks: (b, q) => {
        const r = rowsOf(b);
        const s = seasonAt(q);
        const unit = (b.w - r.left - r.right) / most;
        const out: Mark[] = [];
        for (let i = 0; i < clubs; i++) {
          const { place, points: p } = s.club(i);
          for (let j = 0; j < most; j++) {
            out[j * clubs + i] = { x: r.left + (j + 0.5) * unit, y: r.top + (place + 0.5) * r.h, w: Math.max(1.4, unit * 0.72), h: r.h * 0.62, c: d.clubs[i].color, a: clamp01(p - j) };
          }
        }
        return out;
      },
      under: (pen, b, q) => {
        const r = rowsOf(b);
        const s = seasonAt(q);
        const size = b.phone ? 12 : 15;
        pen.text(pt ? `Época simulada ${s.shown + 1}` : `Simulated season ${s.shown + 1}`, 0, b.phone ? 14 : 26, { size: b.phone ? 18 : 28, bold: true });
        pen.text(pt ? 'pontos' : 'points', b.w, b.phone ? 16 : 40, { size: b.phone ? 11 : 13, color: BRAND.muted, align: 'right' });
        for (let i = 0; i < clubs; i++) {
          const { place, points: p } = s.club(i);
          const y = r.top + (place + 0.5) * r.h;
          pen.text(d.clubs[i].name, r.left - 8, y, { size, align: 'right', bold: place < 0.5, color: place > clubs - 2.5 ? BRAND.muted : BRAND.ink });
          pen.text(String(Math.round(p)), b.w, y, { size, align: 'right', bold: place < 0.5 });
        }
      },
      note: pt ? 'Cada traço é um ponto no fim da época. Os dois últimos descem.' : 'Each stroke is a point at the end of the season. The bottom two go down.',
    },
    countScene({
      winners,
      columns: d.champions.map(c => ({ name: name(c.club), color: c.color, published: c.published })),
      title: n => (pt ? `${n} ${n === 1 ? 'época' : 'épocas'}` : `${n} ${n === 1 ? 'season' : 'seasons'}`),
      note: pt ? `${winners.length} das ${int(d.sims)} épocas simuladas, cada uma na cor de quem a ganha. O valor publicado conta-as todas.` : `${winners.length} of the ${int(d.sims)} simulated seasons, each in the colour of whoever wins it. The published figure counts them all.`,
      locale,
    }),
    {
      marks: (b, q) => {
        const p = points(b);
        const fade = within(q, 0.15, 0.5);
        return own.map((v, i) => ({ x: p.X(v), y: p.bottom - (level[i] + 0.5) * p.cell, w: p.cell * SQUARE, h: p.cell * SQUARE, c: d.champions[winners[i]].color, a: v >= lo && v <= hi ? 1 : lerp(1, 0.3, fade) }));
      },
      under: (pen, b, q) => {
        const p = points(b);
        const show = within(q, 0.1, 0.45);
        pen.text(pt ? `Pontos finais: ${name(d.followed.club)}` : `Final points: ${name(d.followed.club)}`, 0, b.phone ? 14 : 26, { size: b.phone ? 18 : 28, bold: true });
        pen.line([[0, p.bottom + 1], [b.w, p.bottom + 1]], BRAND.ink, 1);
        const y = p.bottom + (b.phone ? 22 : 30);
        const grow = ease(show);
        if (show > 0) pen.band(lerp(p.X(md), p.X(lo), grow), p.X(md), lerp(p.X(md), p.X(hi), grow), y, b.phone ? 20 : 28, Math.min(1, show * 4));
        for (const v of [lo, md, hi]) pen.text(String(v), p.X(v), y + (b.phone ? 22 : 30), { size: b.phone ? 14 : 19, bold: true, align: 'center', a: show });
        pen.text(pt ? '90% das simulações' : '90% of simulations', p.X(md), y + (b.phone ? 40 : 54), { size: b.phone ? 12 : 15, align: 'center', color: BRAND.muted, a: show });
      },
      note: pt ? `As mesmas ${own.length} épocas, na cor do campeão. A faixa é calculada com todas as ${int(d.sims)}.` : `The same ${own.length} seasons, in the champion’s colour. The band is worked out from all ${int(d.sims)}.`,
    },
  ];
}
