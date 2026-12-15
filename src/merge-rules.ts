/**
 * Merge choices made from the calendar, stored as items in a Home Assistant
 * to-do list. A to-do list works for every account (HA's shared frontend
 * storage is admin-only to write), syncs live between devices, and leaves
 * each choice as a line a person can read and delete.
 *
 * Item formats:
 *   Always merge: Beth = E.S. Appointment
 *   Never merge: Beth = E.S. Appointment
 *   Merge once: Beth = E.S. Appointment @ 2026-12-15T20:00Z | 2026-12-15T20:00Z
 *   Unmerge once: Beth = E.S. Appointment @ 2026-12-15T20:00Z | 2026-12-15T20:00Z
 */

export type MergeRuleKind = 'always' | 'never' | 'merge-once' | 'unmerge-once';

export interface MergeRule {
  kind: MergeRuleKind;
  primary: string;
  secondary: string;
  /** Start times in ms; only set on the "once" kinds. */
  primaryStart?: number;
  secondaryStart?: number;
  /** To-do item uid, when loaded from the list. */
  uid?: string;
}

export interface TodoItem {
  uid?: string;
  summary?: string;
  status?: string;
}

const LABELS: Record<MergeRuleKind, string> = {
  always: 'Always merge',
  never: 'Never merge',
  'merge-once': 'Merge once',
  'unmerge-once': 'Unmerge once',
};

export function normalizeTitle(title: string | undefined): string {
  return (title ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export const isOnce = (kind: MergeRuleKind): boolean => kind === 'merge-once' || kind === 'unmerge-once';

const formatStart = (ms: number): string => new Date(ms).toISOString().replace(':00.000Z', 'Z');

export function formatRule(rule: MergeRule): string {
  const clean = (title: string) => title.trim().replace(/\s+/g, ' ');
  const pair = `${LABELS[rule.kind]}: ${clean(rule.primary)} = ${clean(rule.secondary)}`;
  return isOnce(rule.kind)
    ? `${pair} @ ${formatStart(rule.primaryStart!)} | ${formatStart(rule.secondaryStart!)}`
    : pair;
}

/** Returns undefined for anything that isn't an active rule. */
export function parseRule(item: TodoItem): MergeRule | undefined {
  if (item.status === 'completed') return undefined;
  const text = item.summary ?? '';
  const kind = (Object.keys(LABELS) as MergeRuleKind[])
    .find(k => text.toLowerCase().startsWith(`${LABELS[k].toLowerCase()}:`));
  if (!kind) return undefined;

  let pair = text.slice(LABELS[kind].length + 1);
  const rule: MergeRule = { kind, primary: '', secondary: '', uid: item.uid };
  if (isOnce(kind)) {
    const match = pair.match(/^(.*) @ (\S+) \| (\S+)\s*$/);
    if (!match) return undefined;
    pair = match[1];
    rule.primaryStart = Date.parse(match[2]);
    rule.secondaryStart = Date.parse(match[3]);
    if (Number.isNaN(rule.primaryStart) || Number.isNaN(rule.secondaryStart)) return undefined;
  }
  const at = pair.indexOf('=');
  if (at < 0) return undefined;
  rule.primary = pair.slice(0, at).trim();
  rule.secondary = pair.slice(at + 1).trim();
  return rule.primary && rule.secondary ? rule : undefined;
}

export function samePair(a: MergeRule, b: MergeRule): boolean {
  return normalizeTitle(a.primary) === normalizeTitle(b.primary)
    && normalizeTitle(a.secondary) === normalizeTitle(b.secondary);
}

/** Existing rules that a new choice replaces. */
export function supersededBy(next: MergeRule, rules: MergeRule[]): MergeRule[] {
  return rules.filter(rule => {
    if (!samePair(rule, next)) return false;
    // `next` always carries the tapped event's times, so a pair-wide choice
    // also clears an older one-time choice for that same appointment.
    if (isOnce(rule.kind)) {
      return rule.primaryStart === next.primaryStart && rule.secondaryStart === next.secondaryStart;
    }
    return !isOnce(next.kind);
  });
}
