/**
 * When a social post may go out: the hours people read, the room between two
 * posts and how many a day. Pure functions over UTC milliseconds; the wall
 * clock is Lisbon's.
 */

const LISBON = 'Europe/Lisbon';
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Posts go out from 09:00 to 22:00, Lisbon time. Drafts can be made at any hour. */
export const WINDOW = { startMinutes: 9 * 60, endMinutes: 22 * 60 };
/** At least three hours between two posts, whatever their model. */
export const SPACING_MS = 3 * HOUR;
/** At most two posts a day (Lisbon calendar day), all models together. */
export const PER_DAY = 2;
/**
 * The least time between a draft and its post: the veto window, and long
 * enough for a refit that corrects the one before it (the nowcast job has
 * republished within three hours) to replace the draft before it goes out.
 */
export const SETTLE_MS = 2 * HOUR;
/** The slots a schedule considers: every quarter of an hour. */
const STEP_MS = 15 * MINUTE;
/** How far ahead a schedule looks for a free slot. */
const HORIZON_MS = 8 * 24 * HOUR;

/** The Lisbon calendar day ("2026-12-24") and minutes since midnight of an instant. */
export function lisbonClock(ms: number): { day: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: LISBON, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '00';
  return { day: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** The UTC instant of a Lisbon wall-clock time on a Lisbon day. */
export function lisbonInstant(day: string, minutes: number): number {
  const guess = Date.parse(`${day}T00:00:00Z`) + minutes * MINUTE;
  // Lisbon is UTC or UTC+1: correct the guess by the offset the clock shows there.
  for (const offset of [0, HOUR, -HOUR]) {
    const ms = guess - offset;
    const clock = lisbonClock(ms);
    if (clock.day === day && clock.minutes === minutes) return ms;
  }
  return guess;
}

/** Whether an instant falls inside the posting hours. */
export function inWindow(ms: number): boolean {
  const { minutes } = lisbonClock(ms);
  return minutes >= WINDOW.startMinutes && minutes <= WINDOW.endMinutes;
}

/**
 * How late after the last slot of the day a due post may still go out: the
 * runs are hourly (and GitHub starts them late), so a 21:30 slot is first
 * seen at 22:17 or later.
 */
export const PUBLISH_GRACE_MS = HOUR;

/** Whether a post due at `postAt` may go out at `now`: in posting hours, or within the grace after them on its own day. */
export function canPublishAt(now: number, postAt: number): boolean {
  if (inWindow(now)) return true;
  const clock = lisbonClock(now);
  return clock.day === lisbonClock(postAt).day
    && clock.minutes > WINDOW.endMinutes
    && clock.minutes <= WINDOW.endMinutes + PUBLISH_GRACE_MS / 60_000;
}

/**
 * The first slot at or after `earliest` that is inside the posting hours, at
 * least SPACING_MS from every taken slot (posts made and posts scheduled) and
 * on a day with fewer than PER_DAY of them. Null when none is free before
 * `latest` (or within the horizon).
 */
export function nextSlot(earliest: number, taken: readonly number[], latest = earliest + HORIZON_MS): number | null {
  const end = Math.min(latest, earliest + HORIZON_MS);
  const perDay = new Map<string, number>();
  for (const t of taken) {
    const day = lisbonClock(t).day;
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  // The first candidate is `earliest` itself, then the quarter hours after it.
  let t = earliest;
  while (t <= end) {
    const { day, minutes } = lisbonClock(t);
    if (minutes < WINDOW.startMinutes) {
      t = Math.max(t, lisbonInstant(day, WINDOW.startMinutes));
      continue;
    }
    if (minutes > WINDOW.endMinutes) {
      const tomorrow = lisbonClock(lisbonInstant(day, 0) + 26 * HOUR).day;
      t = lisbonInstant(tomorrow, WINDOW.startMinutes);
      continue;
    }
    const free = (perDay.get(day) ?? 0) < PER_DAY && taken.every(other => Math.abs(other - t) >= SPACING_MS);
    if (free) return t;
    t = Math.ceil((t + 1) / STEP_MS) * STEP_MS;
  }
  return null;
}
