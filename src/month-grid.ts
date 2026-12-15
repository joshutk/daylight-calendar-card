import { LitElement, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { monthGridStyles } from './styles/month-grid.styles';
import type { ProcessedEvent } from './types';
import { pastelBackground } from './colors';
import { ICON_MERGED } from './icons';
import { isToday, getMonthGridRange } from './utils';

const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MAX_VISIBLE_CHIPS = 3;

interface DayCell {
  date: Date;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  events: ProcessedEvent[];
}

/**
 * Month-grid renderer for the Month view.
 *
 * Standard 7-column calendar grid with leading/trailing days from
 * adjacent months. Each cell shows up to 3 event chips with a
 * "+N more" overflow indicator.
 */
@customElement('daylight-month-grid')
export class DaylightMonthGrid extends LitElement {
  static styles = monthGridStyles;

  @property({ attribute: false }) events: ProcessedEvent[] = [];
  @property({ attribute: false }) referenceDate: Date = new Date();
  @property({ attribute: false }) selectedIds: string[] = [];

  // --- helpers ---

  /** Build the full grid of day cells (5 or 6 weeks). */
  private _buildGrid(): DayCell[] {
    const month = this.referenceDate.getMonth();
    const { first, totalCells } = getMonthGridRange(this.referenceDate);

    const cells: DayCell[] = [];

    for (let i = 0; i < totalCells; i++) {
      const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
      const isCurrentMonth = date.getMonth() === month;

      cells.push({
        date,
        dayNumber: date.getDate(),
        isCurrentMonth,
        isToday: isToday(date),
        events: this._eventsForDay(date),
      });
    }

    return cells;
  }

  /** Get events that overlap a given calendar day. */
  private _eventsForDay(day: Date): ProcessedEvent[] {
    const dayStart = new Date(day);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);

    return this.events
      .filter(ev => ev.start < dayEnd && ev.end > dayStart)
      .sort((a, b) => {
        // All-day events first, then by start time
        if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1;
        return a.start.getTime() - b.start.getTime();
      });
  }

  private _onChipClick(ev: ProcessedEvent): void {
    this.dispatchEvent(
      new CustomEvent('tile-click', {
        bubbles: true,
        composed: true,
        detail: ev,
      }),
    );
  }

  private _onMoreClick(cell: DayCell): void {
    this.dispatchEvent(
      new CustomEvent('more-click', {
        bubbles: true,
        composed: true,
        detail: { date: cell.date, events: cell.events },
      }),
    );
  }

  // --- rendering ---

  private _renderChip(ev: ProcessedEvent) {
    const bg = pastelBackground(ev.color);
    return html`
      <div
        class="event-chip ${this.selectedIds.includes(ev.id) ? 'selected' : ''}"
        .daylightEvent=${ev}
        style="background: ${bg}; --chip-color: ${ev.color};"
        @click=${(e: Event) => {
          e.stopPropagation();
          this._onChipClick(ev);
        }}
        title="${ev.summary}"
      >
        ${ev.mergedWith
          ? html`<span class="chip-title">${ev.summary}</span>${ICON_MERGED}`
          : ev.summary}
      </div>
    `;
  }

  private _renderDayCell(cell: DayCell) {
    const classes = [
      'day-cell',
      cell.isCurrentMonth ? '' : 'outside',
      cell.isToday ? 'today' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const visible = cell.events.slice(0, MAX_VISIBLE_CHIPS);
    const overflow = cell.events.length - MAX_VISIBLE_CHIPS;

    return html`
      <div class="${classes}">
        <span class="day-number">${cell.dayNumber}</span>
        <div class="event-chips">
          ${repeat(visible, ev => ev.id, ev => this._renderChip(ev))}
          ${overflow > 0
            ? html`
                <span
                  class="more-chip"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._onMoreClick(cell);
                  }}
                >
                  +${overflow} more
                </span>
              `
            : ''}
        </div>
      </div>
    `;
  }

  protected render() {
    const cells = this._buildGrid();

    return html`
      <div class="month-grid">
        ${DOW_LABELS.map(label => html`<div class="dow-header">${label}</div>`)}
        ${repeat(cells, cell => `${cell.date.getFullYear()}-${cell.date.getMonth()}-${cell.date.getDate()}`, cell => this._renderDayCell(cell))}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'daylight-month-grid': DaylightMonthGrid;
  }
}
