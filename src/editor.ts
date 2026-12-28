import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant, DaylightCardConfig, MergeCalendarsConfig, DailyMenuConfig } from './types';

@customElement('daylight-calendar-card-editor')
export class DaylightCalendarCardEditor extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @state() private _config!: DaylightCardConfig;
  // Calendar Order drag state
  @state() private _dragIndex: number | null = null;
  @state() private _overIndex: number | null = null;
  // Link rows being edited; a new row has no calendar yet so it can't live in the config.
  @state() private _linkRows: { leader: string; followers: string[] }[] = [];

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

    .helper {
      color: var(--secondary-text-color);
      font-size: 0.9em;
    }

    .order-row {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color, transparent);
    }

    .order-row.dragging {
      opacity: 0.4;
    }

    .order-row.over {
      border-color: var(--primary-color);
      box-shadow: 0 0 0 1px var(--primary-color);
    }

    .drag-handle {
      cursor: grab;
      color: var(--secondary-text-color);
    }

    .order-name {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .link-row {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--divider-color);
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
    const fromConfig = Object.entries(config.linked_calendars ?? {}).map(
      ([leader, followers]) => ({ leader, followers: [...followers] }),
    );
    // Keep unfinished rows when this is just our own change coming back.
    const saved = JSON.stringify(this._savedLinks(this._linkRows));
    if (saved !== JSON.stringify(Object.fromEntries(fromConfig.map(r => [r.leader, r.followers])))) {
      this._linkRows = fromConfig;
    }
  }

  private _savedLinks(rows: { leader: string; followers: string[] }[]): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    for (const r of rows) {
      if (r.leader && r.followers.length > 0) out[r.leader] = r.followers;
    }
    return out;
  }

  private _emit(newConfig: DaylightCardConfig): void {
    this._config = newConfig;
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: newConfig },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _linksChanged(rows: { leader: string; followers: string[] }[]): void {
    this._linkRows = rows;
    const links = this._savedLinks(rows);
    const newConfig = { ...this._config };
    if (Object.keys(links).length > 0) newConfig.linked_calendars = links;
    else delete newConfig.linked_calendars;
    this._emit(newConfig);
  }

  private _moveEntity(from: number, to: number): void {
    const list = [...(this._config.entities ?? [])];
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    this._emit({ ...this._config, entities: list });
  }

  private _endDrag(): void {
    this._dragIndex = null;
    this._overIndex = null;
  }

  private _personChanged(entityId: string, ev: CustomEvent): void {
    ev.stopPropagation();
    const persons = { ...(this._config.calendar_persons ?? {}) };
    const value = ev.detail.value;
    if (value) persons[entityId] = value;
    else delete persons[entityId];
    const newConfig = { ...this._config };
    if (Object.keys(persons).length > 0) newConfig.calendar_persons = persons;
    else delete newConfig.calendar_persons;
    this._emit(newConfig);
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

  private _menuChanged(key: keyof DailyMenuConfig, ev: CustomEvent): void {
    ev.stopPropagation();
    if (!this._config) return;
    const { value } = ev.detail;
    const newConfig = { ...this._config };
    if (key === 'calendar' && !value) {
      delete newConfig.daily_menu;
    } else {
      const menu = { ...this._config.daily_menu } as DailyMenuConfig;
      if (value) (menu as unknown as Record<string, unknown>)[key] = value;
      else delete menu[key];
      newConfig.daily_menu = menu;
    }
    this._emit(newConfig);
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

        <!-- Calendar Order -->
        ${(this._config.entities?.length ?? 0) > 1 ? html`
          <ha-expansion-panel .header=${'Calendar Order'} .outlined=${true}>
            <div class="panel-content">
              <div class="helper">Drag to reorder, or use the arrows. This sets the order of the legend buttons. With the Daylight palette it also sets which color each calendar gets.</div>
              ${this._config.entities.map((entityId, i) => html`
                <div
                  class="order-row ${this._dragIndex === i ? 'dragging' : ''} ${this._overIndex === i && this._dragIndex !== null && this._dragIndex !== i ? 'over' : ''}"
                  draggable="true"
                  @dragstart=${(e: DragEvent) => {
                    this._dragIndex = i;
                    if (e.dataTransfer) {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', entityId);
                    }
                  }}
                  @dragover=${(e: DragEvent) => {
                    if (this._dragIndex === null) return;
                    e.preventDefault();
                    if (this._overIndex !== i) this._overIndex = i;
                  }}
                  @drop=${(e: DragEvent) => {
                    e.preventDefault();
                    if (this._dragIndex !== null) this._moveEntity(this._dragIndex, i);
                    this._endDrag();
                  }}
                  @dragend=${() => this._endDrag()}
                >
                  <ha-icon class="drag-handle" icon="mdi:drag"></ha-icon>
                  <span class="order-name">${this.hass.states[entityId]?.attributes?.friendly_name ?? entityId}</span>
                  <ha-icon-button
                    class="move-up"
                    .label=${'Move up'}
                    .disabled=${i === 0}
                    @click=${() => this._moveEntity(i, i - 1)}
                  ><ha-icon icon="mdi:arrow-up"></ha-icon></ha-icon-button>
                  <ha-icon-button
                    class="move-down"
                    .label=${'Move down'}
                    .disabled=${i === this._config.entities.length - 1}
                    @click=${() => this._moveEntity(i, i + 1)}
                  ><ha-icon icon="mdi:arrow-down"></ha-icon></ha-icon-button>
                </div>
              `)}
            </div>
          </ha-expansion-panel>
        ` : nothing}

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

        <!-- Layout -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Layout'}
          .helper=${'Mobile has a compact header, swiping between days, and an hour grid trimmed to the day\'s events.'}
          .selector=${{ select: { options: [
            { value: 'default', label: 'Default' },
            { value: 'mobile',  label: 'Mobile' },
          ]}}}
          .value=${this._config.layout ?? 'default'}
          .configKey=${'layout'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Auto-Advance -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Advance When the Day Is Done'}
          .helper=${'Shows the next day once today\'s last event ends. Applies to every view except Month.'}
          .selector=${{ boolean: {} }}
          .value=${this._config.auto_advance === true}
          .configKey=${'auto_advance'}
          @value-changed=${this._valueChanged}
        ></ha-selector>
        ${this._config.auto_advance ? html`
          <ha-selector
            .hass=${this.hass}
            .label=${'Hour to Advance on Days Without Events'}
            .helper=${'24-hour clock: 17 is 5 PM.'}
            .selector=${{ number: { min: 0, max: 24, step: 1, mode: 'box' } }}
            .value=${this._config.empty_day_advance_hour ?? 17}
            .configKey=${'empty_day_advance_hour'}
            @value-changed=${this._valueChanged}
          ></ha-selector>
        ` : nothing}

        <!-- Default View -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Default View'}
          .selector=${{ select: { options: [
            { value: 'agenda',   label: 'Agenda' },
            { value: 'multiday', label: 'Multi-Day' },
            { value: 'list',     label: 'List (one day)' },
            { value: 'month',    label: 'Month' },
          ]}}}
          .value=${this._config.default_view ?? (this._config.layout === 'mobile' ? 'multiday' : 'agenda')}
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
            { value: 'list',     label: 'List (one day)' },
            { value: 'month',    label: 'Month' },
          ]}}}
          .value=${this._config.enabled_views ?? (this._config.layout === 'mobile' ? ['multiday', 'list'] : ['agenda', 'multiday', 'month'])}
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

        <!-- Agenda Columns -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Side-by-Side Calendars'}
          .helper=${'Pick two or more to give each its own column in the Agenda and List views. Events from other calendars are listed below the columns, all-day ones above.'}
          .selector=${{ entity: { multiple: true, domain: 'calendar', include_entities: this._config.entities } }}
          .value=${this._config.agenda_columns ?? []}
          .required=${false}
          .configKey=${'agenda_columns'}
          @value-changed=${this._valueChanged}
        ></ha-selector>

        <!-- Multi-Day Column Count -->
        <ha-selector
          .hass=${this.hass}
          .label=${'Multi-Day Columns'}
          .selector=${{ number: { min: 1, max: 7, step: 1, mode: 'box' } }}
          .value=${this._config.multi_day_count ?? (this._config.layout === 'mobile' ? 1 : 5)}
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

        <!-- Daily Menu -->
        <ha-expansion-panel .header=${'Daily Menu'} .outlined=${true}>
          <div class="panel-content">
            <div class="helper">One line per day in the Agenda and List views, from a calendar such as a school lunch menu. It doesn't need to be in Calendar Entities.</div>
            <ha-selector
              .hass=${this.hass}
              .label=${'Menu Calendar'}
              .selector=${{ entity: { domain: 'calendar' } }}
              .value=${this._config.daily_menu?.calendar}
              .required=${false}
              @value-changed=${(e: CustomEvent) => this._menuChanged('calendar', e)}
            ></ha-selector>
            ${this._config.daily_menu?.calendar ? html`
              <ha-selector
                .hass=${this.hass}
                .label=${'Detail From the Description'}
                .helper=${'The label of a line in the event description, e.g. Sides. Leave empty for just the title.'}
                .selector=${{ text: {} }}
                .value=${this._config.daily_menu.detail ?? ''}
                .required=${false}
                @value-changed=${(e: CustomEvent) => this._menuChanged('detail', e)}
              ></ha-selector>
              <ha-selector
                .hass=${this.hass}
                .label=${'Position in the Day'}
                .selector=${{ select: { mode: 'dropdown', options: [
                  { value: 'top', label: 'Top' },
                  { value: 'bottom', label: 'Bottom' },
                ]}}}
                .value=${this._config.daily_menu.position ?? 'top'}
                @value-changed=${(e: CustomEvent) => this._menuChanged('position', e)}
              ></ha-selector>
              <ha-selector
                .hass=${this.hass}
                .label=${'Icon'}
                .selector=${{ icon: {} }}
                .value=${this._config.daily_menu.icon ?? 'mdi:silverware-fork-knife'}
                .required=${false}
                @value-changed=${(e: CustomEvent) => this._menuChanged('icon', e)}
              ></ha-selector>
            ` : nothing}
          </div>
        </ha-expansion-panel>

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

        <!-- Linked Calendars -->
        <ha-expansion-panel .header=${'Linked Calendars'} .outlined=${true}>
          <div class="panel-content">
            <div class="helper">Turning a calendar off in the legend also turns off the calendars linked to it. Useful for one person's several calendars.</div>
            ${this._linkRows.map((row, i) => html`
              <div class="link-row">
                <ha-selector
                  .hass=${this.hass}
                  .label=${'Calendar in the legend'}
                  .selector=${{ entity: { domain: 'calendar', include_entities: this._config.entities } }}
                  .value=${row.leader || undefined}
                  .required=${false}
                  @value-changed=${(e: CustomEvent) => {
                    e.stopPropagation();
                    this._linksChanged(this._linkRows.map((r, j) => j === i ? { ...r, leader: e.detail.value ?? '' } : r));
                  }}
                ></ha-selector>
                <ha-selector
                  .hass=${this.hass}
                  .label=${'Also switches'}
                  .selector=${{ entity: { multiple: true, domain: 'calendar', include_entities: this._config.entities } }}
                  .value=${row.followers}
                  .required=${false}
                  @value-changed=${(e: CustomEvent) => {
                    e.stopPropagation();
                    this._linksChanged(this._linkRows.map((r, j) => j === i ? { ...r, followers: e.detail.value ?? [] } : r));
                  }}
                ></ha-selector>
                <ha-icon-button
                  .label=${'Remove link'}
                  @click=${() => this._linksChanged(this._linkRows.filter((_, j) => j !== i))}
                ><ha-icon icon="mdi:delete-outline"></ha-icon></ha-icon-button>
              </div>
            `)}
            <ha-button @click=${() => { this._linkRows = [...this._linkRows, { leader: '', followers: [] }]; }}>Add link</ha-button>
          </div>
        </ha-expansion-panel>

        <!-- Calendar Avatars -->
        <ha-expansion-panel .header=${'Calendar Avatars'} .outlined=${true}>
          <div class="panel-content">
            <div class="helper">Show a person's photo on their calendar's events. Without one, the calendar's first letter is used.</div>
            ${(this._config.entities ?? []).map(entityId => html`
              <ha-selector
                .hass=${this.hass}
                .label=${this.hass.states[entityId]?.attributes?.friendly_name ?? entityId}
                .selector=${{ entity: { domain: 'person' } }}
                .value=${this._config.calendar_persons?.[entityId]}
                .required=${false}
                @value-changed=${(e: CustomEvent) => this._personChanged(entityId, e)}
              ></ha-selector>
            `)}
          </div>
        </ha-expansion-panel>

        <!-- Advanced Section -->
        <ha-expansion-panel .header=${'Advanced'} .outlined=${true}>
          <div class="panel-content">

            <!-- Hidden Entities -->
            <ha-selector
              .hass=${this.hass}
              .label=${'Hidden Calendars'}
              .helper=${'Calendars whose events still show but that get no button in the legend. A +N button reveals them. Keep them in Calendar Entities above. To switch them with another calendar, use Linked Calendars.'}
              .selector=${{ entity: { multiple: true, domain: 'calendar' } }}
              .value=${this._config.hidden_entities ?? []}
              .configKey=${'hidden_entities'}
              @value-changed=${this._valueChanged}
            ></ha-selector>

            <!-- Grid Height -->
            <ha-selector
              .hass=${this.hass}
              .label=${'Maximum Card Height (px)'}
              .helper=${'Longer days scroll inside the card. Month view ignores it. Leave empty for no limit.'}
              .required=${false}
              .selector=${{ number: { min: 200, max: 1200, step: 50, mode: 'box' } }}
              .value=${this._config.grid_height}
              .configKey=${'grid_height'}
              @value-changed=${this._valueChanged}
            ></ha-selector>

            <!-- Pixels Per Hour -->
            <ha-selector
              .hass=${this.hass}
              .label=${'Pixels Per Hour'}
              .selector=${{ number: { min: 40, max: 120, step: 5, mode: 'slider' } }}
              .value=${this._config.pixels_per_hour ?? (this._config.layout === 'mobile' ? 52 : 60)}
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
