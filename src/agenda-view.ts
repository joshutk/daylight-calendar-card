import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { agendaViewStyles } from './styles/agenda-view.styles';
import type { AgendaColumn, DailyMenuConfig, ProcessedEvent } from './types';
import { pastelBackground, stripeBackground } from './colors';
import { ICON_MERGED } from './icons';
import { isToday, formatTimeRange, formatShortTimeRange, formatDayHeader, descriptionDetail } from './utils';

/** Narrowest useful column, before font scaling. Below this the view is one list. */
const MIN_COLUMN_WIDTH = 78;

/** Below this, columns drop some spacing to leave more room for text. */
const TIGHT_COLUMN_WIDTH = 130;

/** Width of the date beside each day, before font scaling. Matches --rail in the styles. */
const RAIL_WIDTH = 46;

interface DaySection {
  date: Date;
  label: string;
  isToday: boolean;
  allDay: ProcessedEvent[];
  timed: ProcessedEvent[];
  menu: ProcessedEvent[];
}

@customElement('daylight-agenda-view')
export class DaylightAgendaView extends LitElement {
  static styles = agendaViewStyles;

  @property({ attribute: false }) events: ProcessedEvent[] = [];
  @property({ attribute: false }) referenceDate: Date = new Date();
  @property({ type: Number }) days = 7;
  @property({ attribute: false }) selectedIds: string[] = [];
  /** One day as a plain list: larger text, finished events dimmed, no day heading. */
  @property({ type: Boolean, reflect: true }) single = false;
  /** Changes every minute, to dim events as they finish. */
  @property({ type: Number, attribute: false }) minute = 0;

  /** Calendars shown side by side. Fewer than two gives the normal single list. */
  @property({ attribute: false }) columns: AgendaColumn[] = [];
  @property({ type: Number, attribute: false }) fontScale = 1;
  @property({ attribute: false }) menu?: DailyMenuConfig;
  @property({ attribute: false }) menuEvents: ProcessedEvent[] = [];
  @state() private _width = 0;
  private _resizeObserver?: ResizeObserver;

  connectedCallback(): void {
    super.connectedCallback();
    this._resizeObserver = new ResizeObserver(entries => {
      this._width = Math.round(entries[0].contentRect.width);
    });
    this._resizeObserver.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resizeObserver?.disconnect();
  }

  private _useColumns(): boolean {
    return this.columns.length >= 2 && this._columnWidth() >= MIN_COLUMN_WIDTH * this.fontScale;
  }

  private _columnWidth(): number {
    const width = this._width - (this.single ? 0 : RAIL_WIDTH * this.fontScale);
    return width / this.columns.length;
  }

  private _buildSections(): DaySection[] {
    const ref = new Date(this.referenceDate);
    ref.setHours(0, 0, 0, 0);
    const sections: DaySection[] = [];

    for (let i = 0; i < this.days; i++) {
      const day = new Date(ref);
      day.setDate(ref.getDate() + i);
      const dayStart = new Date(day);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(day);
      dayEnd.setHours(23, 59, 59, 999);

      const dayEvents = this.events.filter(
        ev => ev.start < dayEnd && ev.end > dayStart,
      );

      const allDay = dayEvents.filter(ev => ev.isAllDay);
      const timed = dayEvents
        .filter(ev => !ev.isAllDay)
        .sort((a, b) => a.start.getTime() - b.start.getTime());

      sections.push({
        date: day,
        label: formatDayHeader(day),
        isToday: isToday(day),
        allDay,
        timed,
        menu: this.menuEvents.filter(ev => ev.start < dayEnd && ev.end > dayStart),
      });
    }

    return sections;
  }

  private _fireClick(ev: ProcessedEvent): void {
    this.dispatchEvent(
      new CustomEvent('tile-click', {
        bubbles: true,
        composed: true,
        detail: ev,
      }),
    );
  }

