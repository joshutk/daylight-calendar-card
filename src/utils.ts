/** Shared date/time utilities used across views. */

export function isToday(date: Date): boolean {
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export function isTomorrow(date: Date): boolean {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return (
    date.getFullYear() === tomorrow.getFullYear() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getDate() === tomorrow.getDate()
  );
}

/**
 * First cell and cell count of a month grid: whole Sunday-start weeks
 * covering the month, including days from the adjacent months.
 */
export function getMonthGridRange(ref: Date): { first: Date; totalCells: number } {
  const year = ref.getFullYear();
  const month = ref.getMonth();
  const startDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return {
    first: new Date(year, month, 1 - startDow),
    totalCells: Math.ceil((startDow + daysInMonth) / 7) * 7,
  };
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTimeRange(start: Date, end: Date): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** Like formatTimeRange, but says AM/PM once when both ends share it. */
export function formatShortTimeRange(start: Date, end: Date): string {
  if (start.toDateString() !== end.toDateString()) return formatTimeRange(start, end);
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).formatRange(start, end);
}

/** The text after "Label:" on its own line of a description, which may be HTML. */
export function descriptionLine(description: string | undefined, label: string | undefined): string {
  const wanted = label?.trim().replace(/:$/, '').toLowerCase();
  if (!description || !wanted) return '';
  const text = new DOMParser()
    .parseFromString(description.replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n'), 'text/html')
    .body.textContent ?? '';
  for (const line of text.split('\n')) {
    const colon = line.indexOf(':');
    if (colon > 0 && line.slice(0, colon).trim().toLowerCase() === wanted) return line.slice(colon + 1).trim();
  }
  return '';
}

export function formatDayHeader(date: Date): string {
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}
