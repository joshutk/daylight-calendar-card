import type { DailyMenuConfig, DaylightCardConfig } from './types';

/**
 * The card's config keeps per-calendar settings in several lists. These helpers
 * read and change them one calendar at a time, for the visual editor.
 */

/** How a calendar's events appear in the Agenda and List views. */
export type ShowAs = 'events' | 'column' | 'menu';

/**
 * A menu calendar used to be allowed outside `entities`, where the editor's
 * calendar list couldn't show it. List it, without a legend button, as before.
 */
export function withMenuListed(config: DaylightCardConfig): DaylightCardConfig {
  const menu = config.daily_menu?.calendar;
  const entities = config.entities ?? [];
  if (!menu || entities.includes(menu)) return { ...config, entities };
  return {
    ...config,
    entities: [...entities, menu],
    hidden_entities: [...new Set([...(config.hidden_entities ?? []), menu])],
  };
}

/** Drops settings left behind by calendars that are no longer listed, and empty settings. */
function tidy(config: DaylightCardConfig): DaylightCardConfig {
  const listed = (id: string) => config.entities.includes(id);
  const out: DaylightCardConfig = { ...config };

  for (const key of ['hidden_entities', 'agenda_columns'] as const) {
    const kept = (out[key] ?? []).filter(listed);
    if (kept.length > 0) out[key] = kept;
    else delete out[key];
  }

  const links: Record<string, string[]> = {};
  for (const [leader, followers] of Object.entries(out.linked_calendars ?? {})) {
    const kept = followers.filter(id => listed(id) && id !== leader);
    if (listed(leader) && kept.length > 0) links[leader] = kept;
  }
  if (Object.keys(links).length > 0) out.linked_calendars = links;
  else delete out.linked_calendars;

  const persons = Object.fromEntries(Object.entries(out.calendar_persons ?? {}).filter(([id]) => listed(id)));
  if (Object.keys(persons).length > 0) out.calendar_persons = persons;
  else delete out.calendar_persons;

  if (out.daily_menu && !listed(out.daily_menu.calendar)) delete out.daily_menu;
  return out;
}

export function addCalendar(config: DaylightCardConfig, id: string): DaylightCardConfig {
  const c = withMenuListed(config);
  return c.entities.includes(id) ? c : { ...c, entities: [...c.entities, id] };
}

export function removeCalendar(config: DaylightCardConfig, id: string): DaylightCardConfig {
  const c = withMenuListed(config);
  return tidy({ ...c, entities: c.entities.filter(e => e !== id) });
}

export function moveCalendar(config: DaylightCardConfig, from: number, to: number): DaylightCardConfig {
  const c = withMenuListed(config);
  const list = [...c.entities];
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return config;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  const out = { ...c, entities: list };
  // Columns appear in the same order as the list
  if (c.agenda_columns) out.agenda_columns = list.filter(id => c.agenda_columns!.includes(id));
  return out;
}

export function getShowAs(config: DaylightCardConfig, id: string): ShowAs {
  if (config.daily_menu?.calendar === id) return 'menu';
  return config.agenda_columns?.includes(id) ? 'column' : 'events';
}

export function setShowAs(config: DaylightCardConfig, id: string, as: ShowAs): DaylightCardConfig {
  const c = withMenuListed(config);
  const columns = new Set(c.agenda_columns ?? []);
  if (as === 'column') columns.add(id);
  else columns.delete(id);
  const out: DaylightCardConfig = { ...c, agenda_columns: c.entities.filter(e => columns.has(e)) };
  if (as === 'menu') out.daily_menu = { ...c.daily_menu, calendar: id };
  else if (c.daily_menu?.calendar === id) delete out.daily_menu;
  return tidy(out);
}

export function setMenuOption(
  config: DaylightCardConfig,
  key: Exclude<keyof DailyMenuConfig, 'calendar'>,
  value: string | string[] | undefined,
): DaylightCardConfig {
  const c = withMenuListed(config);
  if (!c.daily_menu) return c;
  const menu: Record<string, unknown> = { ...c.daily_menu, [key]: value };
  if (!value?.length) delete menu[key];
  return { ...c, daily_menu: menu as unknown as DailyMenuConfig };
}

export function setInLegend(config: DaylightCardConfig, id: string, shown: boolean): DaylightCardConfig {
  const c = withMenuListed(config);
  const hidden = (c.hidden_entities ?? []).filter(e => e !== id);
  return tidy({ ...c, hidden_entities: shown ? hidden : [...hidden, id] });
}

export function getLeader(config: DaylightCardConfig, id: string): string | undefined {
  return Object.entries(config.linked_calendars ?? {})
    .find(([leader, followers]) => leader !== id && config.entities.includes(leader) && followers.includes(id))?.[0];
}

export function getFollowers(config: DaylightCardConfig, id: string): string[] {
  return (config.linked_calendars?.[id] ?? []).filter(e => e !== id && config.entities.includes(e));
}

export function setLeader(config: DaylightCardConfig, id: string, leader: string | undefined): DaylightCardConfig {
  const c = withMenuListed(config);
  const links: Record<string, string[]> = {};
  for (const [key, followers] of Object.entries(c.linked_calendars ?? {})) links[key] = followers.filter(e => e !== id);
  if (leader) links[leader] = [...(links[leader] ?? []), id];
  return tidy({ ...c, linked_calendars: links });
}
