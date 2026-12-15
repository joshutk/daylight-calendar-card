import type { MergeCalendarsConfig, ProcessedEvent } from './types';
import { normalizeTitle, type MergeRule } from './merge-rules';

/**
 * Merges appointments that two calendars list separately, when the calendars
 * share no ID and may use different names for the same person (e.g. one uses
 * a preferred name, the other the initials of a legal name).
 *
 * Two events are only merged if they start and end at the same moment AND
 * one of these holds:
 *   1. someone chose to always merge the pair (from the calendar or config)
 *   2. the two titles keep landing in the same slot, week after week
 *   3. the titles share a first letter, and neither title is already known
 *      to belong with a different one
 *
 * Anything uncertain is left as two events: a duplicate is harmless, but a
 * wrong merge could hide a real appointment. One-time choices made from the
 * calendar override all of this, and may join events whose times differ.
 */

export interface TitledSlot {
  title: string;
  start: number;
  end: number;
}

export interface PairHistory {
  /** primary title → secondary title → times seen in the same slot */
  together: Map<string, Map<string, number>>;
  primaryTotals: Map<string, number>;
  secondaryTotals: Map<string, number>;
}

/** Times a pair must coincide before names that don't look alike are trusted. */
const MIN_TOGETHER = 2;
/** Share of each title's own events that must coincide with the other. */
const MIN_SHARE = 0.5;

const SCORE_ALWAYS = 1_000_000;
const SCORE_HISTORY = 1_000;
const SCORE_INITIAL = 1;

const slotKey = (start: number, end: number): string => `${start}|${end}`;

/**
 * Whether a title could be a person's name. Rules out blocked time
 * ("🔒 AB") and notes ("Call the school, 9:30 at the office").
 */
function looksLikeName(title: string): boolean {
  return /^\p{L}/u.test(title) && !/[\d,:]/.test(title) && title.split(' ').length <= 3;
}

