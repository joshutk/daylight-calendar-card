import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant, DaylightCardConfig, MergeCalendarsConfig } from './types';

@customElement('daylight-calendar-card-editor')
export class DaylightCalendarCardEditor extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @state() private _config!: DaylightCardConfig;

  static styles = css`
    :host {
      display: block;
    }

    .card-config {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 16px 0;
    }

    ha-selector {
      width: 100%;
    }

    ha-expansion-panel {
      margin-top: 4px;
    }

    .panel-content {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 12px 4px;
    }
  `;

  setConfig(config: DaylightCardConfig): void {
    this._config = { ...config };
  }

  private _valueChanged(ev: CustomEvent): void {
    if (!this._config) return;
    const target = ev.target as HTMLElement & { configKey: string };
    const key = target.configKey;
    if (!key) return;
    const value = ev.detail.value;

    // Remove key if value is undefined/default to keep config clean
    const newConfig = { ...this._config, [key]: value };
    this._config = newConfig;
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: newConfig },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _mergeChanged(key: keyof MergeCalendarsConfig, ev: CustomEvent): void {
    ev.stopPropagation();
    if (!this._config) return;
    const value = ev.detail.value;
    const merge: Partial<MergeCalendarsConfig> = { ...this._config.merge_calendars };
    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
      delete merge[key];
    } else {
      (merge as Record<string, unknown>)[key] = value;
    }

    const newConfig = { ...this._config };
    if (Object.keys(merge).length > 0) {
      newConfig.merge_calendars = merge as MergeCalendarsConfig;
    } else {
      delete newConfig.merge_calendars;
    }
    this._config = newConfig;
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: newConfig },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected render() {
    if (!this._config || !this.hass) return nothing;

    return html`
      <div class="card-config">

        <!-- Calendars -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Calendar Entities'}
          .selector=${{ entity: { multiple: true, domain: 'calendar' } }}
          .value=${this._config.entities}
          .configKey=${'entities'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Color Palette -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Color Palette'}
          .helper=${'"Home Assistant" uses each calendar\'s color from Settings → the Calendar dashboard\'s color picker. Requires an admin account.'}
          .selector=${{ select: { options: [
            { value: 'daylight', label: 'Daylight (coral, sage, sky...)' },
            { value: 'ha',       label: 'Home Assistant (calendar colors)' },
          ]}}}
          .value=${this._config.color_palette ?? 'daylight'}
          .configKey=${'color_palette'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Default View -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Default View'}
          .selector=${{ select: { options: [
            { value: 'agenda',   label: 'Agenda' },
            { value: 'multiday', label: 'Multi-Day' },
            { value: 'month',    label: 'Month' },
          ]}}}
          .value=${this._config.default_view ?? 'agenda'}
          .configKey=${'default_view'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Enabled Views -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Enabled Views'}
          .selector=${{ select: { multiple: true, options: [
            { value: 'agenda',   label: 'Agenda' },
            { value: 'multiday', label: 'Multi-Day' },
            { value: 'month',    label: 'Month' },
          ]}}}
          .value=${this._config.enabled_views ?? ['agenda', 'multiday', 'month']}
          .configKey=${'enabled_views'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Agenda Days -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Agenda Days'}
          .selector=${{ number: { min: 1, max: 30, step: 1, mode: 'box' } }}
          .value=${this._config.agenda_days ?? 7}
          .configKey=${'agenda_days'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Multi-Day Column Count -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Multi-Day Columns'}
          .selector=${{ number: { min: 1, max: 7, step: 1, mode: 'box' } }}
          .value=${this._config.multi_day_count ?? 5}
          .configKey=${'multi_day_count'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Show Legend -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Show Calendar Legend'}
          .selector=${{ boolean: {} }}
          .value=${this._config.show_legend !== false}
          .configKey=${'show_legend'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Font Scale -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Font Scale'}
          .helper=${'Adjust text size across the card (1.0 = default, 1.3 = wall dashboard)'}
          .selector=${{ number: { min: 0.8, max: 2.0, step: 0.1, mode: 'slider' } }}
          .value=${this._config.font_scale ?? 1}
          .configKey=${'font_scale'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Show All-Day Events -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Show All-Day Events'}
          .selector=${{ boolean: {} }}
          .value=${this._config.show_all_day !== false}
          .configKey=${'show_all_day'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Show Current Time Indicator -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Show Current Time Indicator'}
          .selector=${{ boolean: {} }}
          .value=${this._config.show_current_time !== false}
          .configKey=${'show_current_time'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Refresh Interval -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Refresh Interval (minutes)'}
          .helper=${'Reload events and advance to the next day automatically. 0 disables.'}
          .selector=${{ number: { min: 0, max: 60, step: 1, mode: 'box' } }}
          .value=${this._config.refresh_interval ?? 5}
          .configKey=${'refresh_interval'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Merge Duplicate Appointments -->
        <ha-expansion-panel .header=${'Merge Duplicate Appointments'} .outlined=${true}>
          <div class="panel-content">
            <ha-selector
              .hass=${this.hass}
              .label=${'Main Calendar'}
              .helper=${'Its event names are the ones shown on merged events.'}
              .selector=${{ entity: { domain: 'calendar' } }}
              .value=${this._config.merge_calendars?.primary}
              .required=${false}
              @value-changed=${(e: CustomEvent) => this._mergeChanged('primary', e)}
            ></ha-selector>
            <ha-selector
              .hass=${this.hass}
              .label=${'Calendar to Merge In'}
              .selector=${{ entity: { domain: 'calendar' } }}
              .value=${this._config.merge_calendars?.secondary}
              .required=${false}
              @value-changed=${(e: CustomEvent) => this._mergeChanged('secondary', e)}
            ></ha-selector>
            <ha-selector
              .hass=${this.hass}
              .label=${'Saved Choices List'}
              .helper=${'A to-do list, used only for this, that stores choices made from the calendar. Needed for long-press merging and the unmerge buttons.'}
              .selector=${{ entity: { domain: 'todo' } }}
              .value=${this._config.merge_calendars?.rules_list}
              .required=${false}
              @value-changed=${(e: CustomEvent) => this._mergeChanged('rules_list', e)}
            ></ha-selector>
            <ha-selector
              .hass=${this.hass}
              .label=${'Always Merge'}
              .helper=${'Main name = other name, e.g. Beth = E.S. The times must still match.'}
              .selector=${{ text: { multiple: true } }}
              .value=${this._config.merge_calendars?.always ?? []}
              .required=${false}
              @value-changed=${(e: CustomEvent) => this._mergeChanged('always', e)}
            ></ha-selector>
            <ha-selector
              .hass=${this.hass}
              .label=${'Never Merge'}
              .helper=${'Same format, for pairs the card gets wrong.'}
              .selector=${{ text: { multiple: true } }}
              .value=${this._config.merge_calendars?.never ?? []}
              .required=${false}
              @value-changed=${(e: CustomEvent) => this._mergeChanged('never', e)}
            ></ha-selector>
          </div>
        </ha-expansion-panel>

        <!-- Advanced Section -->
        <ha-expansion-panel .header=${'Advanced'} .outlined=${true}>
          <div class="panel-content">

            <!-- Hidden Entities -->
            <ha-selector
              .hass=${this.hass}
              .label=${'Hidden Calendars'}
              .helper=${'Calendars to exclude from display. Keep them in Calendar Entities above for easy re-enabling.'}
              .selector=${{ entity: { multiple: true, domain: 'calendar' } }}
              .value=${this._config.hidden_entities ?? []}
              .configKey=${'hidden_entities'}
              @value-changed=${this._valueChanged}
            ></ha-selector>

            <!-- Grid Height -->
            <ha-selector
              .hass=${this.hass}
              .label=${'Grid Height (px)'}
              .selector=${{ number: { min: 200, max: 1200, step: 50, mode: 'box' } }}
              .value=${this._config.grid_height ?? 500}
              .configKey=${'grid_height'}
              @value-changed=${this._valueChanged}
            ></ha-selector>

            <!-- Pixels Per Hour -->
            <ha-selector
              .hass=${this.hass}
              .label=${'Pixels Per Hour'}
              .selector=${{ number: { min: 40, max: 120, step: 5, mode: 'slider' } }}
              .value=${this._config.pixels_per_hour ?? 60}
              .configKey=${'pixels_per_hour'}
              @value-changed=${this._valueChanged}
            ></ha-selector>

            <!-- Hour Start -->
            <ha-selector
              .hass=${this.hass}
              .label=${'Hour Start (fixed)'}
              .helper=${'Override auto-range. Leave empty for auto.'}
              .selector=${{ number: { min: 0, max: 23, step: 1, mode: 'box' } }}
              .value=${this._config.hour_start}
              .configKey=${'hour_start'}
              @value-changed=${this._valueChanged}
            ></ha-selector>

            <!-- Hour End -->
            <ha-selector
              .hass=${this.hass}
              .label=${'Hour End (fixed)'}
              .helper=${'Override auto-range. Leave empty for auto.'}
              .selector=${{ number: { min: 1, max: 24, step: 1, mode: 'box' } }}
              .value=${this._config.hour_end}
              .configKey=${'hour_end'}
              @value-changed=${this._valueChanged}
            ></ha-selector>

          </div>
        </ha-expansion-panel>

      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'daylight-calendar-card-editor': DaylightCalendarCardEditor;
  }
}
