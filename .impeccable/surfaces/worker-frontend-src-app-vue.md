---
version: 1
slug: "worker-frontend-src-app-vue"
primary_target: "worker/frontend/src/App.vue"
related_targets: ["worker/frontend/src/components/DashboardHeader.vue","worker/frontend/src/components/FleetView.vue","worker/frontend/src/components/NodeCard.vue","worker/frontend/src/components/NodeDetail.vue","worker/frontend/src/styles/globals.css"]
---

# Surface Brief: Lume Fleet Dashboard

- **Scope**: `worker/frontend/src/App.vue` (Fleet Signal Matrix, Dashboard Header, Node Detail, Auth & Loading)
- **Visitor Mode**: Operate
- **Audience & Job**: Personal VPS owners doing high-frequency health/route checks and open-source evaluators exploring the public demo.
- **Constraints**: Vue 3 + Tailwind v3, strict Worker CSP (`style-src 'self'`), dual dark/light themes, Chinese UI, preserve Lume mark (`#00aab5`), zero white border rings, zero busy backgrounds, zero flat white-slab light mode.

## Direction contract

- **THESIS**: Replace the generic floating glass card grid with a full-width Swiss-precision Signal Matrix where every VPS node aligns into scannable carrier-waveform columns (`电信 / 联通 / 移动`), refusing multi-column card zig-zagging while preserving instant inline drill-down and full detail charts.
- **OWN-WORLD**: Warm Limestone paper (`#eae9e4` ground, `#f8f8f5` sheet, `#f0efe9` alt, ink hairlines) in light mode and Obsidian Ink (`#0e1014` ground, `#151820` sheet, `#1b1f29` alt) in dark mode, anchored by Lume harbour teal (`#00848e` / `#14b8c4`) with amber/crimson reserved strictly for resource thresholds and packet loss; zero white border rings.
- **STORY**: Within one second the operator confirms fleet online ratio, spots any active packet-loss node in the header alert chip and red waveform tail, compares all nodes' 3-carrier latencies vertically, expands a row inline for immediate 24h bar inspection, or clicks through to multi-range historical charts.
- **FIRST VIEWPORT**: Sticky top bar with Lume lockup, inline `在线 X/Y` + active loss chip, right-aligned search and theme/refresh controls; compact region/status segmented filter strip; full-width elevated Signal Matrix table (7 aligned columns on desktop, transforming cleanly into a 3-column stacked ledger on `< 768px` mobile).
- **FORM**: Warm Limestone / Obsidian Ink Signal Matrix (Candidate #7 Maritime Signal Ledger adapted to Swiss tabular matrix per user selection of Variant 1), `seed:7047cf807bcd2bc0`.
- **FINISH**: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
