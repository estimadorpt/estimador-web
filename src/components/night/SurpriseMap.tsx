'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChoiceGroup } from '@/components/brand/Choice';
import { useNear } from '@/components/home/useNear';
import { ChartTable } from '@/components/viz/ChartTable';
import { BRAND } from '@/lib/brand';
import { partyColors } from '@/lib/config/colors';
import { formatElectionNumber, formatElectionSigned } from '@/lib/election-display';
import { mapParty, nightName, parishAt, parishReadout, surpriseSentence, surpriseTally, type NightParishes, type NightReplay } from '@/lib/election-night';
import type { NowcastLocale } from '@/lib/nowcast-copy';

/** A surprise of this many tenths of a point, or more, takes the full colour. */
const FULL = 80;
/** How far from a square a tap still finds it, in pixels. */
const REACH = 14;
/** A cache on the way may still hold the figures of the update before: how long to wait for the right ones, and how often. */
const BEHIND_MS = 8_000;
const BEHIND_TIMES = 3;
const colour = (party: string) => partyColors[party as keyof typeof partyColors];
const load = (url: string) => fetch(url, { cache: 'no-cache' })
  .then(response => (response.ok ? (response.json() as Promise<Partial<NightParishes>>) : Promise.reject(new Error(String(response.status)))));

/**
 * Every parish as a square the size of its votes, where a party did better than expected in its colour,
 * where it did worse in grey, and pale while it is still to be counted. The country is drawn by votes, so
 * the night can be seen filling in: the small places of the interior first, Lisbon and Porto last.
 */
