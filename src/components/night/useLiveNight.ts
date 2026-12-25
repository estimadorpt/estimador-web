'use client';

import { useSyncExternalStore } from 'react';
import { LIVE_NIGHT_ELECTION, LIVE_NIGHT_URL } from '@/lib/config/live-night';
import { afterAnswer, afterFailure, NO_NIGHT, type LiveState } from '@/lib/election-night';

/** How often the page asks for news while someone is looking at it. */
const EVERY_MS = 30_000;
/** A request that has not answered by then has failed. */
const GIVE_UP_MS = 15_000;

/** Safari before 16 and Chrome before 103 have no `AbortSignal.timeout`. */
function giveUp(): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(GIVE_UP_MS);
  const control = new AbortController();
  setTimeout(() => control.abort(), GIVE_UP_MS);
  return control.signal;
}

let state = NO_NIGHT;
let asking = false;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function tell(next: LiveState) {
  // An answer that comes after everyone has left is no one's.
  if (next === state || listeners.size === 0) return;
  state = next;
  listeners.forEach(listener => listener());
}

async function ask() {
  if (document.hidden || asking) return;
  asking = true;
  try {
    // `no-cache` asks the server whether the file moved: an unchanged one costs a header.
    const response = await fetch(`${LIVE_NIGHT_URL}/live.json`, { cache: 'no-cache', signal: giveUp() });
    if (!response.ok) throw new Error(String(response.status));
    const answer = await response.text();
    // The server's clock, when it lets the page read it (Access-Control-Expose-Headers: Date): a device that runs
    // behind would otherwise keep the night closed long after the polls did.
    const told = Date.parse(response.headers.get('date') ?? '');
    tell(afterAnswer(state, answer, Number.isNaN(told) ? Date.now() : told, LIVE_NIGHT_ELECTION));
  } catch (error) {
    console.warn('election night:', error);
    tell(afterFailure(state));
  } finally {
    asking = false;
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
    // Whoever comes back later starts from what the night says then.
    state = NO_NIGHT;
  };
}

/** The night under way: one request for every part of the page that shows it, asked again every half minute. */
export const useLiveNight = (): LiveState => useSyncExternalStore(subscribe, () => state, () => NO_NIGHT);
