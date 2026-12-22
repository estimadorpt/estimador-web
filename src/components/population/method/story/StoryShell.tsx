'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Action } from '@/components/brand/Action';
import { hashId } from '@/lib/hash-id';
import { BEATS, BEAT_STEP, PLAYED, READOUT, STEP_NAMES, type BeatId } from './data';
import { Stage, type StoryData } from './Stage';
import { STEP_IDS, WHY_IDS } from '../rules';
import './story.css';

type Locale = 'pt' | 'en';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
/** How long a change of scene takes to land (story.css's longest move plus its delays); a scene that plays starts after it. */
const SETTLE_MS = 1100;

/**
 * The story's frame: the ruler of why and the five steps, the drawing with its
 * caption, the buttons that turn the scenes, and the page's own text, split
 * into beats of which one shows at a time. The reader sets the pace; a few
 * scenes play once on arrival (PLAYED) and can be paused or played again. A
 * link to a step's heading opens its scene. The server renders every beat, so
 * without scripts the text reads as a page.
 */
export function StoryShell({ locale, data, children }: { locale: Locale; data: StoryData; children: ReactNode }) {
  const pt = locale === 'pt';
  const root = useRef<HTMLDivElement>(null);
  const turn = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  // Read out only what the reader asked for, not the first scene on load.
  const [turned, setTurned] = useState(false);
  const beat = BEATS[index];
  const length = PLAYED[beat] ?? 0;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      const next = { width: Math.round(r.width), height: Math.round(r.height) };
      setSize(prev => (prev && prev.width === next.width && prev.height === next.height ? prev : next));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const goTo = useCallback((next: number) => {
    const target = Math.max(0, Math.min(BEATS.length - 1, next));
    const plays = PLAYED[BEATS[target]] != null;
    const still = window.matchMedia(REDUCED_QUERY).matches;
    setIndex(target);
    // Under reduced motion a scene that plays shows its end.
    setProgress(plays && still ? 1 : 0);
    setPlaying(plays && !still);
    setTurned(true);
  }, []);

  // An address or a link that names a heading of the story opens its scene.
  useEffect(() => {
    const follow = () => {
      const id = hashId(window.location.hash);
      const target = id ? document.getElementById(id) : null;
      const scene = target?.closest<HTMLElement>('.mstory-beat[data-beat]');
      if (!scene || !root.current?.contains(scene)) return;
      goTo(BEATS.indexOf(scene.dataset.beat as BeatId));
      root.current.scrollIntoView({ block: 'start' });
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [goTo]);

  // The beats are server-rendered children React never re-renders, so their data-active is set here, not through props.
  useEffect(() => {
    root.current?.querySelectorAll<HTMLElement>('.mstory-beat[data-beat]').forEach(b => b.toggleAttribute('data-active', b.dataset.beat === beat));
  }, [beat]);

  useEffect(() => {
    if (!playing || !length) return;
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const passed = last == null ? 0 : now - last;
      last = now;
      setProgress(p => Math.min(1, p + passed / length));
      frame = requestAnimationFrame(tick);
    };
    const timer = window.setTimeout(() => { frame = requestAnimationFrame(tick); }, SETTLE_MS);
    return () => { window.clearTimeout(timer); cancelAnimationFrame(frame); };
  }, [playing, length, beat]);

  useEffect(() => { if (progress >= 1) setPlaying(false); }, [progress]);

  const step = BEAT_STEP[beat];
  const readout = READOUT[locale][beat];
  const place = pt ? `${index + 1} de ${BEATS.length}` : `${index + 1} of ${BEATS.length}`;
  const pick = (part: number) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    goTo(BEATS.findIndex(b => BEAT_STEP[b] === part));
  };
  const back = () => {
    goTo(index - 1);
    // On the first scene this button is switched off: the keyboard's place moves to the next one.
    if (index === 1) turn.current?.querySelectorAll('button')[1]?.focus({ preventScroll: true });
  };

  return (
    <div ref={root} className="mstory">
      {/* Without a script nothing turns the scenes: the text reads as a page, and the fixed drawings follow it. */}
      <noscript><style>{'.mstory-stage,.mstory-steps{display:none}.mstory-frame,.mstory-beats{display:block}.mstory-beats>.mstory-beat:not([data-active]){display:block;visibility:visible}.mstory-beat{max-width:48rem;padding-bottom:1.5rem}'}</style></noscript>
      <nav className="mstory-steps" aria-label={pt ? 'Porquê e os cinco passos' : 'Why, and the five steps'}>
        <ol>
          {STEP_NAMES[locale].map((name, i) => (
            <li key={name}>
              <a href={`#${i === 0 ? WHY_IDS[locale] : STEP_IDS[i - 1]}`} onClick={pick(i)} aria-current={step === i ? 'step' : undefined} data-why={i === 0 ? '' : undefined}>
                {i > 0 && <span className="tnum">{i}</span>}
                <span className="mstory-step-name">{name}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="mstory-frame">
        <div className="mstory-stage">
          <div ref={box} className="mstory-box">
            {size && size.width > 0 && size.height > 0 && (
              <Stage locale={locale} beat={beat} progress={progress} width={size.width} height={size.height} data={data} scrub={playing && progress > 0} />
            )}
          </div>
          <p className="mstory-readout" aria-hidden="true">{readout}</p>
          <div ref={turn} className="mstory-turn">
            <Action variant="secondary" onClick={back} disabled={index === 0}>{pt ? 'Anterior' : 'Back'}</Action>
            {index < BEATS.length - 1
              ? <Action onClick={() => goTo(index + 1)}>{pt ? 'Seguinte' : 'Next'}</Action>
              : <Action variant="secondary" onClick={() => goTo(0)}>{pt ? 'Do início' : 'From the start'}</Action>}
            {length > 0 && (
              <Action variant="text" onClick={() => { if (progress >= 1) setProgress(0); setPlaying(v => !v); }}>
                {playing ? (pt ? 'Pausa' : 'Pause') : progress >= 1 ? (pt ? 'Repetir' : 'Replay') : (pt ? 'Continuar' : 'Resume')}
              </Action>
            )}
            <span className="ml-auto whitespace-nowrap text-[13px] text-graphite tnum" aria-hidden="true">{place}</span>
          </div>
          <p className="sr-only" aria-live="polite">{turned ? `${place}. ${readout}` : ''}</p>
        </div>
        <div className="mstory-beats">{children}</div>
      </div>
    </div>
  );
}
