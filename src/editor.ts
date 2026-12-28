import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { repeat } from 'lit/directives/repeat.js';
import type { CalendarEvent, HomeAssistant, DaylightCardConfig, MergeCalendarsConfig, ViewType } from './types';
import { descriptionLines } from './utils';
import { getCalendarColor, loadHaColors } from './colors';
import {
  addCalendar, getFollowers, getLeader, getShowAs, moveCalendar, removeCalendar,
  setInLegend, setLeader, setMenuOption, setShowAs, withMenuListed, type ShowAs,
} from './calendar-config';

const VIEW_NAMES: Record<ViewType, string> = {
  agenda: 'Agenda',
  multiday: 'Hour grid',
  list: 'List',
  month: 'Month',
};

const VIEW_OPTIONS: { value: ViewType; label: string }[] = [
  { value: 'agenda', label: 'Agenda: several days, one after another' },
  { value: 'multiday', label: 'Hour grid: days laid out by the hour' },
  { value: 'list', label: 'List: one day in large text' },
  { value: 'month', label: 'Month' },
];

const DEFAULT_MENU_ICON = 'mdi:silverware-fork-knife';

interface FieldOptions {
  helper?: string;
  onChange?: (value: unknown) => void;
}

/**
 * Visual editor. Everything about one calendar is set in that calendar's row;
 * settings for the whole card are in the sections below, and only show when
 * they have an effect.
 */
