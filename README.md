# Daylight Calendar Card

A clean, modern calendar card for [Home Assistant](https://www.home-assistant.io/) with three flexible views and a visual config editor.

<!-- Replace with a hero screenshot or gif showing the card in action -->
![Daylight Calendar Card](https://via.placeholder.com/800x450?text=Hero+Screenshot+Here)

[![GitHub Release](https://img.shields.io/github/v/release/joshutk/daylight-calendar-card?style=flat-square)](https://github.com/joshutk/daylight-calendar-card/releases)
[![HACS](https://img.shields.io/badge/HACS-Custom-blue?style=flat-square)](https://github.com/hacs/integration)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

---

## Features

### Three Views

Switch between views with the in-card toggle, or set a default in config.

**Agenda** — A clean chronological list with smart day labels ("Today", "Tomorrow") and configurable range (1–30 days).

<!-- Screenshot: Agenda view -->
![Agenda View](https://via.placeholder.com/400x300?text=Agenda+View)

**Multi-Day** — Time grid with side-by-side day columns, all-day event banners, and a current-time indicator. Configurable from 1 to 7 days.

<!-- Screenshot: Multi-Day view -->
![Multi-Day View](https://via.placeholder.com/400x300?text=Multi-Day+View)

**Month** — Traditional calendar grid with event chips and "+N more" overflow.

<!-- Screenshot: Month view -->
![Month View](https://via.placeholder.com/400x300?text=Month+View)

### Visual Config Editor

Full visual editor — no YAML required. Everything about a calendar is in its own row: open it to choose how it shows (regular events, its own column, or a menu line), whether it has a legend button, and what it turns on and off with. Drag rows to reorder. Views, look and updates have their own sections below, each showing its current settings while closed.

<!-- Screenshot: Visual config editor -->
![Config Editor](https://via.placeholder.com/400x300?text=Config+Editor)

### Color Palettes

Choose between two palettes:

| Palette | Description |
|---------|-------------|
| **Daylight** (default) | A curated set of soft, readable colors — coral, sage, sky blue, lavender, peach, mint |
| **Home Assistant** | Uses each calendar's color as set in HA's Calendar dashboard (the colored dot next to each calendar). Falls back to the Daylight palette for any calendar without a color set, and requires an admin account to read — non-admin users (e.g. a kiosk user) silently fall back to Daylight. |

<!-- Screenshot: Side-by-side comparison of Daylight vs HA palette -->
![Color Palettes](https://via.placeholder.com/600x250?text=Daylight+vs+HA+Palette)

### Calendar Legend

Interactive legend lets you show/hide individual calendars with a click. Events animate smoothly in and out.

<!-- Gif: Toggling calendars on and off -->
![Calendar Toggle](https://via.placeholder.com/400x250?text=Calendar+Toggle+Gif)

#### Hidden and linked calendars

- `hidden_entities` calendars still show their events but get no legend button. A `+N` button at the end of the legend reveals them.
- `linked_calendars` makes one legend button switch several calendars. Turning off a calendar also turns off the ones linked to it, and turning it on brings them back. Linked calendars can be in `hidden_entities`, so one person's several calendars can share a single button.

### Shared Event Detection

Events that appear on multiple calendars (same UID) are automatically detected and rendered with a diagonal stripe pattern showing both calendar colors.

<!-- Screenshot: Shared event with stripe pattern -->
![Shared Events](https://via.placeholder.com/400x200?text=Shared+Event+Stripe)

### Merging Duplicate Appointments

If two calendars list the same appointments under different names, `merge_calendars` shows each match as one event, marked with an overlapping-circles icon. Tap it to see both entries side by side.

Events merge only when their start and end times are identical, and either their names start with the same letter or the same two names repeatedly share a time slot (learned from 8 weeks either side of today). Anything uncertain stays as two events. Use `always` and `never` to correct it.

To merge and unmerge from the calendar itself, create a **Local to-do** list just for this and set it as `rules_list`. Then:

- **Merge:** long-press an event, tap its match, and choose *Merge* (just that appointment) or *Always merge*. *Merge* also works when the times differ, as long as both are on the same day.
- **Unmerge:** tap a merged event and choose *Unmerge* (just that appointment) or *Never merge*.

Choices apply on every device and for every user who can edit the list. Each one is a readable list item; delete or check it off to undo it.

### Side-by-side Agenda

List two or more calendars in `agenda_columns` to give each its own column in the Agenda and List views. An event on several of them appears in each one's column, and linked calendars share their leader's column. Other calendars' all-day events go above the columns and their timed events below. Switching a calendar off in the legend removes its column. With fewer than two columns, or not enough width, the view is a single list.

### Daily Menu

`daily_menu` adds one line per day to the Agenda and List views from a calendar with one entry a day, such as a school lunch menu. The event title is the dish. `detail` names a line in the event description to show after it: with `detail: Sides`, a description line reading `Sides: Carrots, Peaches` shows as "Carrots, Peaches". Give a list, such as `detail: [Sides, Option 2]`, to show several with their labels. Set `position` to `top` or `bottom` of the day. If the calendar is also in `entities`, its legend button hides and shows the menu.

### Mobile Layout

`layout: mobile` fits the card to a phone: a compact header with icon buttons, a legend that scrolls sideways, swiping between days, and an hour grid that runs only from the day's first event to its last. The `list` view shows one day as large text with finished events dimmed.

### Auto-advance

With `auto_advance: true` the card shows tomorrow as soon as today's last event ends. A day with no events, or only all-day ones, is done at 5 PM (`empty_day_advance_hour`). Calendars turned off in the legend don't count.

It won't change days while you're using the card. **Today** takes you back and stays there until midnight, or until you've been away for 5 minutes.

### Event Detail Popover

Click any event to see full details — date, time, location, description, and which calendar it belongs to.

<!-- Screenshot: Detail popover -->
![Detail Popover](https://via.placeholder.com/300x250?text=Detail+Popover)

### Smooth Animations

Events fade and slide when switching views, toggling calendars, or navigating dates. No jarring layout jumps.

---

## Installation

### HACS (Recommended)

1. Open **HACS** in your Home Assistant instance
2. Go to **Frontend** > click the **three dots** (top right) > **Custom repositories**
3. Add `joshutk/daylight-calendar-card` with type **Dashboard**
4. Click **Download**
5. Restart Home Assistant (or hard-refresh your browser)

### Manual

1. Download `daylight-calendar-card.js` from the [latest release](https://github.com/joshutk/daylight-calendar-card/releases/latest)
2. Copy it to your `/config/www/` directory
3. Add the resource in **Settings > Dashboards > Resources**:
   - URL: `/local/daylight-calendar-card.js`
   - Type: JavaScript Module
4. Hard-refresh your browser

---

## Usage

Add the card to any dashboard:

```yaml
type: custom:daylight-calendar-card
entities:
  - calendar.personal
  - calendar.work
  - calendar.family
```

Or use the visual editor — search for "Daylight Calendar" when adding a card.

### Full Configuration

```yaml
type: custom:daylight-calendar-card

# Required
entities:
  - calendar.personal
  - calendar.work

# Views
layout: default               # default | mobile
default_view: agenda          # agenda | multiday | list | month
enabled_views:                # which views appear in the toggle
  - agenda
  - multiday
  - month

# Move on when the day is done
auto_advance: false           # show the next day once today's last event ends
empty_day_advance_hour: 17    # when a day without timed events counts as done

# Agenda view
agenda_days: 7                # 1–30, default: 7
agenda_columns:               # optional: a column each, side by side
  - calendar.sam
  - calendar.alex
daily_menu:                   # optional: a line per day, e.g. school lunch
  calendar: calendar.school_lunch
  detail: Sides               # description line to show after the title, or a list
  position: top               # top | bottom

# Multi-day view
multi_day_count: 5            # 1–7, default: 5

# Merge duplicate appointments from two calendars
merge_calendars:
  primary: calendar.practice    # its event names are shown
  secondary: calendar.billing   # folded in when an event matches
  rules_list: todo.calendar_merges  # optional: stores choices made from the calendar
  always:                       # optional: main name = other name
    - Beth = E.S.
  never:                        # optional: pairs to keep apart
    - Sam = S.T.

# Legend
hidden_entities:              # events still show; no legend button (revealed by the +N button)
  - calendar.billing
linked_calendars:             # turning off the first also turns off the listed ones
  calendar.practice:
    - calendar.billing

# Color
color_palette: daylight       # daylight | ha

# UI toggles
show_legend: true             # calendar legend bar
show_all_day: true            # all-day events in multi-day view
show_current_time: true       # "now" indicator line

# Auto-refresh
refresh_interval: 5           # minutes between event reloads / day-advance checks, 0 disables

# Advanced (time grid)
grid_height: 500              # max height of the whole card in px, omit for no limit
pixels_per_hour: 60           # vertical density (40–120)
hour_start: 7                 # fixed start hour (0–23), omit for auto
hour_end: 20                  # fixed end hour (1–24), omit for auto
```

### Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `entities` | list | **required** | Calendar entity IDs |
| `layout` | string | `default` | `mobile` for phones, see [Mobile layout](#mobile-layout) |
| `default_view` | string | `agenda` | Starting view: `agenda`, `multiday`, `list` (one day), or `month`. Mobile layout: the first enabled view |
| `enabled_views` | list | `agenda`, `multiday`, `month` | Which views to show in the toggle. Mobile layout: `multiday`, `list` |
| `auto_advance` | boolean | `false` | Show the next day once today is done, see [Auto-advance](#auto-advance) |
| `empty_day_advance_hour` | number | `17` | Hour (0–24) at which a day without timed events counts as done |
| `agenda_days` | number | `7` | Number of days in Agenda view |
| `agenda_columns` | list | none | Two or more calendars that each get a column, see [Side-by-side agenda](#side-by-side-agenda) |
| `daily_menu` | object | none | `calendar`, `detail`, `position` and `icon`, see [Daily menu](#daily-menu) |
| `multi_day_count` | number | `5` | Number of day columns in Multi-Day view. Mobile layout: `1` |
| `color_palette` | string | `daylight` | `daylight` for curated palette, `ha` for entity/theme colors |
| `show_legend` | boolean | `true` | Show the calendar legend |
| `show_all_day` | boolean | `true` | Show all-day events in Multi-Day headers |
| `show_current_time` | boolean | `true` | Show the current time indicator |
| `merge_calendars` | object | none | Merge matching events from a `primary` and `secondary` calendar, with optional `always` / `never` pair lists |
| `hidden_entities` | list | none | Calendars whose events show but that get no legend button |
| `linked_calendars` | map | none | `calendar: [other calendars]`. Toggling the first in the legend toggles the rest |
| `font_scale` | number | `1` | Text size multiplier (0.8–2.0) |
| `refresh_interval` | number | `5` | Minutes between event reloads / day-advance checks. `0` disables |
| `grid_height` | number | none | Max height of the whole card in pixels, except in Month view. Without it, the time grid alone is limited to 500 (no limit in the mobile layout) |
| `pixels_per_hour` | number | `60` | Vertical pixels per hour in the time grid. Mobile layout: `52` |
| `hour_start` | number | auto | Fixed start hour for the time grid |
| `hour_end` | number | auto | Fixed end hour for the time grid |

---

## Examples

### Minimal

```yaml
type: custom:daylight-calendar-card
entities:
  - calendar.personal
```

### Family Dashboard

```yaml
type: custom:daylight-calendar-card
entities:
  - calendar.family
  - calendar.josh
  - calendar.kaye
  - calendar.kids
default_view: agenda
agenda_days: 14
color_palette: daylight
```

### Compact Work Week

```yaml
type: custom:daylight-calendar-card
entities:
  - calendar.work
default_view: multiday
multi_day_count: 5
enabled_views:
  - multiday
  - month
grid_height: 400
pixels_per_hour: 50
hour_start: 8
hour_end: 18
show_legend: false
```

---

## Development

### Prerequisites

- Node.js 20+
- Docker (optional, for local HA testing)

### Setup

```bash
git clone https://github.com/joshutk/daylight-calendar-card.git
cd daylight-calendar-card
npm install
```

### Build

```bash
npm run build          # production build
npm run dev            # watch mode + auto-copy to Docker HA
npm run dev:live       # watch mode + SCP to homeassistant.local
npm run lint           # type-check
```

### Local HA Testing

A `docker-compose.yml` is included for a one-command local HA instance:

```bash
docker compose up -d
```

Then add the Local Calendar integration and register `/local/daylight-calendar-card.js` as a resource.

### Releasing

1. Make your changes and push to `master`
2. Tag a version: `git tag v0.2.0 && git push origin v0.2.0`
3. Create a release on GitHub from the tag
4. The CI workflow automatically builds and attaches `daylight-calendar-card.js` to the release
5. HACS picks up the new version automatically

---

## Credits

Built with [Lit](https://lit.dev/) and a lot of coffee.

## License

[MIT](LICENSE)
