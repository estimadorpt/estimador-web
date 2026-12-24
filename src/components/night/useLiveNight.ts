'use client';

import { useSyncExternalStore } from 'react';
import { LIVE_NIGHT_URL } from '@/lib/config/live-night';
import { liveProblems, type LiveNight } from '@/lib/election-night';

/** How often the page asks for news while someone is looking at it. */
const EVERY_MS = 30_000;

export interface LiveState {
  /** The last good file. */
  night: LiveNight | null;
  /** The last request brought nothing the page can show. */
  lost: boolean;
}

const NOTHING: LiveState = { night: null, lost: false };
let state = NOTHING;
let text = '';
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

const tell = (next: LiveState) => { state = next; listeners.forEach(listener => listener()); };

async function ask() {
  if (document.hidden) return;
  try {
    // `no-cache` asks the server whether the file moved: an unchanged one costs a header.
    const response = await fetch(`${LIVE_NIGHT_URL}/live.json`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(String(response.status));
    const now = await response.text();
    if (now !== text) {
      const night = JSON.parse(now) as LiveNight;
      const problems = liveProblems(night);
      if (problems.length > 0) throw new Error(problems.join('; '));
      text = now;
      tell({ night, lost: false });
    } else if (state.lost) tell({ ...state, lost: false });
  } catch {
    if (!state.lost) tell({ ...state, lost: true });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1 && LIVE_NIGHT_URL) {
    void ask();
    timer = setInterval(ask, EVERY_MS);
    document.addEventListener('visibilitychange', ask);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', ask);
  };
}

/** The night under way: one request for every part of the page that shows it, asked again every half minute. */
export const useLiveNight = (): LiveState => useSyncExternalStore(subscribe, () => state, () => NOTHING);
