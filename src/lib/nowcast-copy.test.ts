import { describe, expect, it } from 'vitest';
import { aboutPoints, chance, emigrationTitle, firstTitle, gapTitle, governTitle, leadTitle, majoritiesTitle, overviewLede, overviewTitle, pollsTitle, trendTitle } from './nowcast-copy';
import { anyTwoReach, leadHistogram, leaderChangeShare, pollsterGaps, roundToTotal, voteShares } from './nowcast-summary';
import { pollOutlet } from './nowcast-polls';
import type { SeatDraw } from './election-aggregates';

const rows = [
  { party: 'PS', seats: 75, before: 58, lo: 59, hi: 92 },
  { party: 'CH', seats: 71, before: 60, lo: 56, hi: 88 },
  { party: 'AD', seats: 63, before: 91, lo: 49, hi: 78 },
];

describe('nowcast headings', () => {
  it('says who leads on seats and the largest change the margin does not cover', () => {
    expect(overviewTitle(rows, { PS: 0.53, CH: 0.35, AD: 0.1 }, 'pt')).toBe('PS e Chega disputam o primeiro lugar e a AD perderia 28 deputados');
    expect(overviewTitle(rows, { PS: 0.53, CH: 0.35, AD: 0.1 }, 'en')).toBe('PS and Chega vie for first place, while AD would lose 28 seats');
    expect(overviewTitle(rows, { PS: 0.8, CH: 0.15, AD: 0.05 }, 'pt')).toBe('O PS ficaria à frente do Chega e a AD perderia 28 deputados');
    expect(overviewTitle(rows, { PS: 0.95, CH: 0.05 }, 'pt')).toBe('O PS ficaria em primeiro e a AD perderia 28 deputados');
    // No change outside the margin: the lead alone.
    expect(overviewTitle(rows.map(r => ({ ...r, before: r.seats })), { PS: 0.53, CH: 0.35 }, 'pt')).toBe('PS e Chega disputam o primeiro lugar');
  });

  it('writes the standfirst with chances people say', () => {
    expect(overviewLede(rows, { PS: 0.526, CH: 0.347, AD: 0.104 }, { party: 'PS', reach: 0 }, 'maio de 2025', 'pt')).toBe(
      'O modelo dá cerca de 75 deputados ao PS, 71 ao Chega e 63 à AD, com base nas sondagens feitas desde as legislativas de maio de 2025. Nenhum partido chega aos 116 da maioria absoluta. O PS fica em primeiro em 53% dos casos e o Chega em 35%.',
    );
    expect(chance(0.61, 'pt')).toBe('em 61% dos casos');
    expect(chance(0.0545, 'pt')).toBe('uma vez em vinte');
    expect(chance(0.12, 'pt')).toBe('uma vez em oito');
    expect(chance(0.95, 'pt')).toBe('quase sempre');
    expect(chance(0.526, 'en')).toBe('half the time');
    expect(aboutPoints(9.5, 'pt')).toBe('quase 10 pontos');
    expect(aboutPoints(9.2, 'pt')).toBe('mais de 9 pontos');
  });

  it('names who can govern without Chega, with fallbacks', () => {
    const m = (reach: number[]) => [['AD', 'IL'], ['PS', 'L', 'CDU', 'BE', 'PAN'], ['PS', 'AD']].map((parties, i) => ({ parties, reach: reach[i] }));
    expect(governTitle(m([0, 0, 0.99]), 'pt')).toBe('Sem o Chega, só PS e AD juntos teriam maioria');
    expect(governTitle(m([0, 0, 0.3]), 'pt')).toBe('Sem o Chega, nenhuma soma chega aos 116 deputados');
    expect(governTitle(m([0.6, 0, 0.99]), 'pt')).toBe('Sem o Chega, haveria maioria com AD e IL ou com PS e AD');
    expect(majoritiesTitle(m([0, 0, 0.99]), 'pt')).toBe('PS e AD juntos chegam quase sempre aos 116 deputados; AD e IL quase nunca lá chegam, e a esquerda também não');
    expect(majoritiesTitle(m([0, 0, 0.99]), 'en')).toBe('PS and AD together almost always reach 116 seats; AD and IL almost never do, and neither does the left');
    expect(majoritiesTitle(m([0, 0.99, 0]), 'pt')).toBe('A esquerda chega quase sempre aos 116 deputados; AD e IL quase nunca lá chegam, e PS e AD também não');
    expect(majoritiesTitle(m([0, 0, 0.99]).slice(1), 'pt')).toBe('PS e AD juntos chegam quase sempre aos 116 deputados, mas a esquerda quase nunca lá chega');
    expect(majoritiesTitle(m([0.4, 0, 0.99]), 'pt')).toBe('Quem chega aos 116 deputados');
  });

  it('reads the latest polls as published', () => {
    const polls = [
      { name: 'Pitagórica', shares: { PS: 0.303, CH: 0.275, AD: 0.235 } },
      { name: 'CESOP–Católica', shares: { AD: 0.26, PS: 0.25, CH: 0.23 } },
      { name: 'Intercampus', shares: { PS: 0.282, CH: 0.238, AD: 0.229 } },
    ];
    expect(pollsTitle(polls, ['PS', 'CH', 'AD'], 'pt')).toBe('O CESOP–Católica põe a AD à frente por um ponto, enquanto a Pitagórica e a Intercampus dão a liderança ao PS');
    expect(pollsTitle(polls.map(p => ({ ...p, shares: { PS: 0.3, CH: 0.2 } })), ['PS', 'CH'], 'pt')).toBe('As três últimas sondagens põem o PS à frente');
    expect(pollsTitle([polls[0], polls[1], { name: 'ICS/ISCTE', shares: { CH: 0.3, PS: 0.2 } }], ['PS', 'CH', 'AD'], 'pt')).toBe('As três últimas sondagens divergem sobre quem lidera');
  });

  it('writes the trend, pollster, seats and emigration headings', () => {
    expect(trendTitle([{ party: 'AD', change: -9.5 }, { party: 'PS', change: 5.2 }, { party: 'CH', change: 3.8 }], '2025', 'pt')).toBe('A AD caiu quase 10 pontos desde 2025, enquanto PS e Chega subiram');
    expect(trendTitle([{ party: 'AD', change: -0.5 }], '2025', 'pt')).toBe('Sondagens desde 2025');
    expect(gapTitle([{ name: 'Intercampus', polls: 15, gap: { AD: -3.4, PS: -1.8 }, above: { AD: 0, PS: 2 } }], 'pt')).toBe('A Intercampus ficou abaixo da estimativa para a AD em todas as 15 sondagens, por 3,4 pontos em média');
    expect(gapTitle([{ name: 'Intercampus', polls: 3, gap: { AD: -3.4 }, above: { AD: 0 } }], 'pt')).toBe('Nenhuma empresa se afasta muito da estimativa');
    expect(firstTitle({ PS: 0.526, CH: 0.347, AD: 0.104 }, 'pt')).toBe('O PS tem 53% de hipóteses de eleger mais deputados e o Chega tem 35%');
    expect(emigrationTitle(0.0545, ['2024', '2025'], 'pt')).toBe('Repartir os deputados da emigração como em 2024 ou como em 2025 muda quem fica em primeiro uma vez em vinte');
    expect(emigrationTitle(0.0545, ['2024', '2025'], 'en')).toBe('Splitting the emigration seats as in 2024 or as in 2025 changes who comes first once in twenty');
    expect(emigrationTitle(0.004, ['2024', '2025'], 'pt')).toBe('Repartir os deputados da emigração como em 2024 ou como em 2025 quase nunca muda quem fica em primeiro');
  });
});

