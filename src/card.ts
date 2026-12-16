import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { cardStyles } from './styles/card.styles';
import type { HomeAssistant, DaylightCardConfig, ViewType, CalendarEvent, ProcessedEvent, CalendarAvatar } from './types';
import { getCalendarColor, resolveHaColor, DAYLIGHT_ACCENT } from './colors';
import { formatRule, isOnce, parseRule, supersededBy, type MergeRule, type MergeRuleKind, type TodoItem } from './merge-rules';
import { formatTime } from './utils';
import { processEvents } from './event-processor';
import { learnPairs, mergeCalendars, type PairHistory, type TitledSlot } from './calendar-merger';
import { isToday, getMonthGridRange } from './utils';
import './time-grid';
import './month-grid';
import './agenda-view';
import './detail-popover';
import './all-day-banner';
import './editor';

/** How far back and ahead to look when learning which titles belong together. */
const MERGE_HISTORY_DAYS = 56;
const MERGE_HISTORY_MAX_AGE_MS = 12 * 60 * 60 * 1000;

const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_PX = 10;
const NOTICE_MS = 8000;
/** One-time choices for appointments older than this are cleaned up. */
const RULE_KEEP_MS = 60 * 24 * 60 * 60 * 1000;

const ALL_VIEWS: ViewType[] = ['agenda', 'multiday', 'month'];

@customElement('daylight-calendar-card')
export class DaylightCalendarCard extends LitElement {
  static styles = cardStyles;

  static getConfigElement(): HTMLElement {
    return document.createElement('daylight-calendar-card-editor');
  }

  private _hass!: HomeAssistant;

  set hass(value: HomeAssistant) {
    const isFirst = !this._hass;
    this._hass = value;
    this.requestUpdate();
    if (isFirst && this._config) {
      this._subscribeRules();
      this._fetchEvents();
    }
  }

  get hass(): HomeAssistant {
    return this._hass;
  }

  private _hasFetched = false;
  private _haColorsPromise?: Promise<void>;
  private _followingToday = true;
  private _refreshTimer?: number;
  /** Identifies the newest fetch, so slower, older responses are ignored. */
  private _fetchId = 0;
  /** Range + entities that `_eventsByEntity` holds events for. */
  private _loadedKey = '';
  private _eventsByEntity = new Map<string, ProcessedEvent[]>();
  private _pairHistory?: PairHistory;
  private _pairHistoryKey = '';
  private _pairHistoryAt = 0;
  private _rulesList = '';
  private _rulesUnsub?: () => void;
  /** Identifies the newest subscription, so an outdated one closes itself. */
  private _rulesSubId = 0;
  private _pressTimer?: number;
  private _pressOrigin?: { x: number; y: number };
  private _suppressClick = false;
  private _noticeTimer?: number;
  /** Undefined until the to-do list has loaded; merge actions stay off until then. */
  @state() private _rules?: MergeRule[];
  @state() private _selected: ProcessedEvent[] = [];
  @state() private _notice?: { text: string; undo?: () => Promise<void> };
  @state() private _config!: DaylightCardConfig;
  @state() private _currentView: ViewType = 'agenda';
  @state() private _referenceDate: Date = new Date();
  @state() private _events: ProcessedEvent[] = [];
  @state() private _processedEvents: ProcessedEvent[] = [];
  @state() private _timedEvents: ProcessedEvent[] = [];
  @state() private _allDayEvents: ProcessedEvent[] = [];
  @state() private _loading = false;
  @state() private _error = '';
  @state() private _failedCalendars: string[] = [];
  /** Bumped on each auto-refresh so the time grid can follow the current time. */
  @state() private _refreshCount = 0;
  @state() private _popoverEvent: ProcessedEvent | null = null;
  @state() private _hiddenCalendars: Set<string> = new Set();
  @state() private _showHiddenInLegend = false;
  @state() private _haColors: Record<string, string> = {};

