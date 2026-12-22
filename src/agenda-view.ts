import { LitElement, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { agendaViewStyles } from './styles/agenda-view.styles';
import type { ProcessedEvent } from './types';
import { pastelBackground, stripeBackground } from './colors';
import { ICON_MERGED } from './icons';
import { isToday, formatTimeRange, formatDayHeader } from './utils';

interface DaySection {
  date: Date;
  label: string;
  isToday: boolean;
  allDay: ProcessedEvent[];
  timed: ProcessedEvent[];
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
        class="agenda-event ${this.selectedIds.includes(ev.id) ? 'selected' : ''} ${this.single && ev.end.getTime() <= Date.now() ? 'done' : ''}"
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

  protected render() {
    const sections = this._buildSections();
    const hasAnyEvents = sections.some(s => s.allDay.length > 0 || s.timed.length > 0);

    if (!hasAnyEvents) {
      return html`<div class="no-events">${this.single ? 'No events' : 'No upcoming events'}</div>`;
    }

    return html`
      <div class="agenda-container">
        ${repeat(sections, s => s.date.toISOString(), section => html`
          <div class="day-section ${section.isToday ? 'today' : ''}">
            ${this.single ? nothing : html`
              <div class="day-header">
                <span class="day-label ${section.isToday ? 'today' : ''}">${section.label}</span>
              </div>
            `}
            ${section.allDay.length > 0 || section.timed.length > 0
              ? html`
                <div class="day-events">
                  ${repeat(section.allDay, ev => ev.id, ev => {
                    const chipBg = ev.sharedColors && ev.sharedColors.length >= 2
                      ? stripeBackground(ev.sharedColors)
                      : pastelBackground(ev.color);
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
                  })}
                  ${repeat(section.timed, ev => ev.id, ev => this._renderEvent(ev))}
                </div>
              `
              : html`<div class="day-empty">No events</div>`}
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
