'use client';

import { useEffect, useRef, useState } from 'react';

const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Numbers that glide to their next values instead of jumping, for a drawing that follows the night. A
 * change of `scene` (another night, another pair of parties, votes or seats) lands at once, since the
 * scale itself is another; so does every change when the reader asks for less motion.
 */
export function useGlide(target: readonly number[], scene: string, ms = 600): readonly number[] {
  const [shown, setShown] = useState<readonly number[]>(target);
  const at = useRef<readonly number[]>(target);
  const last = useRef(scene);
  const key = target.join();
  useEffect(() => {
    const from = at.current;
    const jump = last.current !== scene || from.length !== target.length || still();
    last.current = scene;
    const land = (values: readonly number[]) => { at.current = values; setShown(values); };
    if (jump) { land(target); return; }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - (1 - t) ** 3;
      land(target.map((v, k) => from[k] + (v - from[k]) * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
    // `key` stands for `target`, whose identity changes on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, scene, ms]);
  return last.current === scene && shown.length === target.length ? shown : target;
}