  // HA card lifecycle
  setConfig(config: DaylightCardConfig): void {
    if (!config.entities || config.entities.length === 0) {
      throw new Error('Please define at least one calendar entity');
    }
    const entities = Array.isArray(config.entities)
      ? config.entities
      : [config.entities];
    this._config = { ...config, entities };
    // Normalize legacy/invalid view values
    const VIEW_ALIASES: Record<string, ViewType> = { week: 'multiday', '5day': 'multiday', day: 'agenda' };
    const enabledViews = this._getEnabledViews();
    const rawView = config.default_view ?? 'agenda';
    const resolved = VIEW_ALIASES[rawView] ?? rawView;
    this._currentView = enabledViews.includes(resolved as ViewType)
      ? (resolved as ViewType)
      : enabledViews[0];
    this._selected = [];
    if (this._hass) {
      this._subscribeRules();
      this._fetchEvents();
    }
    this._startRefreshTimer();
  }

  getCardSize(): number {
    return this._currentView === 'month' ? 8 : 5;
  }

  static getStubConfig(): Record<string, unknown> {
    return {
      entities: [],
      default_view: 'agenda',
    };
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('_currentView') || changed.has('_referenceDate')) {
      this._selected = [];
      this._fetchEvents();
    }
  }

  private _getEnabledViews(): ViewType[] {
    return this._config?.enabled_views?.length
      ? this._config.enabled_views
      : ALL_VIEWS;
  }

  private _getAgendaDays(): number {
    return this._config?.agenda_days ?? 7;
  }

  private _getMultiDayCount(): number {
    return this._config?.multi_day_count ?? 5;
  }

  private _getViewLabel(view: ViewType): string {
    switch (view) {
      case 'agenda': return 'Agenda';
      case 'multiday': return `${this._getMultiDayCount()} Day`;
      case 'month': return 'Month';
    }
  }

  private _getDateRange(): { start: Date; end: Date } {
    const ref = this._referenceDate;
    const start = new Date(ref);

    switch (this._currentView) {
      case 'agenda': {
        start.setHours(0, 0, 0, 0);
        const agendaEnd = new Date(start);
        agendaEnd.setDate(start.getDate() + this._getAgendaDays() - 1);
        agendaEnd.setHours(23, 59, 59, 999);
        return { start, end: agendaEnd };
      }
      case 'multiday': {
        const count = this._getMultiDayCount();
        start.setHours(0, 0, 0, 0);
        const multiEnd = new Date(start);
        multiEnd.setDate(start.getDate() + count - 1);
        multiEnd.setHours(23, 59, 59, 999);
        return { start, end: multiEnd };
      }
      case 'month': {
        // Cover the whole visible grid, including adjacent months' days
        const { first, totalCells } = getMonthGridRange(ref);
        const monthEnd = new Date(first);
        monthEnd.setDate(first.getDate() + totalCells - 1);
        monthEnd.setHours(23, 59, 59, 999);
        return { start: first, end: monthEnd };
      }
    }
  }

  private async _fetchEvents(): Promise<void> {
    if (!this._hass || !this._config) return;
    this._hasFetched = true;
    const fetchId = ++this._fetchId;
    const entities = this._config.entities;
    const { start, end } = this._getDateRange();
    const key = [start.toISOString(), end.toISOString(), ...entities].join('|');

    // Only show the loading state when there is nothing valid to display yet.
    // Background refreshes keep the current events on screen.
    if (key !== this._loadedKey) this._loading = true;

    await Promise.all([this._fetchHaColors(), this._fetchPairHistory()]);
    if (fetchId !== this._fetchId) return;

    const params = encodeURI(`?start=${start.toISOString()}&end=${end.toISOString()}`);

    const results = await Promise.allSettled(
      entities.map(async (entityId, index) => {
        const color = getCalendarColor(entityId, index, this._getPalette(), this._haColors);
        const avatar = this._getAvatar(entityId, color);
        const events = await this.hass.callApi<CalendarEvent[]>(
          'GET',
          `calendars/${entityId}${params}`,
        );
        return events.filter(ev => ev.start.dateTime || ev.start.date).map((ev): ProcessedEvent => {
          const isAllDay = !!ev.start.date;
          const evStart = (ev.start.dateTime ?? ev.start.date)!;
          const evEnd = (ev.end.dateTime ?? ev.end.date)!;
          return {
            id: `${entityId}-${ev.uid ?? ev.summary}-${evStart}`,
            summary: ev.summary,
            start: new Date(isAllDay ? evStart + 'T00:00:00' : evStart),
            end: new Date(isAllDay ? evEnd + 'T00:00:00' : evEnd),
            description: ev.description,
            location: ev.location,
            uid: ev.uid,
            isAllDay,
            calendarEntity: entityId,
            calendarName: this._getCalendarName(entityId),
            color,
            avatar,
          };
        });
      }),
    );
    if (fetchId !== this._fetchId) return;

    // A calendar that fails keeps its last good events for this same range
    const previous = key === this._loadedKey ? this._eventsByEntity : undefined;
    const next = new Map<string, ProcessedEvent[]>();
    const failed: string[] = [];
    let firstError: unknown;
    results.forEach((result, i) => {
      const entityId = entities[i];
      if (result.status === 'fulfilled') {
        next.set(entityId, result.value);
        return;
      }
      console.error(`daylight-calendar-card: failed to fetch ${entityId}`, result.reason);
      firstError ??= result.reason;
      failed.push(entityId);
      const lastGood = previous?.get(entityId);
      if (lastGood) next.set(entityId, lastGood);
    });

    this._failedCalendars = failed;
    if (next.size === 0) {
      // Nothing loaded and nothing to fall back on
      const reason = firstError as { message?: string; error?: string } | undefined;
      this._error = `Failed to load events: ${reason?.message ?? reason?.error ?? String(firstError)}`;
      this._loadedKey = '';
      this._eventsByEntity = next;
      this._loading = false;
      return;
    }

    this._error = '';
    this._loadedKey = key;
    this._eventsByEntity = next;
    this._events = entities.flatMap(entityId => next.get(entityId) ?? []);
    this._applyFiltersAndProcess();
    this._loading = false;
  }

  private _navigate(direction: -1 | 1): void {
    const ref = new Date(this._referenceDate);
    switch (this._currentView) {
      case 'agenda':
        ref.setDate(ref.getDate() + direction * this._getAgendaDays());
        break;
      case 'multiday':
        ref.setDate(ref.getDate() + direction * this._getMultiDayCount());
        break;
      case 'month': {
        // Clamp the day so e.g. Jan 31 goes to Feb 28, not into March
        const day = ref.getDate();
        ref.setDate(1);
        ref.setMonth(ref.getMonth() + direction);
        const lastDay = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
        ref.setDate(Math.min(day, lastDay));
        break;
      }
    }
    this._followingToday = false;
    this._referenceDate = ref;
  }

  private _goToday(): void {
    this._followingToday = true;
    this._referenceDate = new Date();
  }

  private _setView(view: ViewType): void {
    this._currentView = view;
  }

  private _formatHeaderDate(): string {
    const ref = this._referenceDate;

    switch (this._currentView) {
      case 'agenda': {
        const agendaStart = new Date(ref);
        const agendaEnd = new Date(ref);
        agendaEnd.setDate(agendaStart.getDate() + this._getAgendaDays() - 1);
        const startStr = agendaStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const endStr = agendaEnd.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        return `${startStr} – ${endStr}`;
      }
      case 'multiday': {
        const mdStart = new Date(ref);
        const mdEnd = new Date(ref);
        mdEnd.setDate(mdStart.getDate() + this._getMultiDayCount() - 1);
        const startStr = mdStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const endStr = mdEnd.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        return `${startStr} – ${endStr}`;
      }
      case 'month':
        return ref.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }
  }

  private _onTileClick(e: CustomEvent): void {
    const ev = e.detail as ProcessedEvent;
    if (this._selected.length > 0) {
      this._toggleSelected(ev);
      return;
    }
    this._popoverEvent = ev;
  }

  // --- merging from the calendar ---

  /** Follow the to-do list that stores merge choices. */
  private async _subscribeRules(): Promise<void> {
    if (!this.isConnected) return; // connectedCallback will call again
    const merge = this._config?.merge_calendars;
    const list = (merge?.primary && merge.secondary && merge.rules_list) || '';
    if (list === this._rulesList) return;
    this._unsubscribeRules();
    this._rulesList = list;
    if (!list) return;
    const subId = this._rulesSubId;
    try {
      const unsub = await this._hass.connection.subscribeMessage<{ items: TodoItem[] }>(
        msg => {
          if (subId !== this._rulesSubId) return;
          this._rules = (msg.items ?? []).map(parseRule).filter(r => r !== undefined);
          this._applyFiltersAndProcess();
        },
        { type: 'todo/item/subscribe', entity_id: list },
      );
      if (subId === this._rulesSubId) this._rulesUnsub = unsub;
      else unsub();
    } catch (e) {
      console.warn(`daylight-calendar-card: could not load merge choices from ${list}`, e);
      if (subId === this._rulesSubId) this._rulesList = '';
    }
  }

  private _unsubscribeRules(): void {
    this._rulesUnsub?.();
    this._rulesUnsub = undefined;
    this._rulesSubId++;
    this._rulesList = '';
    this._rules = undefined;
  }

  private _mergeSide(ev: ProcessedEvent): 'primary' | 'secondary' | undefined {
    const merge = this._config.merge_calendars;
    if (ev.isAllDay || ev.mergedWith) return undefined;
    if (ev.calendarEntity === merge?.primary) return 'primary';
    if (ev.calendarEntity === merge?.secondary) return 'secondary';
    return undefined;
  }

  private _onPointerDown(e: PointerEvent): void {
    this._cancelPress();
    this._suppressClick = false;
    if (!this._rules || e.button !== 0 || !e.isPrimary) return;
    const ev = e.composedPath()
      .map(node => (node as { daylightEvent?: ProcessedEvent }).daylightEvent)
      .find(Boolean);
    if (!ev || !this._mergeSide(ev)) return;
    this._pressOrigin = { x: e.clientX, y: e.clientY };
    this._pressTimer = window.setTimeout(() => {
      this._cancelPress();
      this._suppressClick = true; // releasing the press is not a tap
      this._toggleSelected(ev);
    }, LONG_PRESS_MS);
  }

  private _onPointerMove(e: PointerEvent): void {
    if (!this._pressOrigin) return;
    const moved = Math.hypot(e.clientX - this._pressOrigin.x, e.clientY - this._pressOrigin.y);
    if (moved > LONG_PRESS_MOVE_PX) this._cancelPress();
  }

  private _cancelPress = (): void => {
    if (this._pressTimer !== undefined) window.clearTimeout(this._pressTimer);
    this._pressTimer = undefined;
    this._pressOrigin = undefined;
  };

  /** Android fires this during a long press; its menu would get in the way. */
  private _onContextMenu(e: Event): void {
    if (this._pressOrigin || this._suppressClick) e.preventDefault();
  }

  private _onClickCapture(e: Event): void {
    if (!this._suppressClick) return;
    this._suppressClick = false;
    e.stopPropagation();
  }

  private _toggleSelected(ev: ProcessedEvent): void {
    const side = this._mergeSide(ev);
    if (!side) return;
    if (this._selected.some(s => s.id === ev.id)) {
      this._selected = this._selected.filter(s => s.id !== ev.id);
      return;
    }
    // One event per calendar: picking another from the same one replaces it
    this._selected = [...this._selected.filter(s => this._mergeSide(s) !== side), ev];
    this._notice = undefined;
  }

  private async _saveRule(kind: MergeRuleKind, primary: ProcessedEvent, secondary: ProcessedEvent): Promise<void> {
    const list = this._rulesList;
    const rules = this._rules;
    if (!list || !rules) return;
    const rule: MergeRule = {
      kind,
      primary: primary.summary,
      secondary: secondary.summary,
      primaryStart: primary.start.getTime(),
      secondaryStart: secondary.start.getTime(),
    };
    const replaced = supersededBy(rule, rules);
    const expired = rules.filter(r =>
      isOnce(r.kind) && Math.max(r.primaryStart!, r.secondaryStart!) < Date.now() - RULE_KEEP_MS);
    const add = (r: MergeRule) =>
      this._hass.callService('todo', 'add_item', { item: formatRule(r) }, { entity_id: list });
    const remove = (rs: MergeRule[]) => {
      const uids = rs.flatMap(r => r.uid ?? []);
      return uids.length > 0
        ? this._hass.callService('todo', 'remove_item', { item: uids }, { entity_id: list })
        : Promise.resolve();
    };

    this._selected = [];
    this._popoverEvent = null;
    try {
      // Add first, so a failure part-way never loses the earlier choice
      await add(rule);
      await remove([...new Set([...replaced, ...expired])]);
    } catch (e) {
      console.error('daylight-calendar-card: could not save merge choice', e);
      this._showNotice("Couldn't save that. Please try again.");
      return;
    }

    const text: Record<MergeRuleKind, string> = {
      always: 'Merged. These will always merge when their times match.',
      never: 'Unmerged. These will always stay separate.',
      'merge-once': 'Merged.',
      'unmerge-once': 'Unmerged.',
    };
    this._showNotice(text[kind], async () => {
      for (const r of replaced) await add(r);
      const saved = formatRule(rule);
      await remove((this._rules ?? []).filter(r => formatRule(r) === saved));
    });
  }

  private _showNotice(text: string, undo?: () => Promise<void>): void {
    if (this._noticeTimer) window.clearTimeout(this._noticeTimer);
    this._notice = { text, undo };
    this._noticeTimer = window.setTimeout(() => { this._notice = undefined; }, NOTICE_MS);
  }

  private async _undo(): Promise<void> {
    const undo = this._notice?.undo;
    this._notice = undefined;
    try {
      await undo?.();
    } catch (e) {
      console.error('daylight-calendar-card: could not undo merge choice', e);
      this._showNotice("Couldn't undo that. Please try again.");
    }
  }

  private _onUnmerge(e: CustomEvent): void {
    const { event, kind } = e.detail as { event: ProcessedEvent; kind: MergeRuleKind };
    if (event.mergedWith) this._saveRule(kind, event, event.mergedWith);
  }

  private _renderActionBar() {
    if (this._selected.length > 0) {
      const primary = this._selected.find(ev => this._mergeSide(ev) === 'primary');
      const secondary = this._selected.find(ev => this._mergeSide(ev) === 'secondary');
      const cancel = html`<button @click=${() => { this._selected = []; }}>Cancel</button>`;

      if (!primary || !secondary) {
        const merge = this._config.merge_calendars!;
        const other = this._getCalendarName(primary ? merge.secondary : merge.primary);
        return html`
          <div class="action-bar">
            <span class="action-text"><b>${this._selected[0].summary}</b> selected. Tap its match in ${other}.</span>
            ${cancel}
          </div>
        `;
      }

      const sameDay = primary.start.toDateString() === secondary.start.toDateString();
      const sameTime = primary.start.getTime() === secondary.start.getTime()
        && primary.end.getTime() === secondary.end.getTime();
      return html`
        <div class="action-bar">
          <span class="action-text">
            <b>${primary.summary}</b> + <b>${secondary.summary}</b>
            ${!sameDay
              ? html`<small>These are on different days, so they can't be merged.</small>`
              : !sameTime
                ? html`<small>Times differ (${formatTime(primary.start)} and ${formatTime(secondary.start)}). The merged event will show ${formatTime(primary.start)}.</small>`
                : nothing}
          </span>
          ${cancel}
          ${sameDay
            ? html`<button class=${sameTime ? '' : 'main'} @click=${() => this._saveRule('merge-once', primary, secondary)}>Merge</button>`
            : nothing}
          ${sameTime
            ? html`<button class="main" @click=${() => this._saveRule('always', primary, secondary)}>Always merge</button>`
            : nothing}
        </div>
      `;
    }

    if (this._notice) {
      return html`
        <div class="action-bar" role="status">
          <span class="action-text">${this._notice.text}</span>
          ${this._notice.undo ? html`<button class="main" @click=${() => this._undo()}>Undo</button>` : nothing}
        </div>
      `;
    }
    return nothing;
  }

  private _toggleCalendar(entityId: string): void {
    // A calendar's linked calendars follow it, so one pill can switch several.
    const group = [entityId, ...(this._config.linked_calendars?.[entityId] ?? [])]
      .filter(e => this._config.entities.includes(e));
    const next = new Set(this._hiddenCalendars);
    if (next.has(entityId)) {
      group.forEach(e => next.delete(e));
    } else {
      group.forEach(e => next.add(e));
      // Don't allow hiding every calendar (keep at least one rendering events)
      if (this._config.entities.every(e => next.has(e))) return;
    }
    this._hiddenCalendars = next;
    this._applyFiltersAndProcess();
  }

  private _applyFiltersAndProcess(): void {
    const visible = this._hiddenCalendars.size > 0
      ? this._events.filter(ev => !this._hiddenCalendars.has(ev.calendarEntity))
      : this._events;
    const processed = processEvents(
      mergeCalendars([...visible], this._config.merge_calendars, this._pairHistory, this._rules),
    );
    this._processedEvents = [...processed.timedEvents, ...processed.allDayEvents];
    this._timedEvents = processed.timedEvents;
    this._allDayEvents = processed.allDayEvents;
  }

  private _getPalette(): 'daylight' | 'ha' {
    return this._config?.color_palette ?? 'daylight';
  }

  /**
   * Look up each calendar's color from the HA entity registry
   * (`options.calendar.color`, set via the color dot in HA's Calendar
   * dashboard). Requires admin privileges — if the lookup fails (e.g. a
   * non-admin kiosk user), affected calendars silently fall back to the
   * Daylight palette.
   */
  private _fetchHaColors(): Promise<void> {
    if (this._getPalette() !== 'ha') return Promise.resolve();
    if (!this._haColorsPromise) {
      this._haColorsPromise = (async () => {
        const colors: Record<string, string> = {};
        await Promise.all(this._config.entities.map(async (entityId) => {
          try {
            const entry = await this.hass.callWS<{ options?: { calendar?: { color?: string } } }>({
              type: 'config/entity_registry/get',
              entity_id: entityId,
            });
            const raw = entry?.options?.calendar?.color;
            if (raw) colors[entityId] = resolveHaColor(raw);
          } catch {
            // Fall back to the Daylight palette for this calendar.
          }
        }));
        this._haColors = colors;
      })();
    }
    return this._haColorsPromise;
  }

  /**
   * Load several weeks of the two merged calendars to learn which titles
   * belong together. If it fails, merging still works from initials and the
   * config's pair lists, and the next refresh tries again.
   */
  private async _fetchPairHistory(): Promise<void> {
    const merge = this._config.merge_calendars;
    if (!merge?.primary || !merge.secondary) {
      this._pairHistory = undefined;
      this._pairHistoryKey = '';
      return;
    }
    const key = `${merge.primary}|${merge.secondary}`;
    if (key === this._pairHistoryKey && Date.now() - this._pairHistoryAt < MERGE_HISTORY_MAX_AGE_MS) return;

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - MERGE_HISTORY_DAYS);
    const end = new Date(start);
    end.setDate(end.getDate() + MERGE_HISTORY_DAYS * 2);
    const params = encodeURI(`?start=${start.toISOString()}&end=${end.toISOString()}`);

    const load = async (entityId: string): Promise<TitledSlot[]> => {
      const events = await this.hass.callApi<CalendarEvent[]>('GET', `calendars/${entityId}${params}`);
      return events
        .filter(ev => ev.start.dateTime && ev.end.dateTime)
        .map(ev => ({
          title: ev.summary,
          start: new Date(ev.start.dateTime!).getTime(),
          end: new Date(ev.end.dateTime!).getTime(),
        }));
    };

    try {
      const [primary, secondary] = await Promise.all([load(merge.primary), load(merge.secondary)]);
      this._pairHistory = learnPairs(primary, secondary);
      this._pairHistoryKey = key;
      this._pairHistoryAt = Date.now();
    } catch (e) {
      console.warn('daylight-calendar-card: could not load history for merging calendars', e);
      if (key !== this._pairHistoryKey) this._pairHistory = undefined;
    }
  }

  private _getCalendarName(entityId: string): string {
    const entity = this.hass?.states[entityId];
    const friendlyName = entity?.attributes?.friendly_name as string | undefined;
    return friendlyName ?? entityId.replace('calendar.', '');
  }

  private _getAvatar(entityId: string, color: string): CalendarAvatar {
    const name = this._getCalendarName(entityId);
    const initial = name.charAt(0).toUpperCase();
    const avatar: CalendarAvatar = { initial, color };

    // Check for mapped person entity
    const personId = this._config?.calendar_persons?.[entityId];
    if (personId) {
      const person = this.hass?.states[personId];
      const pic = person?.attributes?.entity_picture as string | undefined;
      if (pic) {
        avatar.pictureUrl = pic;
      }
    }

    return avatar;
  }

  private _shouldShowLegend(): boolean {
    const cfg = this._config.show_legend;
    if (cfg === true) return true;
    if (cfg === false) return false;
    const legendCount = this._config.entities.filter(
      e => !this._config.hidden_entities?.includes(e)
    ).length;
    return legendCount >= 2;
  }

  private _onPopoverClose(): void {
    this._popoverEvent = null;
  }

  private _onMoreClick(e: CustomEvent): void {
    const { date } = e.detail as { date: Date };
    this._followingToday = isToday(date);
    this._referenceDate = date;
    this._currentView = 'agenda';
  }

  private _renderContent() {
    if (this._currentView === 'month') {
      return html`
        <daylight-month-grid
          .events=${this._processedEvents}
          .referenceDate=${this._referenceDate}
          .selectedIds=${this._selected.map(ev => ev.id)}
          @tile-click=${this._onTileClick}
          @more-click=${this._onMoreClick}
        ></daylight-month-grid>
      `;
    }

    if (this._currentView === 'agenda') {
      return html`
        <daylight-agenda-view
          .events=${this._processedEvents}
          .referenceDate=${this._referenceDate}
          .days=${this._getAgendaDays()}
          .selectedIds=${this._selected.map(ev => ev.id)}
          @tile-click=${this._onTileClick}
        ></daylight-agenda-view>
      `;
    }

    return html`
      <daylight-time-grid
        .events=${this._timedEvents}
        .allDayEvents=${this._config.show_all_day !== false ? this._allDayEvents : []}
        .allTimedEvents=${this._events.filter(e => !e.isAllDay)}
        .dayCount=${this._getMultiDayCount()}
        .referenceDate=${this._referenceDate}
        .refreshCount=${this._refreshCount}
        .selectedIds=${this._selected.map(ev => ev.id)}
        .showCurrentTime=${this._config.show_current_time !== false}
        .gridHeight=${this._config.grid_height ?? 500}
        .pixelsPerHour=${this._config.pixels_per_hour ?? 60}
        .hourStart=${this._config.hour_start}
        .hourEnd=${this._config.hour_end}
        @tile-click=${this._onTileClick}
      ></daylight-time-grid>
    `;
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this._hass && this._config) this._subscribeRules();
    if (this._hass && this._config && !this._hasFetched) {
      this._fetchEvents();
    }
    this._startRefreshTimer();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stopRefreshTimer();
    this._cancelPress();
    this._unsubscribeRules();
  }

  /**
   * Periodically reload events so new/changed events appear without a
   * manual dashboard refresh, and so the view advances to the next day
   * (when not manually navigated away from "today") without a reload.
   */
  private _startRefreshTimer(): void {
    this._stopRefreshTimer();
    const minutes = this._config?.refresh_interval ?? 5;
    if (!minutes || minutes <= 0) return;
    this._refreshTimer = window.setInterval(() => this._onRefreshTick(), minutes * 60 * 1000);
  }

  private _stopRefreshTimer(): void {
    if (this._refreshTimer !== undefined) {
      window.clearInterval(this._refreshTimer);
      this._refreshTimer = undefined;
    }
  }

  private _onRefreshTick(): void {
    if (this._followingToday && !isToday(this._referenceDate)) {
      // updated() will pick up the referenceDate change and re-fetch events.
      this._referenceDate = new Date();
      return;
    }
    this._fetchEvents().then(() => { this._refreshCount++; });
  }

  protected render() {
    if (!this._config || !this._hass) return nothing;

    // Failsafe: if we have hass + config but never fetched, kick it off
    if (!this._hasFetched && !this._loading) {
      this._hasFetched = true;
      this._fetchEvents();
    }

    const enabledViews = this._getEnabledViews();

    return html`
      <ha-card style="--daylight-accent: ${this._getPalette() === 'daylight' ? DAYLIGHT_ACCENT : 'var(--primary-color, #03a9f4)'}; --daylight-font-scale: ${this._config.font_scale ?? 1};">
        <div class="header">
          <div class="header-nav">
            <button @click=${() => this._navigate(-1)}>&lsaquo;</button>
            <button @click=${() => this._goToday()}>Today</button>
            <button @click=${() => this._navigate(1)}>&rsaquo;</button>
          </div>
          <div class="header-title">${this._formatHeaderDate()}</div>
          ${enabledViews.length > 1 ? html`
            <div class="view-toggle" role="tablist">
              ${enabledViews.map(
                v => html`
                  <button
                    class=${v === this._currentView ? 'active' : ''}
                    @click=${() => this._setView(v)}
                  >
                    ${this._getViewLabel(v)}
                  </button>
                `,
              )}
            </div>
          ` : nothing}
        </div>
        ${this._shouldShowLegend() ? html`<div class="legend">
          ${this._config.entities
            .filter(entityId => !this._config.hidden_entities?.includes(entityId))
            .map((entityId) => {
              const index = this._config.entities.indexOf(entityId);
              const hidden = this._hiddenCalendars.has(entityId);
              const color = getCalendarColor(entityId, index, this._getPalette(), this._haColors);
              return html`
                <button
                  class="legend-item ${hidden ? 'hidden' : ''}"
                  @click=${() => this._toggleCalendar(entityId)}
                >
                  <span
                    class="legend-dot"
                    style="background: ${hidden ? 'transparent' : color}; border: 2px solid ${color};"
                  ></span>
                  ${this._getCalendarName(entityId)}
                </button>
              `;
            })}
          ${this._showHiddenInLegend
            ? (this._config.hidden_entities ?? []).map((entityId) => {
                const index = this._config.entities.indexOf(entityId);
                const runtimeHidden = this._hiddenCalendars.has(entityId);
                const color = getCalendarColor(entityId, index, this._getPalette(), this._haColors);
                return html`
                  <button
                    class="legend-item config-hidden ${runtimeHidden ? 'hidden' : ''}"
                    @click=${() => this._toggleCalendar(entityId)}
                  >
                    <span
                      class="legend-dot"
                      style="background: ${runtimeHidden ? 'transparent' : color}; border: 2px solid ${color};"
                    ></span>
                    ${this._getCalendarName(entityId)}
                  </button>
                `;
              })
            : nothing}
          ${(this._config.hidden_entities?.length ?? 0) > 0 ? html`
            <button
              class="legend-overflow-pill ${this._showHiddenInLegend ? 'active' : ''}"
              @click=${() => { this._showHiddenInLegend = !this._showHiddenInLegend; }}
            >
              <ha-icon icon="mdi:filter-variant"></ha-icon>
              +${this._config.hidden_entities?.length}
            </button>
          ` : nothing}
        </div>` : nothing}
        <div
          class="content"
          @pointerdown=${this._onPointerDown}
          @pointermove=${this._onPointerMove}
          @pointerup=${this._cancelPress}
          @pointercancel=${this._cancelPress}
          @pointerleave=${this._cancelPress}
          @contextmenu=${this._onContextMenu}
          @click=${{ handleEvent: (e: Event) => this._onClickCapture(e), capture: true }}
        >
          ${this._error
            ? html`<div class="placeholder" style="color: var(--error-color, #db4437);">${this._error}</div>`
            : this._loading
              ? html`<div class="placeholder">Loading...</div>`
              : this._renderContent()}
        </div>
        ${!this._error && !this._loading && this._failedCalendars.length > 0
          ? html`<div class="load-notice">
              Couldn't update ${this._failedCalendars.map(id => this._getCalendarName(id)).join(', ')}
            </div>`
          : nothing}
        ${this._renderActionBar()}
        <daylight-detail-popover
          .event=${this._popoverEvent}
          .canUnmerge=${this._rules !== undefined}
          @unmerge=${this._onUnmerge}
          @popover-close=${this._onPopoverClose}
        ></daylight-detail-popover>
      </ha-card>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'daylight-calendar-card': DaylightCalendarCard;
  }
}
