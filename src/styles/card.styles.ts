import { css } from 'lit';

export const cardStyles = css`
  :host {
    display: block;
  }

  ha-card {
    padding: 16px;
    overflow: hidden;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
  }

  .header-title {
    font-size: calc(1.15em * var(--daylight-font-scale, 1));
    font-weight: 500;
    color: var(--primary-text-color);
    flex: 1;
    min-width: 0;
    text-align: center;
  }

  .header-nav {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .header-nav button {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px 10px;
    border-radius: 20px;
    color: var(--primary-text-color);
    font-size: calc(0.95em * var(--daylight-font-scale, 1));
  }

  .header-nav button:hover {
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.05));
  }

  .view-toggle {
    display: flex;
    gap: 2px;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.05));
    border-radius: 20px;
    padding: 2px;
    flex-shrink: 0;
  }

  .view-toggle button {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: calc(0.85em * var(--daylight-font-scale, 1));
    color: var(--secondary-text-color);
    transition: background 0.15s, color 0.15s;
  }

  .view-toggle button.active {
    background: color-mix(in srgb, var(--primary-text-color, #212121) 14%, var(--ha-card-background, var(--card-background-color, #fff)));
    color: var(--primary-text-color);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
    padding: 0 2px;
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 14px;
    border-radius: 20px;
    border: none;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.04));
    font-size: calc(0.9em * var(--daylight-font-scale, 1));
    font-weight: 500;
    color: var(--primary-text-color);
    white-space: nowrap;
    cursor: pointer;
    transition: opacity 0.2s, background 0.15s;
    font-family: inherit;
  }

  .legend-item:hover {
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.08));
  }

  .legend-item.hidden {
    opacity: 0.45;
  }

  .legend-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
    box-sizing: border-box;
    transition: background 0.2s, transform 0.2s;
  }

  .legend-item.hidden .legend-dot {
    transform: scale(0.7);
  }

  .legend-item.config-hidden {
    border: 1px dashed var(--divider-color, rgba(0, 0, 0, 0.12));
  }

  .legend-overflow-pill {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-left: auto;
    padding: 5px 12px 5px 8px;
    border-radius: 20px;
    border: none;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.04));
    color: var(--secondary-text-color);
    font-size: calc(0.85em * var(--daylight-font-scale, 1));
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
    font-family: inherit;
  }

  .legend-overflow-pill:hover {
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.08));
    color: var(--primary-text-color);
  }

  .legend-overflow-pill.active {
    background: var(--daylight-accent, var(--primary-color, #03a9f4));
    color: #fff;
  }

  .legend-overflow-pill ha-icon {
    --mdc-icon-size: calc(16px * var(--daylight-font-scale, 1));
  }

  .content {
    min-height: 200px;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    color: var(--primary-text-color);
    position: relative;
  }

  .action-bar {
    position: fixed;
    left: 50%;
    bottom: calc(20px + env(safe-area-inset-bottom, 0px));
    transform: translateX(-50%);
    z-index: 900;
    box-sizing: border-box;
    width: max-content;
    max-width: min(860px, 94vw);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    padding: 14px 18px;
    border-radius: 18px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.25), 0 2px 8px rgba(0, 0, 0, 0.1);
    font-size: calc(0.95em * var(--daylight-font-scale, 1));
  }

  .action-text {
    margin-right: auto;
    padding-right: 12px;
  }

  .action-text small {
    display: block;
    margin-top: 2px;
    color: var(--secondary-text-color);
  }

  .action-bar button {
    font: inherit;
    font-weight: 500;
    padding: 10px 16px;
    border: none;
    border-radius: 20px;
    cursor: pointer;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.05));
    color: var(--primary-text-color);
  }

  .action-bar button.main {
    background: var(--primary-color, #03a9f4);
    color: var(--text-primary-color, #fff);
  }

  .load-notice {
    margin-top: 8px;
    font-size: calc(0.8em * var(--daylight-font-scale, 1));
    color: var(--secondary-text-color);
  }

  .placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 200px;
    color: var(--secondary-text-color);
    font-style: italic;
  }

  /* --- height limit (grid_height) --- */

  ha-card.capped {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }

  .capped > * {
    flex-shrink: 0;
  }

  .capped > .content {
    flex: 0 1 auto;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }

  /* --- mobile layout --- */

  ha-card.mobile {
    padding: 12px;
  }

  .mobile .content {
    min-height: 120px;
    touch-action: pan-y; /* sideways swipes change the day */
  }

  .mobile.capped .content {
    min-height: 0;
  }

  .mobile-header {
    display: flex;
    align-items: center;
    gap: 2px;
    margin-bottom: 8px;
  }

  .mobile-title {
    flex: 1;
    min-width: 0;
    padding-left: 4px;
  }

  .mobile-title-main {
    font-size: calc(1.4em * var(--daylight-font-scale, 1));
    font-weight: 600;
    line-height: 1.2;
    color: var(--primary-text-color);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mobile-title-sub {
    font-size: calc(0.9em * var(--daylight-font-scale, 1));
    color: var(--secondary-text-color);
  }

  .mobile-header button {
    flex-shrink: 0;
    height: 40px;
    border: none;
    border-radius: 20px;
    background: none;
    color: var(--primary-text-color);
    font: inherit;
    cursor: pointer;
  }

  .mobile-header .step {
    width: 40px;
    padding: 0;
  }

  .mobile-header .today-button {
    padding: 0 14px;
    font-size: calc(0.9em * var(--daylight-font-scale, 1));
    font-weight: 500;
    background: var(--secondary-background-color, rgba(0, 0, 0, 0.05));
  }

  .mobile-bar {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    margin-bottom: 8px;
  }

  .mobile-bar .legend {
    flex: 1;
    min-width: 0;
    flex-wrap: nowrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .mobile-bar .legend::-webkit-scrollbar {
    display: none;
  }

  .mobile-bar .legend-item {
    flex-shrink: 0;
    padding: 8px 12px;
  }

  .mobile-bar .legend-overflow-pill {
    flex-shrink: 0;
    margin-left: 0;
    padding: 8px 10px 8px 8px;
  }

  .mobile-bar .view-toggle {
    width: auto;
  }

  .mobile-bar .view-toggle button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 34px;
    padding: 0;
  }

  .mobile-bar .view-toggle ha-icon {
    --mdc-icon-size: 20px;
  }

  @media (max-width: 460px) {
    .header-nav {
      order: 1;
    }

    .header-title {
      order: 2;
      flex: 1;
      text-align: center;
    }

    .view-toggle {
      order: 3;
      width: 100%;
      justify-content: center;
    }
  }
`;