  private _renderColorBar(ev: ProcessedEvent) {
    const isShared = ev.sharedColors && ev.sharedColors.length >= 2;
    if (!isShared) {
      return html`<div class="event-color-bar" style="background: ${ev.color};"></div>`;
    }
    return html`
      <div class="event-color-stack">
        ${ev.sharedColors!.map(c => html`<div class="color-segment" style="background: ${c};"></div>`)}
      </div>
    `;
  }

  private _renderNameChips(ev: ProcessedEvent) {
    if (!ev.sharedCalendarNames || ev.sharedCalendarNames.length < 2) return nothing;
    return html`
      <div class="name-chips">
        ${ev.sharedCalendarNames.map((name, i) => html`
          <span class="name-chip" style="background: ${pastelBackground(ev.sharedColors![i])};">
            ${name}
          </span>
        `)}
      </div>
    `;
  }

  private _renderEvent(ev: ProcessedEvent) {
    return html`
      <div
        class="agenda-event ${this._eventClass(ev)}"
        .daylightEvent=${ev}
        @click=${() => this._fireClick(ev)}
      >
        ${this._renderColorBar(ev)}
        <div class="event-content">
          <div class="event-title">${ev.summary}</div>
          <div class="event-time">
            ${ev.isAllDay ? 'All day' : formatTimeRange(ev.start, ev.end)}
          </div>
        </div>
        ${this._renderNameChips(ev)}
        ${ev.mergedWith ? ICON_MERGED : nothing}
      </div>
    `;
  }

  private _isIn(ev: ProcessedEvent, column: AgendaColumn): boolean {
    return [ev.calendarEntity, ...(ev.sharedWith ?? []), ...(ev.mergedWith ? [ev.mergedWith.calendarEntity] : [])]
      .some(id => column.calendars.includes(id));
  }

  private _renderAllDay(ev: ProcessedEvent, color?: string) {
    const chipBg = !color && ev.sharedColors && ev.sharedColors.length >= 2
      ? stripeBackground(ev.sharedColors)
      : pastelBackground(color ?? ev.color);
    return html`
      <div
        class="agenda-event all-day"
        @click=${() => this._fireClick(ev)}
      >
        <div class="event-chip" style="background: ${chipBg};">
          ${ev.summary}
        </div>
      </div>
    `;
  }

  private _eventClass(ev: ProcessedEvent): string {
    return `${this.selectedIds.includes(ev.id) ? 'selected' : ''} ${this.single && ev.end.getTime() <= Date.now() ? 'done' : ''}`;
  }

  /** An event that belongs to no column: one line, below the columns. */
  private _renderStripEvent(ev: ProcessedEvent) {
    return html`
      <div
        class="agenda-event strip-event ${this._eventClass(ev)}"
        .daylightEvent=${ev}
        @click=${() => this._fireClick(ev)}
      >
        ${this._renderColorBar(ev)}
        <div class="event-title">${ev.summary}</div>
        <div class="event-time">${formatShortTimeRange(ev.start, ev.end)}</div>
        ${ev.mergedWith ? ICON_MERGED : nothing}
      </div>
    `;
  }

  private _renderColumnEvent(ev: ProcessedEvent, column: AgendaColumn) {
    return html`
      <div
        class="agenda-event ${this._eventClass(ev)}"
        .daylightEvent=${ev}
        @click=${() => this._fireClick(ev)}
      >
        <div class="event-color-bar" style="background: ${column.color};"></div>
        <div class="event-content">
          <div class="event-title">${ev.summary}</div>
          <div class="event-time">${formatShortTimeRange(ev.start, ev.end)}</div>
        </div>
        ${ev.mergedWith ? ICON_MERGED : nothing}
      </div>
    `;
  }

