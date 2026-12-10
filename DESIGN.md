---
name: Lume
description: Warm Limestone & Obsidian Ink Signal Matrix design system for Lume VPS observability dashboard.
colors:
  limestone-ground: "#eae9e4"
  paper-sheet: "#f8f8f5"
  paper-alt: "#f0efe9"
  paper-expand: "#f2f1ec"
  limestone-well: "#e5e4de"
  ink-primary: "#17191c"
  ink-secondary: "#555b66"
  ink-faint: "#7d8490"
  obsidian-ground: "#0e1014"
  obsidian-sheet: "#151820"
  obsidian-alt: "#1b1f29"
  obsidian-expand: "#11141a"
  obsidian-well: "#202531"
  obsidian-ink: "#eff2f6"
  obsidian-ink-secondary: "#97a1b0"
  obsidian-ink-faint: "#636d7d"
  harbour-teal-light: "#00848e"
  harbour-teal-dark: "#14b8c4"
  status-warn-light: "#b45309"
  status-warn-dark: "#f59e0b"
  status-bad-light: "#c81e1e"
  status-bad-dark: "#f87171"
typography:
  display:
    fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif'
    fontSize: "2.125rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif'
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
  body:
    fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif'
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif'
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0em"
rounded:
  sm: "5px"
  md: "8px"
  lg: "13px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "24px"
components:
  sheet-container:
    backgroundColor: "{colors.paper-sheet}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "0"
  segmented-rail:
    backgroundColor: "{colors.limestone-well}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.md}"
    padding: "3px"
  alert-chip:
    backgroundColor: "{colors.status-bad-light}"
    textColor: "{colors.status-bad-light}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
---

# Design System: Lume

## Overview

Lume adopts a **Warm Limestone / Obsidian Ink Signal Matrix** language engineered for high-frequency VPS fleet inspection and open-source clarity. Instead of floating glass cards over decorative glows, the interface relies on crisp tonal separation between tinted ground (`#eae9e4` light / `#0e1014` dark), elevated solid sheets (`#f8f8f5` / `#151820`), and recessed wells (`#e5e4de` / `#202531`), anchored by Lume's harbour teal (`#00848e` / `#14b8c4`) and smooth 24-hour carrier waveforms.

## Colors

- **Light Mode (Warm Limestone)**: Ground `#eae9e4` (`--background`), Sheet `#f8f8f5` (`--sheet` / `--card`), Table Header & Hover `#f0efe9` (`--sheet-alt`), Inline Drawer `#f2f1ec` (`--sheet-expand`), Recessed Track `#e5e4de` (`--well`). Ink steps: `#17191c` primary, `#555b66` secondary, `#7d8490` faint. Borders use subtle dark ink hairlines (`rgba(23, 25, 28, 0.09)`).
- **Dark Mode (Obsidian Ink)**: Ground `#0e1014` (`--background`), Sheet `#151820` (`--sheet` / `--card`), Table Header & Hover `#1b1f29` (`--sheet-alt`), Inline Drawer `#11141a` (`--sheet-expand`), Recessed Track `#202531` (`--well`). Ink steps: `#eff2f6` primary, `#97a1b0` secondary, `#636d7d` faint. Borders use muted cool ink hairlines (`rgba(160, 175, 198, 0.10)`).
- **Semantic Roles**: Harbour Teal (`#00848e` light / `#14b8c4` dark) carries brand mark, healthy status dots, 24h waveforms, and focus rings. Amber (`#b45309` / `#f59e0b`) marks elevated memory/disk utilization (`>= 75%`) and mild latency anomalies. Crimson (`#c81e1e` / `#f87171`) is strictly reserved for active packet loss and critical faults.

## Typography

- **Primary Stack**: `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif` with global `font-variant-numeric: tabular-nums` so every latency (`ms`), percentage (`%`), uptime, and traffic column stays vertically aligned.
- **Scale**: Node Detail hero title `26px–34px` (`600`), Matrix node title `14px` (`600`), primary telemetry readouts `12.5px–13px` (`600`), column headers & secondary metadata `12px`, compact badges `10.5px–11.5px`.

## Layout

- **Max Width**: `max-w-7xl` (`1280px`) centered with `px-4 sm:px-6 lg:px-8`.
- **Signal Matrix Grid**:
  - Desktop (`> 1080px`): 7 aligned columns (`minmax(175px, 1.3fr) 124px repeat(3, minmax(108px, 0.92fr)) minmax(162px, 1.12fr) 108px`).
  - Tablet (`768px–1080px`): 6 columns (cycle traffic moves to the inline expand drawer / detail view).
  - Mobile (`< 768px`): Table header hides and each row transforms cleanly into a 3-column stacked ledger (row 1: expand chevron + node title/service + right-aligned uptime; row 2: 3-column carrier waveforms with compact labels; row 3: hairline-separated `CPU / 内存 / 磁盘` gauges).

## Elevation & Depth

**The Tonal Sheet Rule.** Surfaces gain hierarchy through deliberate background tint steps (`--background` → `--sheet` → `--sheet-alt` / `--well`) paired with soft low-contrast ambient shadow (`0 1px 3px rgba(23,25,28,0.07), 0 8px 24px -6px rgba(23,25,28,0.05)` in light mode; `0 2px 14px rgba(0,0,0,0.28)` in dark mode). No white inset borders or decorative glass halos.

## Shapes

- Primary sheets & cards: `13px` radius.
- Segmented rails & inputs/buttons: `8px–9px` radius (`7px` inner active pill).
- Micro badges & 24h probe bars: `2px–5px` radius; progress bars `9999px` pill.

## Components

### Signal Matrix Row (`NodeCard.vue`)
- **Structure**: Full-width interactive row with left expand chevron (`24×24px`), node identity, uptime status, 3 carrier waveform columns (`WaveformSpark.vue`), 3-gauge resource bar cluster, and cycle traffic column.
- **Interaction**: Clicking anywhere on a row toggles the inline `bg-sheet-expand` drawer showing full 24h vertical bar ribbons (`ProbeRow.vue`) for all probes (including node-links), hardware specs, and the dedicated `查看完整历史图表 →` (`.open-detail-button`) entry to `NodeDetail` (`6h/24h/7d/30d/90d` charts). Drag-to-reorder stays active in unfiltered/unsorted view.

### Segmented Controls (`FleetView.vue`, `NodeDetail.vue`)
- **Style**: Recessed `bg-well` track (`p-[3px] rounded-[9px]`) with crisp `bg-sheet font-semibold shadow-sm` active button.

### Sticky Header (`DashboardHeader.vue`)
- **Style**: `h-14 sticky top-0 border-b bg-background/90 backdrop-blur-md` with Lume lockup, inline fleet online ratio, active packet-loss alert chip (when present), right-aligned bordered search input (`>= 640px`), refresh/theme icon buttons, and demo/logout actions.

## Do's and Don'ts

### Do:
- **Do** preserve `tabular-nums` on every latency, loss, resource, rate, and traffic readout.
- **Do** maintain strict Worker CSP (`style-src 'self'`): avoid static HTML `style="..."` attributes and inline `<style>` tags; use CSS variables, Tailwind classes, or SVG presentation attributes.
- **Do** keep light mode grounded on warm limestone (`#eae9e4`) with `#f8f8f5` sheets so cards never flatten into a white slab.

### Don't:
- **Don't** add 1px white border rings around cards, sheets, or controls in either theme.
- **Don't** add noisy colorful radial glow blobs or decorative backgrounds behind the monitoring surface.
- **Don't** introduce remote-control actions or alert-management chrome that contradicts Lume's read-only security boundary.
