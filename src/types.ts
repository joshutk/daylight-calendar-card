import { type HomeAssistant } from './ha-types';

export type { HomeAssistant };

export type ViewType = 'agenda' | 'multiday' | 'month' | 'list';

/** Two calendars that list the same appointments under different names. */
export interface MergeCalendarsConfig {
  primary: string; // its titles are the ones shown
  secondary: string; // folded into the primary when they match
  always?: string[]; // "Primary title = Secondary title"
  never?: string[]; // same format
  rules_list?: string; // to-do list that stores choices made from the calendar
}

/** A calendar with one entry a day, such as a school lunch menu, shown as a line in the agenda and list views. */
export interface DailyMenuConfig {
  calendar: string;
  detail?: string | string[]; // labels of the description lines to show after the title, e.g. "Sides"
  position?: 'top' | 'bottom'; // default top
  icon?: string; // default mdi:silverware-fork-knife
}

export interface DaylightCardConfig {
  type: string;
  entities: string[];
  default_view?: ViewType;
  enabled_views?: ViewType[];
  // 'mobile': compact header, swiping, and an hour grid trimmed to the day's events
  layout?: 'default' | 'mobile';
  // Show the next day once today's last event has ended
  auto_advance?: boolean;
  // Hour (0-24) at which a day without timed events counts as over. Default 17.
  empty_day_advance_hour?: number;
  // Agenda
  agenda_days?: number;
  // Calendars that each get their own column in the agenda and list views
  agenda_columns?: string[];
  daily_menu?: DailyMenuConfig;
  // Multi-day
  multi_day_count?: number;
  // Time grid
  grid_height?: number; // maximum height of the whole card, except in month view
  pixels_per_hour?: number;
  hour_start?: number;
  hour_end?: number;
  // Event layout
  max_columns?: number;
  gap_threshold_minutes?: number;
  buffer_minutes?: number;
  // Appearance
  color_palette?: 'daylight' | 'ha';
  // UI toggles
  show_legend?: boolean;
  show_current_time?: boolean;
  show_all_day?: boolean;
  // Auto-refresh: minutes between event reloads / day-advance checks. 0 disables.
  refresh_interval?: number;
  // Sizing
  font_scale?: number; // multiplier, default 1.0
  // Calendars to hide from display (still listed in entities; just never shown)
  hidden_entities?: string[];
  // Calendars that follow another one's legend toggle: { "calendar.kaye": ["calendar.sessions", "calendar.alma"] }
  linked_calendars?: Record<string, string[]>;
  // Merge duplicate appointments from two calendars
  merge_calendars?: MergeCalendarsConfig;
  // Person mapping: calendar entity → person entity for avatars
  calendar_persons?: Record<string, string>;
}

export interface CalendarAvatar {
  initial: string;       // first letter of calendar name
  color: string;         // calendar color
  pictureUrl?: string;   // HA person entity picture, if mapped
}

/** One person's column in the agenda and list views. */
export interface AgendaColumn {
  entity: string;
  name: string;
  color: string;
  calendars: string[]; // the calendar itself plus the ones linked to it
}

export interface CalendarEventDateTime {
  dateTime?: string;
  date?: string;
}

export interface CalendarEvent {
  summary: string;
  start: CalendarEventDateTime;
  end: CalendarEventDateTime;
  description?: string;
  location?: string;
  uid?: string;
  recurrence_id?: string;
}

export interface ProcessedEvent {
  id: string;
  summary: string;
  start: Date;
  end: Date;
  description?: string;
  location?: string;
  uid?: string;
  isAllDay: boolean;
  calendarEntity: string;
  calendarName: string;
  color: string;
  avatar: CalendarAvatar;
  // Layout properties (set by EventProcessor)
  column?: number;
  totalColumns?: number;
  // Matching event from the other calendar (see calendar-merger.ts)
  mergedWith?: ProcessedEvent;
  // Shared event (same UID across calendars)
  sharedWith?: string[]; // other calendar entity IDs
  sharedColors?: string[]; // colors for stripe rendering
  sharedCalendarNames?: string[]; // friendly names for all participating calendars
  sharedAvatars?: CalendarAvatar[]; // avatars for all participating calendars
}

