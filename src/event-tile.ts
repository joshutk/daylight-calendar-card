import { LitElement, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { eventTileStyles } from './styles/event-tile.styles';
import type { ProcessedEvent } from './types';
import { pastelBackground, stripeBackground } from './colors';
import { ICON_MERGED } from './icons';

function hour12(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  const hr = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return m === 0 ? `${hr}` : `${hr}:${String(m).padStart(2, '0')}`;
}

function period(date: Date): string {
  return date.getHours() < 12 ? 'a.m.' : 'p.m.';
}

function shortTimeRange(start: Date, end: Date): string {
  const samePeriod = period(start) === period(end);
  if (samePeriod) {
    return `${hour12(start)}\u2013${hour12(end)} ${period(end)}`;
  }
  return `${hour12(start)} ${period(start)}\u2013${hour12(end)} ${period(end)}`;
}

@customElement('daylight-event-tile')
export class DaylightEventTile extends LitElement {
  static styles = eventTileStyles;

  @property({ attribute: false }) event!: ProcessedEvent;
  @property({ type: Boolean, reflect: true }) compact = false;
  @property({ type: Boolean, reflect: true }) selected = false;

  private _onClick(): void {
    this.dispatchEvent(
      new CustomEvent('tile-click', {
        bubbles: true,
        composed: true,
        detail: this.event,
      }),
    );
  }

  private _getBackground(): string {
    const { sharedColors, color } = this.event;
    if (sharedColors && sharedColors.length >= 2) {
      return stripeBackground(sharedColors);
    }
    return pastelBackground(color);
  }

  /** Render color dots for shared events */
  private _renderCalendarDots() {
    const { sharedColors } = this.event;
    if (!sharedColors || sharedColors.length < 2) return '';
    return html`
      <div class="calendar-dots">
        ${sharedColors.map(c => html`<span class="cal-dot" style="background:${c};"></span>`)}
      </div>
    `;
  }

  protected render() {
    const bg = this._getBackground();
    const mergedIcon = this.event.mergedWith ? ICON_MERGED : '';

    return html`
      <div
        class="tile"
        style="background: ${bg}; --tile-color: ${this.event.color};"
        @click=${this._onClick}
      >
        ${this.compact
          ? html`
              <div class="compact-row">
                <div class="compact-text">
                  <span class="title">${this.event.summary}</span>
                  <span class="compact-time">${shortTimeRange(this.event.start, this.event.end)}</span>
                </div>
                ${mergedIcon}
              </div>
            `
          : html`
              <div class="title-row">
                <div class="title">${this.event.summary}</div>
                ${mergedIcon}
              </div>
              <div class="time">
                ${shortTimeRange(this.event.start, this.event.end)}
              </div>
              ${this._renderCalendarDots()}
            `}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'daylight-event-tile': DaylightEventTile;
  }
}