  private _renderColumnsDay(section: DaySection) {
    const all = [...section.allDay, ...section.timed];
    const others = all.filter(ev => !this.columns.some(c => this._isIn(ev, c)));
    const banners = others.filter(ev => ev.isAllDay);
    // Below the columns, so a busy day for everyone else doesn't push them off screen
    const rest = others.filter(ev => !ev.isAllDay);
    const hasColumns = others.length < all.length;
    return html`
      ${banners.length > 0 ? html`
        <div class="day-strip">
          ${repeat(banners, ev => ev.id, ev => this._renderAllDay(ev))}
        </div>
      ` : nothing}
      ${hasColumns ? html`
        <div class="day-columns" style="grid-template-columns: repeat(${this.columns.length}, minmax(0, 1fr));">
          ${repeat(this.columns, c => c.entity, column => {
            const events = all.filter(ev => this._isIn(ev, column));
            return html`
              <div class="day-column" role="group" aria-label=${column.name}>
                ${events.length > 0
                  ? repeat(events, ev => ev.id, ev => ev.isAllDay
                    ? this._renderAllDay(ev, column.color)
                    : this._renderColumnEvent(ev, column))
                  : html`<div class="column-empty">No events</div>`}
              </div>
            `;
          })}
        </div>
      ` : nothing}
      ${rest.length > 0 ? html`
        <div class="day-strip rest">
          ${repeat(rest, ev => ev.id, ev => this._renderStripEvent(ev))}
        </div>
      ` : nothing}
    `;
  }

  /** The day's menu: the dish, then its sides in lighter text. */
  private _renderMenu(section: DaySection, position: 'top' | 'bottom') {
    if (section.menu.length === 0 || (this.menu?.position ?? 'top') !== position) return nothing;
    return html`
      <div class="day-menu ${position}">
        ${repeat(section.menu, ev => ev.id, ev => {
          const detail = descriptionDetail(ev.description, this.menu?.detail);
          return html`
            <div class="agenda-event menu-event" @click=${() => this._fireClick(ev)}>
              <ha-icon icon=${this.menu?.icon || 'mdi:silverware-fork-knife'}></ha-icon>
              <div class="menu-text">
                <span class="menu-title">${ev.summary}</span>${detail ? html` <span class="menu-detail">${detail}</span>` : nothing}
              </div>
            </div>
          `;
        })}
      </div>
    `;
  }

  private _renderColumnNames() {
    return html`
      <div class="column-names">
        <div class="day-columns" style="grid-template-columns: repeat(${this.columns.length}, minmax(0, 1fr));">
          ${this.columns.map(c => html`
            <div class="column-name">
              <span class="column-dot" style="background: ${c.color};"></span>
              <span class="column-label">${c.name}</span>
            </div>
          `)}
        </div>
      </div>
    `;
  }

  protected render() {
    const columns = this._useColumns();
    const sections = this._buildSections();
    const hasAnyEvents = sections.some(s => s.allDay.length > 0 || s.timed.length > 0 || s.menu.length > 0);

    if (!hasAnyEvents) {
      return html`<div class="no-events">${this.single ? 'No events' : 'No upcoming events'}</div>`;
    }

    return html`
      <div class="agenda-container ${columns ? 'with-columns' : ''} ${columns && this._columnWidth() < TIGHT_COLUMN_WIDTH * this.fontScale ? 'tight' : ''}">
        ${columns ? this._renderColumnNames() : nothing}
        ${repeat(sections, s => s.date.toISOString(), section => html`
          <div class="day-section ${section.isToday ? 'today' : ''}">
            ${this.single ? nothing : html`
              <div class="day-rail" role="heading" aria-level="3" aria-label=${section.label}>
                <span class="rail-weekday">${section.date.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                <span class="rail-date">${section.date.getDate()}</span>
              </div>
            `}
            <div class="day-body">
            ${this._renderMenu(section, 'top')}
            ${section.allDay.length > 0 || section.timed.length > 0
              ? columns ? this._renderColumnsDay(section) : html`
                <div class="day-events">
                  ${repeat(section.allDay, ev => ev.id, ev => this._renderAllDay(ev))}
                  ${repeat(section.timed, ev => ev.id, ev => this._renderEvent(ev))}
                </div>
              `
              : section.menu.length > 0 ? nothing : html`<div class="day-empty">No events</div>`}
            ${this._renderMenu(section, 'bottom')}
            </div>
          </div>
        `)}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'daylight-agenda-view': DaylightAgendaView;
  }
}
