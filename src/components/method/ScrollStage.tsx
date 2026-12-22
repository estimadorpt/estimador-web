'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BRAND } from '@/lib/brand';
import { BESIDE_QUERY, activeBeat, readingLine } from '@/lib/scroll-story';
import { between, clamp01, placeOf, within, type Box } from '@/lib/scroll-scenes';
import { Pen, type Scene } from './scene';
import './scroll-stage.css';

/**
 * A model as one drawing that changes with the scroll. The text is the page's
 * own (`Beat` blocks the server renders); the canvas only repeats it, so it is
 * hidden from screen readers, and the figures are also in tables on the page.
 */
export function ScrollStage({ scenes, children }: { scenes: readonly Scene[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const el = root.current;
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!el || !c || !g) return;
    const beats = Array.from(el.querySelectorAll<HTMLElement>('.sbeat'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const beside = window.matchMedia(BESIDE_QUERY);
    let box: Box = { w: 0, h: 0, phone: true };
    let at: number | null = null;
    let frame = 0;
    let last = 0;

    const target = () => {
      const bottom = view.current && view.current.getClientRects().length > 0 ? view.current.getBoundingClientRect().bottom : null;
      const line = readingLine(window.innerHeight, beside.matches, bottom);
      const { index, progress } = activeBeat(beats.map(b => b.getBoundingClientRect()), line);
      return index + progress;
    };

    const paint = (position: number) => {
      const { index, turn, play } = placeOf(position, scenes.length, !reduced.matches);
      const scene = scenes[index];
      const before = turn < 1 ? scenes[index - 1] : undefined;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = BRAND.paper;
      g.fillRect(0, 0, box.w, box.h);
      const carries = scene.carriesOn && before;
      const out = new Pen(g, 1 - within(turn, 0, 0.4));
      const into = new Pen(g, carries ? 1 : before ? within(turn, 0.6, 1) : 1);
      if (before && !carries) before.under?.(out, box, 1);
      scene.under?.(into, box, play);
      const now = scene.marks(box, play);
      const then = before?.marks(box, 1);
      for (let i = 0, n = Math.max(now.length, then?.length ?? 0); i < n; i++) {
        const m = then ? between(then[i], now[i], i, turn) : now[i];
        if (!m || m.a <= 0.004 || m.w <= 0) continue;
        g.globalAlpha = m.a;
        g.fillStyle = m.c;
        g.fillRect(m.x - m.w / 2, m.y - m.h / 2, m.w, m.h);
      }
      if (before && !carries) before.over?.(out, box, 1);
      scene.over?.(into, box, play);
      g.globalAlpha = 1;
      setShown(turn < 0.5 && index > 0 ? index - 1 : index);
      rail.current?.childNodes.forEach((n, i) => (n as HTMLElement).style.setProperty('--fill', clamp01(position - i).toFixed(3)));
    };

    // The drawing follows the scroll a breath behind, which smooths a mouse wheel's jumps; a leap lands at once.
    const tick = (time: number) => {
      const to = target();
      const passed = Math.min(64, time - last);
      last = time;
      if (at === null || reduced.matches || Math.abs(to - at) > 1.5) at = to;
      else at += (to - at) * (1 - Math.exp(-passed / 90));
      if (Math.abs(to - at) < 0.0005) at = to;
      if (box.w > 0) paint(at);
      frame = at === to ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const measure = () => {
      for (const b of beats) {
        const text = b.querySelector<HTMLElement>('.sbeat-text');
        text?.style.setProperty('--tall', `${text.offsetHeight}px`);
      }
      const r = c.getBoundingClientRect();
      box = { w: r.width, h: r.height, phone: r.width < 560 };
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const [w, h] = [Math.round(r.width * dpr), Math.round(r.height * dpr)];
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
        // A resized canvas is blank until it is painted again.
        if (at !== null && box.w > 0) paint(at);
      }
      wake();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(c);
    observer.observe(el);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    void document.fonts?.ready.then(wake);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      cancelAnimationFrame(frame);
    };
  }, [scenes]);

  return (
    <div ref={root} className="sstage">
      <noscript><style>{'.sstage{display:block}.sstage-view{display:none}.sstage .sbeat::after{height:1.5rem!important}.sstage .sbeat-text{position:static}.sstage .sbeat-place{top:0}.sstage-text{padding-top:1.5rem}'}</style></noscript>
      <div ref={view} className="sstage-view" aria-hidden="true">
        <div ref={rail} className="sstage-rail">{scenes.map((_, i) => <i key={i} />)}</div>
        <canvas ref={canvas} className="sstage-canvas" />
        <p className="sstage-note">{scenes[shown]?.note}</p>
      </div>
      <div className="sstage-text">{children}</div>
    </div>
  );
}