describe('nowcast figures', () => {
  it('rounds shares to a total', () => {
    expect(roundToTotal([29.88, 27.6, 24.99, 6.59, 3.81, 3.04, 2.44, 1.65], 100, 0.1).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6);
    const v = voteShares([0.5, 0.3, 0.2].map((mean, i) => ({ party: `P${i}`, mean, median: mean, lo90: mean, hi90: mean, lo50: mean, hi50: mean })));
    expect(v).toEqual({ P0: 50, P1: 30, P2: 20 });
  });

  it('counts how often the leader changes between two emigration patterns', () => {
    const draws = [
      { PS: 80, CH: 70, diaspora_scenario_applied: 'S_2024', original_sample_id: 0 },
      { PS: 79, CH: 72, diaspora_scenario_applied: 'S_2025', original_sample_id: 0 },
      { PS: 80, CH: 60, diaspora_scenario_applied: 'S_2024', original_sample_id: 1 },
      { PS: 79, CH: 62, diaspora_scenario_applied: 'S_2025', original_sample_id: 1 },
    ];
    expect(leaderChangeShare(draws, 'S_2024', 'S_2025', ['PS', 'CH'])).toBe(0);
    draws[1].CH = 81;
    expect(leaderChangeShare(draws, 'S_2024', 'S_2025', ['PS', 'CH'])).toBe(0.5);
  });

  it('counts the draws in which any two of the largest reach a majority', () => {
    const draws = [{ PS: 80, CH: 70, AD: 60 }, { PS: 80, CH: 75, AD: 40 }, { PS: 60, CH: 58, AD: 58 }, { PS: 100, CH: 100, AD: 15 }];
    expect(anyTwoReach(draws, ['PS', 'CH', 'AD'], 116)).toBe(0.5);
    expect(anyTwoReach([], ['PS', 'CH', 'AD'], 116)).toBeNaN();
  });

  it('compares each poll with the estimate of its week and counts a firm’s long polls as a tracker', () => {
    const trend = { dates: ['2026-01-05', '2026-01-12'], parties: { PS: { mean: [0.5, 0.5], low: [0, 0], high: [1, 1] }, CH: { mean: [0.5, 0.5], low: [0, 0], high: [1, 1] } } };
    const poll = (pollster: string, start: string, end: string, ps: number) => ({ pollster, fieldwork_start: start, fieldwork_end: end, sample_size: 800, shares: { PS: ps, CH: 1 - ps }, source_url: null });
    const gaps = pollsterGaps([poll('A', '2026-01-01', '2026-01-05', 0.55), poll('A', '2026-01-08', '2026-01-12', 0.53), poll('B', '2025-12-10', '2026-01-12', 0.5)], trend, ['PS', 'CH'], ['PS']);
    const a = gaps.find(g => g.pollster === 'A')!;
    expect(a.polls).toBe(2);
    expect(a.gap.PS).toBeCloseTo(4, 6);
    expect(a.above.PS).toBe(2);
    // One long poll is not a tracker.
    expect(gaps.find(g => g.pollster === 'B')!.tracking).toBe(false);
  });

  it('names an outlet only from its own site', () => {
    expect(pollOutlet('https://cnnportugal.iol.pt/politica/tracking-poll')).toEqual({ pt: 'a CNN Portugal', en: 'CNN Portugal' });
    expect(pollOutlet('https://www.rtp.pt/noticias/x')).toEqual({ pt: 'a RTP', en: 'RTP' });
    expect(pollOutlet('https://executivedigest.sapo.pt/x')).toBeNull();
    expect(pollOutlet(null)).toBeNull();
  });
});

