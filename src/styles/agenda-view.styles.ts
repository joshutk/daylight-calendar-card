import { css } from 'lit';

export const agendaViewStyles = css`
  :host {
    display: block;
    --rail: calc(46px * var(--daylight-font-scale, 1));
    --names-height: calc(28px * var(--daylight-font-scale, 1));
  }

  .agenda-container {
    display: flex;
    flex-direction: column;
  }

  .day-section {
    display: grid;
    grid-template-columns: var(--rail) minmax(0, 1fr);
    border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  }

  .day-section:last-child {
    border-bottom: none;
  }

  /* The date sits beside the day's events, so it doesn't take a row of its own */
  .day-rail {
    display: flex;
    flex-direction: column;
    align-items: center;
    align-self: start;
    padding: 8px 0;
    position: sticky;
    top: 0;
    color: var(--primary-text-color);
  }

  .with-columns .day-rail {
    top: var(--names-height);
  }

  .rail-weekday {
    font-size: calc(0.75em * var(--daylight-font-scale, 1));
    font-weight: 500;
    line-height: 1.2;
    color: var(--secondary-text-color);
  }

  .rail-date {
    font-size: calc(1.35em * var(--daylight-font-scale, 1));
    font-weight: 600;
    line-height: 1.2;
  }

  .today .rail-weekday,
  .today .rail-date {
    color: var(--daylight-accent, #03a9f4);
  }

  .day-body {
    min-width: 0;
    padding: 4px 0;
  }

  .day-events {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .day-empty {
    padding: 12px 10px;
    font-size: calc(0.9em * var(--daylight-font-scale, 1));
    color: var(--secondary-text-color);
    font-style: italic;
  }

  .agenda-event {
    display: flex;
    align-items: stretch;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.15s;
  }

  .agenda-event.selected {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: -2px;
  }

  .agenda-event:hover {
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.04));
  }

  .event-color-bar {
    width: 5px;
    border-radius: 2.5px;
    flex-shrink: 0;
  }

  .event-color-stack {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 5px;
    flex-shrink: 0;
  }

  .color-segment {
    flex: 1;
    min-height: 6px;
    width: 5px;
    border-radius: 2.5px;
  }

  .event-content {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    flex: 1;
  }

  .event-title {
    font-size: calc(0.95em * var(--daylight-font-scale, 1));
    font-weight: 500;
    color: var(--primary-text-color);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .event-time {
    font-size: calc(0.85em * var(--daylight-font-scale, 1));
    color: var(--secondary-text-color);
  }

  .agenda-event.all-day {
    padding: 0;
  }

  .event-chip {
    padding: 6px 12px;
    border-radius: 8px;
    font-size: calc(0.9em * var(--daylight-font-scale, 1));
    font-weight: 500;
    color: var(--primary-text-color);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    width: 100%;
  }

  .name-chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 4px;
    max-width: 50%;
    flex-shrink: 0;
  }

  .name-chip {
    padding: 2px 8px;
    border-radius: 10px;
    font-size: calc(0.75em * var(--daylight-font-scale, 1));
    font-weight: 500;
    color: var(--primary-text-color);
    white-space: nowrap;
  }

  .merged-icon {
    width: calc(16px * var(--daylight-font-scale, 1));
    height: calc(16px * var(--daylight-font-scale, 1));
    flex-shrink: 0;
    margin-left: auto;
    color: var(--secondary-text-color);
  }

  :host([single]) .day-section {
    grid-template-columns: minmax(0, 1fr);
  }

  :host([single]) .day-events {
    gap: 6px;
    padding: 4px 0;
  }

  :host([single]) .agenda-event:not(.all-day) {
    padding: 10px 8px;
  }

  :host([single]) .event-title {
    font-size: calc(1.1em * var(--daylight-font-scale, 1));
    white-space: normal;
    overflow-wrap: anywhere;
  }

  :host([single]) .event-time {
    font-size: calc(0.95em * var(--daylight-font-scale, 1));
  }

  :host([single]) .event-chip {
    padding: 9px 12px;
    font-size: calc(1em * var(--daylight-font-scale, 1));
    box-sizing: border-box;
  }

  .agenda-event.done {
    opacity: 0.45;
  }

  .agenda-event.menu-event {
    gap: 6px;
    padding: 4px 6px;
    align-items: flex-start;
  }

  .menu-event ha-icon {
    --mdc-icon-size: calc(16px * var(--daylight-font-scale, 1));
    display: flex;
    flex-shrink: 0;
    margin-top: calc(1px * var(--daylight-font-scale, 1));
    color: var(--secondary-text-color);
  }

  .menu-text {
    min-width: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    font-size: calc(0.9em * var(--daylight-font-scale, 1));
    line-height: 1.3;
  }

  .menu-title {
    margin-right: 4px;
    font-weight: 500;
    color: var(--primary-text-color);
  }

  .menu-detail {
    color: var(--secondary-text-color);
  }

  /* Side-by-side calendars */
  .column-names {
    display: flex;
    align-items: center;
    height: var(--names-height);
    padding-left: var(--rail);
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--ha-card-background, var(--card-background-color, #fff));
    border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    box-sizing: border-box;
  }

  :host([single]) .column-names {
    padding-left: 0;
  }

  .column-names .day-columns {
    flex: 1;
    min-width: 0;
  }

  .column-name {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding-left: 6px;
    font-size: calc(0.9em * var(--daylight-font-scale, 1));
    font-weight: 600;
    color: var(--primary-text-color);
  }

  .column-label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .column-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .day-strip {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-bottom: 4px;
  }

  .day-strip.rest {
    padding: 0;
  }

  .day-columns + .day-strip.rest {
    margin-top: 4px;
    padding-top: 4px;
    border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  }

  .day-columns {
    display: grid;
    gap: 8px;
  }

  .day-column {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .with-columns .event-chip {
    box-sizing: border-box;
  }

  .with-columns .day-column .agenda-event:not(.all-day) {
    gap: 8px;
    padding: 4px 6px;
  }

  .with-columns .day-column .event-title {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .with-columns .agenda-event.strip-event {
    align-items: center;
    gap: 8px;
    padding: 3px 6px;
  }

  .strip-event .event-color-bar,
  .strip-event .event-color-stack {
    align-self: stretch;
  }

  .with-columns .strip-event .event-title {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    font-size: calc(0.9em * var(--daylight-font-scale, 1));
  }

  .strip-event .event-time {
    flex-shrink: 0;
  }

  .tight {
    --rail: calc(34px * var(--daylight-font-scale, 1));
  }

  .tight .day-columns {
    gap: 4px;
  }

  .with-columns.tight .day-column .agenda-event:not(.all-day) {
    gap: 6px;
    padding: 4px 2px;
  }

  .with-columns.tight .strip-event,
  .with-columns.tight .menu-event {
    padding-left: 2px;
    padding-right: 2px;
  }

  .tight .column-name {
    padding-left: 2px;
  }

  .column-empty {
    padding: 8px 6px;
    font-size: calc(0.85em * var(--daylight-font-scale, 1));
    color: var(--secondary-text-color);
    font-style: italic;
  }

  .no-events {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 120px;
    color: var(--secondary-text-color);
    font-style: italic;
    font-size: calc(0.95em * var(--daylight-font-scale, 1));
  }
`;
