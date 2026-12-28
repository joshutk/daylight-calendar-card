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

/** The "Label: text" lines of a description, which may be HTML. */
export function descriptionLines(description: string | undefined): { label: string; text: string }[] {
  if (!description) return [];
  const plain = new DOMParser()
    .parseFromString(description.replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n'), 'text/html')
    .body.textContent ?? '';
  return plain.split('\n').flatMap(line => {
    const colon = line.indexOf(':');
    const label = line.slice(0, Math.max(colon, 0)).trim();
    const text = line.slice(colon + 1).trim();
    return label && text ? [{ label, text }] : [];
  });
}

/**
 * The chosen "Label:" lines of a description, in the order chosen. One is shown
 * without its label; with several, the labels say which is which.
 */
export function descriptionDetail(description: string | undefined, labels: string | string[] | undefined): string {
  const wanted = [labels ?? []].flat().map(l => l.trim().replace(/:$/, '').toLowerCase()).filter(Boolean);
  if (wanted.length === 0) return '';
  const lines = descriptionLines(description);
  const found = wanted.flatMap(w => lines.find(line => line.label.toLowerCase() === w) ?? []);
  return found.map(line => (wanted.length > 1 ? `${line.label}: ${line.text}` : line.text)).join(' · ');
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