describe('the lead histogram', () => {
  // PS wins more seats than Chega once it leads by half a point or more.
  const drawn = (wins: (lead: number) => boolean) => Array.from({ length: 400 }, (_, i) => {
    const lead = (i % 80) / 4 - 10; // -10 to +9.75 points
    const [PS, CH] = wins(lead) ? [80, 70] : [70, 80];
    return { PS, CH, AD: 70, vote: { PS: 0.3 + lead / 200, CH: 0.3 - lead / 200, AD: 0.2 } };
  }) as unknown as SeatDraw[];
  const draws = drawn(lead => lead >= 0.5);

  it('bins the simulations by lead and finds the lead that is needed, to the half point', () => {
    const h = leadHistogram(draws, 'PS', 'CH', ['PS', 'CH', 'AD'])!;
    expect(h.draws).toBe(400);
    expect(h.bins.reduce((n, b) => n + Object.values(b.counts).reduce((x, y) => x + y, 0), 0)).toBe(400);
    expect(h.crossover).toBe(0.5);
    expect(leadTitle(h, 'pt')).toBe('O PS precisa de cerca de meio ponto de vantagem nos votos para eleger mais deputados do que o Chega');
    expect(leadTitle(h, 'en')).toBe('PS needs a lead of about half a point in votes to win more seats than Chega');
    expect(leadTitle({ ...h, crossover: 0 }, 'pt')).toBe('Com mais votos do que o Chega, o PS tende a eleger mais deputados');
    expect(leadTitle({ ...h, crossover: 1 }, 'pt')).toBe('O PS precisa de cerca de um ponto de vantagem nos votos para eleger mais deputados do que o Chega');
    expect(leadTitle({ ...h, crossover: 1.5 }, 'pt')).toContain('cerca de 1,5 pontos de vantagem');
    expect(leadTitle({ ...h, crossover: -2 }, 'pt')).toBe('O PS pode ficar até 2 pontos atrás nos votos e ainda eleger mais deputados do que o Chega');
  });

  it('is not moved by a stray result far from the edge', () => {
    expect(leadHistogram(drawn(lead => lead >= -1.5 || lead === -8), 'PS', 'CH', ['PS', 'CH', 'AD'])!.crossover).toBe(-1.5);
  });

  it('names no lead when one party always has more seats', () => {
    expect(leadHistogram(drawn(() => true), 'PS', 'CH', ['PS', 'CH', 'AD'])!.crossover).toBeNull();
    expect(leadHistogram(drawn(() => false), 'PS', 'CH', ['PS', 'CH', 'AD'])!.crossover).toBeNull();
  });

  it('falls back when the seats do not follow the votes, and needs the votes', () => {
    expect(leadTitle({ a: 'PS', b: 'CH', crossover: null }, 'pt')).toBe('Quem elege mais deputados conforme a vantagem do PS sobre o Chega');
    expect(leadHistogram(draws.map(d => ({ ...d, vote: undefined })), 'PS', 'CH', ['PS', 'CH', 'AD'])).toBeNull();
  });
});