function bump(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

/** Learn which titles tend to share a slot. */
export function learnPairs(primary: TitledSlot[], secondary: TitledSlot[]): PairHistory {
  const history: PairHistory = {
    together: new Map(),
    primaryTotals: new Map(),
    secondaryTotals: new Map(),
  };
  const bySlot = new Map<string, string[]>();

  for (const ev of secondary) {
    const title = normalizeTitle(ev.title);
    bump(history.secondaryTotals, title);
    const key = slotKey(ev.start, ev.end);
    bySlot.set(key, [...(bySlot.get(key) ?? []), title]);
  }
  for (const ev of primary) {
    const title = normalizeTitle(ev.title);
    bump(history.primaryTotals, title);
    for (const other of bySlot.get(slotKey(ev.start, ev.end)) ?? []) {
      let row = history.together.get(title);
      if (!row) history.together.set(title, (row = new Map()));
      bump(row, other);
    }
  }
  return history;
}

/** Parse "Beth = E.S. Billing" lines from the config. */
function parsePairs(lines: string[] | undefined): Array<[string, string]> {
  return (lines ?? [])
    .map(line => {
      const at = line.indexOf('=');
      return [normalizeTitle(line.slice(0, at)), normalizeTitle(line.slice(at + 1))] as [string, string];
    })
    .filter(([a, b], i) => lines![i].includes('=') && a !== '' && b !== '');
}

/** The secondary side may be shortened: "E.S." matches "E.S. Appointment". */
function inPairs(pairs: Array<[string, string]>, primary: string, secondary: string): boolean {
  return pairs.some(([p, s]) => p === primary && (s === secondary || secondary.startsWith(`${s} `)));
}

function scorePair(
  primary: string,
  secondary: string,
  history: PairHistory | undefined,
  always: Array<[string, string]>,
  never: Array<[string, string]>,
  rules: MergeRule[],
): number {
  // Choices made from the calendar win over the config's lists
  const chosen = rules.filter(r =>
    normalizeTitle(r.primary) === primary && normalizeTitle(r.secondary) === secondary);
  if (chosen.some(r => r.kind === 'never')) return 0;
  if (chosen.some(r => r.kind === 'always')) return SCORE_ALWAYS;

  if (inPairs(never, primary, secondary)) return 0;
  if (inPairs(always, primary, secondary)) return SCORE_ALWAYS;
  if (!looksLikeName(primary)) return 0;

  const count = history?.together.get(primary)?.get(secondary) ?? 0;

  // Strongest competing partner on either side
  let rival = 0;
  history?.together.get(primary)?.forEach((n, other) => {
    if (other !== secondary) rival = Math.max(rival, n);
  });
  history?.together.forEach((row, other) => {
    if (other !== primary && looksLikeName(other)) rival = Math.max(rival, row.get(secondary) ?? 0);
  });

  const sameInitial = primary[0] === secondary[0];

  if (count >= MIN_TOGETHER && count > rival) {
    const share = Math.min(
      count / (history!.primaryTotals.get(primary) || 1),
      count / (history!.secondaryTotals.get(secondary) || 1),
    );
    if (sameInitial || share >= MIN_SHARE) return SCORE_HISTORY + count;
  }

  // A matching initial is enough unless these titles are established elsewhere
  if (sameInitial && (rival < MIN_TOGETHER || count >= MIN_TOGETHER)) {
    return SCORE_INITIAL + count;
  }
  return 0;
}

/**
 * Fold matching secondary events into their primary event. The primary keeps
 * its title and id, and carries the secondary event in `mergedWith`.
 */
export function mergeCalendars(
  events: ProcessedEvent[],
  config: MergeCalendarsConfig | undefined,
  history: PairHistory | undefined,
  rules: MergeRule[] = [],
): ProcessedEvent[] {
  if (!config?.primary || !config.secondary || config.primary === config.secondary) return events;

  const always = parsePairs(config.always);
  const never = parsePairs(config.never);

  const mergedInto = new Map<ProcessedEvent, ProcessedEvent>(); // primary → secondary
  const absorbed = new Set<ProcessedEvent>();

  const matches = (ev: ProcessedEvent, entity: string, title: string, start: number | undefined) =>
    !ev.isAllDay && ev.calendarEntity === entity && ev.start.getTime() === start &&
    normalizeTitle(ev.summary) === normalizeTitle(title);

  for (const rule of rules) {
    if (rule.kind !== 'merge-once') continue;
    const p = events.find(ev => !mergedInto.has(ev) && matches(ev, config.primary, rule.primary, rule.primaryStart));
    const s = events.find(ev => !absorbed.has(ev) && matches(ev, config.secondary, rule.secondary, rule.secondaryStart));
    if (p && s) {
      mergedInto.set(p, s);
      absorbed.add(s);
    }
  }

  const keptApart = (p: ProcessedEvent, s: ProcessedEvent) => rules.some(rule =>
    rule.kind === 'unmerge-once' &&
    matches(p, config.primary, rule.primary, rule.primaryStart) &&
    matches(s, config.secondary, rule.secondary, rule.secondaryStart));

  const slots = new Map<string, { primary: ProcessedEvent[]; secondary: ProcessedEvent[] }>();
  for (const ev of events) {
    if (ev.isAllDay || mergedInto.has(ev) || absorbed.has(ev)) continue;
    const side = ev.calendarEntity === config.primary ? 'primary'
      : ev.calendarEntity === config.secondary ? 'secondary' : undefined;
    if (!side) continue;
    const key = slotKey(ev.start.getTime(), ev.end.getTime());
    let slot = slots.get(key);
    if (!slot) slots.set(key, (slot = { primary: [], secondary: [] }));
    slot[side].push(ev);
  }

  for (const slot of slots.values()) {
    const candidates = slot.primary.flatMap(p =>
      slot.secondary.map(s => ({
        p,
        s,
        score: keptApart(p, s)
          ? 0
          : scorePair(normalizeTitle(p.summary), normalizeTitle(s.summary), history, always, never, rules),
      })),
    ).filter(c => c.score > 0).sort((a, b) => b.score - a.score);

    for (const c of candidates) {
      if (mergedInto.has(c.p) || absorbed.has(c.s)) continue;
      // Two equally good options means we don't know which is right
      const tied = candidates.some(o =>
        o !== c && o.score === c.score && (o.p === c.p || o.s === c.s) &&
        !mergedInto.has(o.p) && !absorbed.has(o.s));
      if (tied) continue;
      mergedInto.set(c.p, c.s);
      absorbed.add(c.s);
    }
  }

  if (absorbed.size === 0) return events;
  return events
    .filter(ev => !absorbed.has(ev))
    .map(ev => {
      const other = mergedInto.get(ev);
      return other ? { ...ev, mergedWith: other } : ev;
    });
}