@customElement('daylight-calendar-card-editor')
export class DaylightCalendarCardEditor extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @state() private _config!: DaylightCardConfig;
  @state() private _open: string | null = null;
  @state() private _dragIndex: number | null = null;
  @state() private _overIndex: number | null = null;
  @state() private _haColors: Record<string, string> = {};
  /** "Label: text" lines found in the menu calendar's descriptions, with an example of each. */
  @state() private _menuLines: { label: string; text: string }[] = [];
  private _menuLinesFor = '';
  private _colorsFor = '';

  static styles = css`
    :host {
      display: block;
    }

    .editor {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 8px 0 16px;
    }

    ha-selector {
      display: block;
      width: 100%;
    }

    h3 {
      margin: 0;
      font-size: 1.1em;
      font-weight: 500;
    }

    .hint {
      color: var(--secondary-text-color);
      font-size: 0.9em;
      line-height: 1.4;
    }

    .calendars {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 12px;
    }

    .calendar {
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-card-border-radius, 12px);
      overflow: hidden;
    }

    .calendar.dragging {
      opacity: 0.4;
    }

    .calendar.over {
      border-color: var(--primary-color);
      box-shadow: 0 0 0 1px var(--primary-color);
    }

    .calendar-head {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 52px;
      padding: 4px 12px;
      cursor: pointer;
    }

    .calendar-head:hover {
      background: var(--secondary-background-color);
    }

    .calendar-head:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
      border-radius: inherit;
    }

    .calendar-head ha-icon {
      flex-shrink: 0;
      color: var(--secondary-text-color);
    }

    .drag-handle {
      cursor: grab;
    }

    .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .calendar-text {
      flex: 1;
      min-width: 0;
    }

    .calendar-name,
    .calendar-summary {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .calendar-name {
      font-weight: 500;
    }

    .calendar-summary {
      color: var(--secondary-text-color);
      font-size: 0.9em;
    }

    .calendar-body,
    .section-body {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .calendar-body {
      padding: 12px;
      border-top: 1px solid var(--divider-color);
    }

    .section-body {
      padding: 12px 4px;
    }

    .indent {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-left: 12px;
      border-left: 2px solid var(--divider-color);
    }

    .actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    .action {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 0 14px;
      border: none;
      border-radius: 18px;
      background: var(--secondary-background-color);
      color: var(--primary-text-color);
      font: inherit;
      font-size: 0.9em;
      font-weight: 500;
      cursor: pointer;
    }

    .action:disabled {
      opacity: 0.4;
      cursor: default;
    }

    .action.remove {
      margin-left: auto;
      color: var(--error-color, #db4437);
    }

    .action ha-icon {
      --mdc-icon-size: 18px;
    }
  `;

  setConfig(config: DaylightCardConfig): void {
    this._config = { ...config, entities: config.entities ?? [] };
  }

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (!this._config || !this.hass) return;
    this._loadMenuLines();
    const calendars = withMenuListed(this._config).entities;
    const key = this._config.color_palette === 'ha' ? calendars.join() : '';
    if (key === this._colorsFor) return;
    this._colorsFor = key;
    if (!key) return;
    loadHaColors(this.hass, calendars).then(colors => {
      if (key === this._colorsFor) this._haColors = colors;
    });
  }

  /** Look through the menu calendar so its labels can be picked instead of typed. */
  private async _loadMenuLines(): Promise<void> {
    const calendar = this._config.daily_menu?.calendar ?? '';
    if (calendar === this._menuLinesFor) return;
    this._menuLinesFor = calendar;
    this._menuLines = [];
    if (!calendar) return;
    const day = 24 * 60 * 60 * 1000;
    const start = new Date(Date.now() - 30 * day).toISOString();
    const end = new Date(Date.now() + 30 * day).toISOString();
    try {
      const events = await this.hass.callApi<CalendarEvent[]>('GET', `calendars/${calendar}?start=${start}&end=${end}`);
      if (calendar !== this._menuLinesFor) return;
      const found = new Map<string, { label: string; text: string; count: number }>();
      // A line that repeats the title, like "Entrée: Soup", would only say it twice
      const lines = events.flatMap(ev => descriptionLines(ev.description).filter(l => l.text !== ev.summary?.trim()));
      for (const line of lines) {
        const key = line.label.toLowerCase();
        const seen = found.get(key);
        if (seen) seen.count++;
        else found.set(key, { ...line, count: 1 });
      }
      // A real label repeats; a stray colon in one description doesn't
      this._menuLines = [...found.values()].filter(l => l.label.length <= 30 && (l.count > 1 || events.length === 1));
    } catch {
      // The label can still be typed
    }
  }

  private _renderMenuDetail(detail: string | string[] | undefined) {
    const label = 'Also show from the description';
    const chosen = [detail ?? []].flat();
    const save = (v: unknown) => {
      const labels = ((v as string[] | undefined) ?? []).filter(Boolean);
      this._emit(setMenuOption(this._config, 'detail', labels.length === 1 ? labels[0] : labels));
    };
    if (this._menuLines.length === 0) {
      return this._field('description label to show', { text: { multiple: true } }, chosen, {
        helper: '"Sides" shows what follows "Sides:" in the event\'s description. Leave empty for just the title.',
        onChange: save,
      });
    }
    // Use the calendar's own spelling when a saved label only differs in case
    const value = chosen.map(c => this._menuLines.find(l => l.label.toLowerCase() === c.toLowerCase())?.label ?? c);
    const order = this._menuLines.map(l => l.label);
    return this._field(label, { select: { multiple: true, mode: 'list', options: [
      ...this._menuLines.map(l => ({ value: l.label, label: `${l.label} (${l.text})` })),
      ...value.filter(v => !order.includes(v)).map(v => ({ value: v, label: `${v} (not found lately)` })),
    ] } }, value, {
      // Keep them in the description's order, however they were ticked
      onChange: v => save([...((v as string[] | undefined) ?? [])].sort((a, b) =>
        (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))),
    });
  }

  // --- Changing the config

  private _emit(config: DaylightCardConfig): void {
    this._config = config;
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config },
      bubbles: true,
      composed: true,
    }));
  }

  /** An empty value removes the setting, which puts it back to its default. */
  private _set(key: keyof DaylightCardConfig, value: unknown): void {
    const config = { ...this._config, [key]: value };
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
      delete config[key];
    }
    this._emit(config);
  }

  private _setViews(value: unknown): void {
    const chosen = (value as ViewType[] | undefined) ?? [];
    if (chosen.length === 0) {
      this.requestUpdate(); // at least one view has to stay on
      return;
    }
    // The buttons on the card keep their order; a newly added view goes last
    const views = [
      ...this._views().filter(v => chosen.includes(v)),
      ...chosen.filter(v => !this._views().includes(v)),
    ];
    const config = { ...this._config, enabled_views: views };
    if (!views.includes(this._openingView())) config.default_view = views[0];
    this._emit(config);
  }

  private _setMerge(key: keyof MergeCalendarsConfig, value: unknown): void {
    const merge: Record<string, unknown> = { ...this._config.merge_calendars, [key]: value };
    if (!value || (Array.isArray(value) && value.length === 0)) delete merge[key];
    this._set('merge_calendars', Object.keys(merge).length > 0 ? merge : undefined);
  }

  // --- Reading the config

  private _isMobile(): boolean {
    return this._config.layout === 'mobile';
  }

  private _views(): ViewType[] {
    if (this._config.enabled_views?.length) return this._config.enabled_views;
    return this._isMobile() ? ['multiday', 'list'] : ['agenda', 'multiday', 'month'];
  }

  /** The view the card really opens on, which is the first one if the chosen one is off. */
  private _openingView(): ViewType {
    const views = this._views();
    const chosen = this._config.default_view ?? (this._isMobile() ? views[0] : 'agenda');
    return views.includes(chosen) ? chosen : views[0];
  }

  private _name(id: string): string {
    return (this.hass.states[id]?.attributes?.friendly_name as string | undefined) ?? id.replace('calendar.', '');
  }

  private _names(ids: string[]): string {
    const names = ids.map(id => this._name(id));
    return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  }

  private _hour(hour: number): string {
    if (hour === 24) return 'Midnight (end of day)';
    return new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric' });
  }

  // --- Building blocks

  private _field(label: string, selector: Record<string, unknown>, value: unknown, options: FieldOptions = {}) {
    return html`
      <ha-selector
        .hass=${this.hass}
        .label=${label}
        .helper=${options.helper}
        .selector=${selector}
        .value=${value}
        .required=${false}
        @value-changed=${(e: CustomEvent) => {
          e.stopPropagation();
          options.onChange?.(e.detail.value);
        }}
      ></ha-selector>
    `;
  }

  private _hourField(label: string, key: 'hour_start' | 'hour_end' | 'empty_day_advance_hour', from: number, to: number, fallback?: number) {
    const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const value = this._config[key] ?? fallback;
    return this._field(
      label,
      { select: { mode: 'dropdown', options: [
        ...(fallback === undefined ? [{ value: 'auto', label: "Automatic (fits the day's events)" }] : []),
        ...hours.map(h => ({ value: String(h), label: this._hour(h) })),
      ] } },
      value === undefined ? 'auto' : String(value),
      { onChange: v => this._set(key, !v || v === 'auto' ? undefined : Number(v)) },
    );
  }

  private _section(id: string, icon: string, title: string, summary: string, body: TemplateResult) {
    return html`
      <ha-expansion-panel class="section" data-section=${id} .header=${title} .secondary=${summary} .outlined=${true}>
        <ha-icon slot="leading-icon" icon=${icon}></ha-icon>
        <div class="section-body">${body}</div>
      </ha-expansion-panel>
    `;
  }

  // --- Calendars

  private _calendarSummary(config: DaylightCardConfig, id: string): string {
    const parts: string[] = [];
    const as = getShowAs(config, id);
    if (as === 'column') parts.push('Own column');
    if (as === 'menu') parts.push('Menu line');
    const leader = getLeader(config, id);
    const followers = getFollowers(config, id);
    if (leader) parts.push(`On and off with ${this._name(leader)}`);
    if (followers.length > 0) parts.push(`Also switches ${this._names(followers)}`);
    if (config.hidden_entities?.includes(id)) parts.push('No legend button');
    return parts.join(' · ');
  }

  private _renderCalendar(config: DaylightCardConfig, id: string, index: number) {
    const open = this._open === id;
    const summary = this._calendarSummary(config, id);
    const color = getCalendarColor(id, index, config.color_palette ?? 'daylight', this._haColors);
    const toggle = () => { this._open = open ? null : id; };
    return html`
      <div
        class="calendar ${this._dragIndex === index ? 'dragging' : ''} ${this._overIndex === index && this._dragIndex !== null && this._dragIndex !== index ? 'over' : ''}"
        data-calendar=${id}
        @dragover=${(e: DragEvent) => {
          if (this._dragIndex === null) return;
          e.preventDefault();
          if (this._overIndex !== index) this._overIndex = index;
        }}
        @drop=${(e: DragEvent) => {
          e.preventDefault();
          if (this._dragIndex !== null && this._dragIndex !== index) {
            this._emit(moveCalendar(this._config, this._dragIndex, index));
          }
          this._endDrag();
        }}
      >
        <div
          class="calendar-head"
          role="button"
          tabindex="0"
          aria-expanded=${open}
          draggable="true"
          @click=${toggle}
          @keydown=${(e: KeyboardEvent) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            toggle();
          }}
          @dragstart=${(e: DragEvent) => {
            this._dragIndex = index;
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', id);
            }
          }}
          @dragend=${() => this._endDrag()}
        >
          <ha-icon class="drag-handle" icon="mdi:drag" title="Drag to reorder"></ha-icon>
          <span class="dot" style="background: ${color};"></span>
          <div class="calendar-text">
            <div class="calendar-name">${this._name(id)}</div>
            ${summary ? html`<div class="calendar-summary">${summary}</div>` : nothing}
          </div>
          <ha-icon icon=${open ? 'mdi:chevron-up' : 'mdi:chevron-down'}></ha-icon>
        </div>
        ${open ? this._renderCalendarBody(config, id, index) : nothing}
      </div>
    `;
  }

  private _endDrag(): void {
    this._dragIndex = null;
    this._overIndex = null;
  }

  private _renderCalendarBody(config: DaylightCardConfig, id: string, index: number) {
    const as = getShowAs(config, id);
    const inLegend = !config.hidden_entities?.includes(id);
    const followers = getFollowers(config, id);
    const leaders = config.entities.filter(e => e !== id && !getLeader(config, e));
    const otherMenu = config.daily_menu && as !== 'menu' ? ` (replaces ${this._name(config.daily_menu.calendar)})` : '';
    const lonely = as === 'column' && (config.agenda_columns ?? []).length < 2;
    const views = this._views();
    const hasAgenda = views.includes('agenda') || views.includes('list');
    const move = (to: number) => this._emit(moveCalendar(this._config, index, to));
    return html`
      <div class="calendar-body">
        ${this._field('Show in Agenda and List as', { select: { mode: 'list', options: [
          { value: 'events', label: 'Regular events' },
          { value: 'column', label: 'Its own column, side by side with others' },
          { value: 'menu', label: `One menu line a day, like a school lunch${otherMenu}` },
        ] } }, as, { onChange: v => this._emit(setShowAs(this._config, id, (v as ShowAs) ?? 'events')) })}
        ${as !== 'events' && !hasAgenda
          ? html`<div class="hint">The Agenda and List views are both off, so this has no effect yet. Turn one on under Views.</div>`
          : nothing}
        ${lonely ? html`<div class="hint">Give at least one more calendar its own column to see them side by side.</div>` : nothing}
        ${as === 'menu' ? html`
          <div class="indent">
            ${this._renderMenuDetail(config.daily_menu?.detail)}
            ${this._field('Where in the day', { select: { mode: 'dropdown', options: [
              { value: 'top', label: 'Top, above the events' },
              { value: 'bottom', label: 'Bottom, below the events' },
            ] } }, config.daily_menu?.position ?? 'top', {
              onChange: v => this._emit(setMenuOption(this._config, 'position', v as string)),
            })}
            ${this._field('Icon', { icon: {} }, config.daily_menu?.icon ?? DEFAULT_MENU_ICON, {
              onChange: v => this._emit(setMenuOption(this._config, 'icon', v as string)),
            })}
          </div>
        ` : nothing}
        ${this._field('Show a button in the legend', { boolean: {} }, inLegend, {
          helper: inLegend
            ? 'Tap the button on the card to hide or show this calendar.'
            : 'Still on the card, but its button is tucked behind the "+" button.',
          onChange: v => this._emit(setInLegend(this._config, id, v !== false)),
        })}
        ${followers.length > 0
          ? html`<div class="hint">This calendar's button also switches ${this._names(followers)}. Open ${followers.length === 1 ? 'that calendar' : 'those calendars'} to change that.</div>`
          : leaders.length > 0
            ? this._field('Turns on and off with', { select: { mode: 'dropdown', options: [
                { value: 'none', label: 'Nothing else' },
                ...leaders.map(e => ({ value: e, label: this._name(e) })),
              ] } }, getLeader(config, id) ?? 'none', {
                helper: "For one person's several calendars, so one button switches them all.",
                onChange: v => this._emit(setLeader(this._config, id, !v || v === 'none' ? undefined : v as string)),
              })
            : nothing}
        <div class="actions">
          <button class="action move-up" ?disabled=${index === 0} @click=${() => move(index - 1)}>
            <ha-icon icon="mdi:arrow-up"></ha-icon>Move up
          </button>
          <button class="action move-down" ?disabled=${index === config.entities.length - 1} @click=${() => move(index + 1)}>
            <ha-icon icon="mdi:arrow-down"></ha-icon>Move down
          </button>
          <button class="action remove" @click=${() => {
            this._open = null;
            this._emit(removeCalendar(this._config, id));
          }}>
            <ha-icon icon="mdi:delete-outline"></ha-icon>Remove
          </button>
        </div>
      </div>
    `;
  }

  private _renderCalendars() {
    const config = withMenuListed(this._config);
    return html`
      <div class="calendars">
        <h3>Calendars</h3>
        <div class="hint">
          ${config.entities.length > 0
            ? 'Open a calendar to choose how it shows. Drag to change the order.'
            : 'Add your first calendar to get started.'}
        </div>
        ${repeat(config.entities, id => id, (id, i) => this._renderCalendar(config, id, i))}
        ${keyed(config.entities.join(), this._field(
          'Add a calendar',
          { entity: { domain: 'calendar', exclude_entities: config.entities } },
          undefined,
          {
            onChange: v => {
              if (typeof v !== 'string' || !v) return;
              this._open = v; // choosing how it shows comes next
              this._emit(addCalendar(this._config, v));
            },
          },
        ))}
      </div>
    `;
  }

  // --- Whole-card sections

  private _renderViews() {
    const c = this._config;
    const views = this._views();
    const opening = this._openingView();
    const summary = views.length > 1
      ? `${views.map(v => VIEW_NAMES[v]).join(', ')} · Opens on ${VIEW_NAMES[opening]}`
      : VIEW_NAMES[opening];
    return this._section('views', 'mdi:view-dashboard-outline', 'Views', summary, html`
      ${this._field('Views to offer', { select: { multiple: true, mode: 'list', options: VIEW_OPTIONS } }, views, {
        helper: 'With more than one, the card shows buttons to switch between them.',
        onChange: v => this._setViews(v),
      })}
      ${views.length > 1 ? this._field('Open on', { select: { mode: 'dropdown', options:
        views.map(v => ({ value: v, label: VIEW_NAMES[v] })),
      } }, opening, { onChange: v => this._set('default_view', v) }) : nothing}
      ${views.includes('agenda') ? this._field('Days in the Agenda', { number: { min: 1, max: 30, step: 1, mode: 'box' } },
        c.agenda_days ?? 7, { onChange: v => this._set('agenda_days', v) }) : nothing}
      ${views.includes('multiday') ? this._field('Days in the hour grid', { number: { min: 1, max: 7, step: 1, mode: 'slider' } },
        c.multi_day_count ?? (this._isMobile() ? 1 : 5), { onChange: v => this._set('multi_day_count', v) }) : nothing}
    `);
  }

  private _renderLook() {
    const c = this._config;
    const scale = Number(c.font_scale ?? 1);
    const summary = [
      this._isMobile() ? 'Compact' : 'Standard',
      `Text ${Math.round(scale * 100)}%`,
      ...(c.grid_height ? [`Up to ${c.grid_height}px tall`] : []),
    ].join(' · ');
    return this._section('look', 'mdi:palette-outline', 'Look', summary, html`
      ${this._field('Layout', { select: { mode: 'list', options: [
        { value: 'default', label: 'Standard' },
        { value: 'mobile', label: 'Compact, for phones and small screens (swipe to change days)' },
      ] } }, c.layout ?? 'default', { onChange: v => this._set('layout', v) })}
      ${this._field('Text size', { number: { min: 0.8, max: 2, step: 0.1, mode: 'slider' } }, scale, {
        helper: '1 is normal. Try 1.3 for a screen you read from across the room.',
        onChange: v => this._set('font_scale', v),
      })}
      ${this._field('Colors', { select: { mode: 'list', options: [
        { value: 'daylight', label: 'Daylight colors, given out in list order' },
        { value: 'ha', label: "Each calendar's own Home Assistant color" },
      ] } }, c.color_palette ?? 'daylight', {
        helper: c.color_palette === 'ha' ? 'People without an admin account see the Daylight colors.' : undefined,
        onChange: v => this._set('color_palette', v),
      })}
      ${this._field('Tallest the card can get', { number: { min: 200, max: 1200, step: 10, mode: 'box', unit_of_measurement: 'px' } }, c.grid_height, {
        helper: 'Longer days scroll inside the card. Leave empty for no limit. Month ignores this.',
        onChange: v => this._set('grid_height', v),
      })}
      ${this._field('Show the legend', { boolean: {} },
        c.show_legend ?? c.entities.filter(id => !c.hidden_entities?.includes(id)).length >= 2, {
          helper: 'The row of calendar buttons under the title.',
          onChange: v => this._set('show_legend', v),
        })}
    `);
  }

  private _renderHourGrid() {
    if (!this._views().includes('multiday')) return nothing;
    const c = this._config;
    const summary = c.hour_start === undefined && c.hour_end === undefined
      ? "Hours fit the day's events"
      : `${c.hour_start === undefined ? 'Automatic' : this._hour(c.hour_start)} to ${c.hour_end === undefined ? 'automatic' : this._hour(c.hour_end)}`;
    return this._section('grid', 'mdi:clock-outline', 'Hour grid', summary, html`
      ${this._hourField('Starts at', 'hour_start', 0, 23)}
      ${this._hourField('Ends at', 'hour_end', 1, 24)}
      ${this._field('Height of one hour', { number: { min: 40, max: 120, step: 5, mode: 'slider', unit_of_measurement: 'px' } },
        c.pixels_per_hour ?? (this._isMobile() ? 52 : 60), { onChange: v => this._set('pixels_per_hour', v) })}
      ${this._field('Show all-day events', { boolean: {} }, c.show_all_day !== false,
        { onChange: v => this._set('show_all_day', v) })}
      ${this._field('Show a line at the current time', { boolean: {} }, c.show_current_time !== false,
        { onChange: v => this._set('show_current_time', v) })}
    `);
  }

  private _renderUpdates() {
    const c = this._config;
    const refresh = c.refresh_interval ?? 5;
    const summary = [
      c.auto_advance ? 'Moves on when the day is done' : 'Stays on today',
      refresh > 0 ? `Checks every ${refresh} min` : 'No automatic checks',
    ].join(' · ');
    return this._section('updates', 'mdi:update', 'Changing days and updates', summary, html`
      ${this._field("Move to tomorrow when today's events are over", { boolean: {} }, c.auto_advance === true, {
        helper: "Happens as soon as the last event ends. It won't change while someone is using the card.",
        onChange: v => this._set('auto_advance', v),
      })}
      ${c.auto_advance
        ? this._hourField('On days with no timed events, move on at', 'empty_day_advance_hour', 0, 24, 17)
        : nothing}
      ${this._field('Check for new events every', { number: { min: 0, max: 60, step: 1, mode: 'box', unit_of_measurement: 'min' } }, refresh, {
        helper: '0 turns this off.',
        onChange: v => this._set('refresh_interval', v),
      })}
    `);
  }

  private _renderMerge() {
    const merge = this._config.merge_calendars;
    const { entities } = this._config;
    if (entities.length < 2 && !merge) return nothing;
    const active = !!merge?.primary && !!merge.secondary;
    const listed = active && entities.includes(merge.primary) && entities.includes(merge.secondary);
    const summary = !active ? 'Off'
      : listed ? `${this._name(merge.primary)} and ${this._name(merge.secondary)}`
      : 'Not in use: a calendar is missing from the list above';
    const pick = (other?: string) => ({ entity: { domain: 'calendar', include_entities: entities.filter(id => id !== other) } });
    return this._section('merge', 'mdi:set-merge', 'Combine duplicate appointments', summary, html`
      <div class="hint">For two calendars that list the same appointments under different names. Matching ones show as one event.</div>
      ${this._field('Show names from', pick(merge?.secondary), merge?.primary, { onChange: v => this._setMerge('primary', v) })}
      ${this._field('Combine with', pick(merge?.primary), merge?.secondary, { onChange: v => this._setMerge('secondary', v) })}
      ${active ? html`
        ${this._field('To-do list that remembers your choices', { entity: { domain: 'todo' } }, merge.rules_list, {
          helper: 'Lets you combine and separate events right on the card (press and hold one). Use a to-do list made just for this.',
          onChange: v => this._setMerge('rules_list', v),
        })}
        ${this._field('pair to always combine', { text: { multiple: true } }, merge.always ?? [], {
          helper: 'Write a pair as "first name = second name", such as Beth = E.S. Their times must still match.',
          onChange: v => this._setMerge('always', v),
        })}
        ${this._field('pair to never combine', { text: { multiple: true } }, merge.never ?? [], {
          helper: 'Written the same way, for pairs the card gets wrong.',
          onChange: v => this._setMerge('never', v),
        })}
      ` : nothing}
    `);
  }

  protected render() {
    if (!this._config || !this.hass) return nothing;
    return html`
      <div class="editor">
        ${this._renderCalendars()}
        ${this._renderViews()}
        ${this._renderLook()}
        ${this._renderHourGrid()}
        ${this._renderUpdates()}
        ${this._renderMerge()}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'daylight-calendar-card-editor': DaylightCalendarCardEditor;
  }
}