export function SurpriseMap({ files, version, names, counted, locale }: {
  /** Where each parish is drawn, and what it gave: one file for a past night, two for a live one, whose places do not change. */
  files: { places?: string; figures: string };
  /** Changes when the figures do: a live night's are fetched again. */
  version: string;
  names?: NightReplay['names'];
  /** How many of the squares have been taken in, in the order they came. */
  counted: number;
  locale: NowcastLocale;
}) {
  const pt = locale === 'pt';
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const near = useNear(section, '600px');
  const [data, setData] = useState<NightParishes | null>(null);
  const [failed, setFailed] = useState(false);
  const held = useRef<Partial<NightParishes> | null>(null);
  const { places, figures } = files;
  const [picked, setPicked] = useState<string | null>(null);
  const [chosen, setChosen] = useState(-1);

  const party = useMemo(() => mapParty(data, picked), [picked, data]);
  const name = (p: string) => nightName({ names }, p);

  useEffect(() => {
    if (!near) return;
    let gone = false;
    let later: ReturnType<typeof setTimeout> | undefined;
    const ask = (again: number): Promise<void> => Promise.all([places && !held.current ? load(places) : held.current, load(figures)])
      .then(([where, now]) => {
        if (gone) return;
        held.current = where;
        setFailed(false);
        setData({ ...where, ...now } as NightParishes);
        if (again > 0 && now.updated && Date.parse(now.updated) < Date.parse(version)) later = setTimeout(() => void ask(again - 1), BEHIND_MS);
      })
      .catch(() => { if (!gone) setFailed(true); });
    void ask(BEHIND_TIMES);
    return () => { gone = true; clearTimeout(later); };
  }, [near, places, figures, version]);

  const paint = useCallback(() => {
    const element = canvas.current;
    const g = element?.getContext('2d');
    if (!element || !g || !data) return;
    const { width, height } = element.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    element.width = Math.round(width * ratio);
    element.height = Math.round(height * ratio);
    const scale = (width / data.frame[0]) * ratio;
    const square = (i: number, grow = 0) => {
      const side = Math.max(ratio * 0.9, data.unit * Math.sqrt(data.votes[i]) * scale) + grow * ratio;
      g.fillRect(data.x[i] * scale - side / 2, data.y[i] * scale - side / 2, side, side);
    };
    const surprise = data.surprise[party];
    for (let i = 0; i < data.x.length; i += 1) {
      if (data.order[i] >= counted) { g.globalAlpha = 1; g.fillStyle = BRAND.grid; } else {
        const size = Math.min(1, Math.abs(surprise[i]) / FULL);
        g.fillStyle = surprise[i] >= 0 ? colour(party) : BRAND.muted;
        g.globalAlpha = surprise[i] >= 0 ? 0.35 + 0.65 * size : 0.25 + 0.65 * size;
      }
      square(i);
    }
    g.globalAlpha = 1;
    if (chosen < 0) return;
    g.fillStyle = BRAND.ink; square(chosen, 8);
    g.fillStyle = BRAND.paper; square(chosen, 5);
    const later = data.order[chosen] >= counted;
    g.fillStyle = later ? BRAND.grid : surprise[chosen] >= 0 ? colour(party) : BRAND.muted; square(chosen, 1);
  }, [data, party, counted, chosen]);

  useEffect(() => {
    paint();
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(paint);
    observer.observe(element);
    return () => observer.disconnect();
  }, [paint]);

  const districts = useMemo(() => {
    if (!data) return [];
    return data.district.map((name, d) => {
      const here = data.in.flatMap((k, i) => (k === d ? [i] : []));
      const only: NightParishes = { ...data, order: here.map(i => data.order[i]), votes: here.map(i => data.votes[i]), surprise: Object.fromEntries(data.parties.map(p => [p, here.map(i => data.surprise[p][i])])) };
      return { name, tallies: data.parties.map(p => surpriseTally(only, p, counted)) };
    });
  }, [data, counted]);

  const n = (v: number) => formatElectionNumber(v, locale);
  const total = data?.x.length ?? 0;
  const place = data && chosen >= 0 ? `${data.name[chosen]}, ${data.district[data.in[chosen]]}` : null;
  const reading = data && chosen >= 0
    ? data.order[chosen] >= counted ? (pt ? 'Ainda por contar.' : 'Not counted yet.') : `${parishReadout(data, chosen, party, locale, names)}.`
    : null;

  return (
    <section ref={section} aria-labelledby="noite-mapa" className="min-w-0 border-t border-ink pt-3">
      <h2 id="noite-mapa" className="text-xl text-ink">{pt ? 'Onde o resultado surpreendeu' : 'Where the surprises were'}</h2>
      <p className="mt-1 text-sm text-graphite">{pt ? 'Cada quadrado é uma freguesia, com tamanho proporcional ao número de votos.' : 'Each square is a parish, sized by its number of votes.'}</p>
      <ChoiceGroup
        className="mt-3"
        label={pt ? 'Partido' : 'Party'}
        value={party}
        onChange={setPicked}
        options={(data?.parties ?? ['AD', 'PS', 'CH']).map(p => ({ value: p, label: name(p) }))}
      />
      <p className="mt-3 min-h-[72px] text-base text-ink sm:min-h-12">{data ? surpriseSentence(data, party, counted, locale, names) : failed ? (pt ? 'Não foi possível carregar o mapa. Tenta recarregar a página.' : 'The map did not load. Try reloading the page.') : ' '}</p>
      <div className="grid gap-x-8 gap-y-3 sm:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="relative w-full max-w-[420px]" style={{ aspectRatio: '383.6 / 656.1' }}>
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${pt ? 'Mapa de Portugal dimensionado por votos' : 'Map of Portugal sized by votes'}${data ? (pt ? `, com ${n(counted)} de ${n(total)} freguesias apuradas. A tabela por distrito mostra as mesmas diferenças` : `, with ${n(counted)} of ${n(total)} parishes counted. The table by district shows the same differences`) : ''}.`}
            onClick={event => {
              if (!data) return;
              const box = event.currentTarget.getBoundingClientRect();
              const k = data.frame[0] / box.width;
              const i = parishAt(data, (event.clientX - box.left) * k, (event.clientY - box.top) * k, REACH * k);
              setChosen(now => (i === now ? -1 : i));
            }}
            className="absolute inset-0 h-full w-full cursor-crosshair touch-pan-y [-webkit-tap-highlight-color:transparent]"
          />
        </div>
        <div className="min-w-0 text-sm text-ink">
          <ul className="space-y-1.5 text-xs text-graphite">
            <li className="flex items-center gap-1.5"><i aria-hidden="true" className="h-2.5 w-2.5 shrink-0" style={{ background: party ? colour(party) : undefined }} />{pt ? 'acima do esperado' : 'above expected'}</li>
            <li className="flex items-center gap-1.5"><i aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-graphite" />{pt ? 'abaixo do esperado' : 'below expected'}</li>
            <li className="flex items-center gap-1.5"><i aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-grid" />{pt ? 'por contar' : 'still to count'}</li>
            <li>{pt ? 'Quanto mais forte a cor, maior a surpresa.' : 'The stronger the colour, the larger the surprise.'}</li>
          </ul>
          <div role="status" className="mt-4 min-h-20">
            {place ? <><p className="text-base font-semibold">{place}</p><p className="mt-0.5">{reading}</p></> : <p className="text-graphite">{pt ? 'Toca numa freguesia para veres o resultado e o previsto.' : 'Tap a parish to see the result and what was expected.'}</p>}
          </div>
        </div>
      </div>
      {data && (
        <ChartTable
          caption={pt ? 'Diferença entre o resultado e o previsto nas freguesias apuradas, em pontos, por distrito' : 'Difference between the actual and expected vote in counted parishes, in points, by district'}
          columns={[pt ? 'Distrito' : 'District', ...data.parties.map(name)]}
          rows={districts.map(d => [d.name, ...d.tallies.map(t => (t.of ? formatElectionSigned(t.points, locale, 1) : '—'))])}
        />
      )}
    </section>
  );
}
