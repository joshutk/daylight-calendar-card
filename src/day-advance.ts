/** Deciding when a day is over, for the `auto_advance` option. */

interface TimedEvent {
  start: Date;
  end: Date;
  isAllDay: boolean;
}

export const DEFAULT_EMPTY_DAY_HOUR = 17;

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function sameDay(a: Date, b: Date): boolean {
  return dayKey(a) === dayKey(b);
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * True once nothing is left on `now`'s day.
 *
 * - The day is over as soon as its last timed event ends.
 * - A day without timed events is over at `emptyDayHour`. All-day events
 *   have no end time to wait for, so they don't count.
 * - An event left over from last night keeps the day open while it runs, but
 *   its ending at 1 AM doesn't finish a day that has nothing else on it.
 * - `incomplete` means a calendar couldn't be loaded, so there may be events
 *   we don't know about: never finish before `emptyDayHour` then.
 */
export function isDayDone(
  events: TimedEvent[],
  now: Date,
  emptyDayHour = DEFAULT_EMPTY_DAY_HOUR,
  incomplete = false,
): boolean {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = addDays(dayStart, 1);

  const timed = events.filter(ev => !ev.isAllDay && ev.start < dayEnd && (ev.end > dayStart || ev.start >= dayStart));
  if (timed.some(ev => ev.end > now)) return false;

  const pastEmptyHour = now.getHours() + now.getMinutes() / 60 >= emptyDayHour;
  const startedToday = timed.some(ev => ev.start >= dayStart);
  return startedToday && !incomplete ? true : pastEmptyHour;
}
