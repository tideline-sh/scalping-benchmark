---
name: "ScalpBench"
description: "Precision metrology and calibration laboratory sheet for sequential 1-minute Decision Model evaluation"
colors:
  dichroic-cobalt-fill: "#1d5bd6"
  dichroic-cobalt: "#174bb8"
  cobalt-hover: "#1649b2"
  viridian-ink: "#0b6b49"
  viridian-fill: "#12875d"
  viridian-tint: "#e5f3ed"
  vermilion-ink: "#b43220"
  vermilion-fill: "#cf402c"
  vermilion-tint: "#faeae7"
  ochre-amber: "#8c5808"
  warm-vellum: "#f6f5f0"
  vellum-well: "#eceae2"
  vellum-well-deep: "#e1ded3"
  data-plate: "#ffffff"
  plate-selected: "#eef3fb"
  prussian-slate: "#111c24"
  prussian-surface: "#182732"
  prussian-border: "#2a3e4d"
  shell-muted: "#b5c3cf"
  slate-secondary: "#374653"
  slate-muted: "#4f606e"
  hairline-rule: "#d4d1c7"
  strong-rule: "#b6b2a5"
typography:
  display:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.08rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.73rem"
    fontWeight: 600
    lineHeight: 1.3
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.82rem"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "\"tnum\" 1"
rounded:
  2xs: "2px"
  xs: "4px"
  control: "6px"
  inner: "8px"
  plate: "12px"
  pill: "999px"
spacing:
  2xs: "4px"
  xs: "6px"
  sm: "8px"
  md: "14px"
  lg: "18px"
  xl: "24px"
  2xl: "56px"
components:
  button-primary:
    backgroundColor: "{colors.dichroic-cobalt-fill}"
    textColor: "{colors.data-plate}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 15px"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-hover}"
    textColor: "{colors.data-plate}"
  button-shell-ghost:
    backgroundColor: "{colors.prussian-surface}"
    textColor: "{colors.warm-vellum}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  button-row-replay:
    backgroundColor: "{colors.warm-vellum}"
    textColor: "{colors.prussian-slate}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 9px"
  button-row-replay-hover:
    backgroundColor: "{colors.prussian-slate}"
    textColor: "{colors.data-plate}"
  button-th-sort:
    backgroundColor: "{colors.vellum-well}"
    textColor: "{colors.slate-secondary}"
    typography: "{typography.label}"
    padding: "9px 8px"
  button-th-sort-hover:
    backgroundColor: "{colors.vellum-well-deep}"
    textColor: "{colors.prussian-slate}"
  chip-filter:
    backgroundColor: "{colors.data-plate}"
    textColor: "{colors.slate-secondary}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "5px 11px"
  chip-filter-active:
    backgroundColor: "{colors.prussian-slate}"
    textColor: "{colors.data-plate}"
    rounded: "{rounded.pill}"
    padding: "5px 11px"
  nav-tab:
    backgroundColor: "{colors.prussian-slate}"
    textColor: "{colors.shell-muted}"
    typography: "{typography.title}"
    padding: "11px 14px"
  nav-tab-active:
    backgroundColor: "{colors.prussian-slate}"
    textColor: "{colors.data-plate}"
    padding: "11px 14px"
  input-select:
    backgroundColor: "{colors.data-plate}"
    textColor: "{colors.prussian-slate}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "6px 10px"
  card-plate:
    backgroundColor: "{colors.data-plate}"
    textColor: "{colors.prussian-slate}"
    rounded: "{rounded.plate}"
    padding: "16px 18px"
  twin-tape-cell:
    backgroundColor: "{colors.vellum-well}"
    textColor: "{colors.slate-secondary}"
    typography: "{typography.mono}"
    rounded: "{rounded.2xs}"
    height: "7px"
    width: "128px"
---

# Design System: ScalpBench

## Overview

**Creative North Star: "The Optical Calibration Sheet"**

ScalpBench presents quantitative Decision Model telemetry with the daytime clarity of a precision metrology specimen and clearinghouse record sheet. Model rankings, bidirectional Original-versus-Mirror PnL horizon bars, head-to-head cumulative equity curves, reliability diagrams, and 1-minute execution replays cohabit one high-density hairline grid. A committed Prussian-slate command header anchors global navigation and protocol invariants along the top edge, opening onto an archival warm-vellum canvas where optical-white data plates display empirical evidence without glare.

The system refuses dark neon crypto-terminal cliches, glowing profit tickers, glassmorphic overlays, and decorative KPI hero cards. Where early exploration proposed single viridian and vermilion accents, the shipped system splits directional and selection signals into dark WCAG-verified text inks and higher-chroma graphical fills so dense numerical tables remain legible across columns. Crisp control transitions (100ms to 140ms) pair with reduced-motion-safe 320ms (`cubic-bezier(0.16, 1, 0.3, 1)`) bar morphing when researchers slice markets, compare models head-to-head, and scrub minute candlesticks.

**Key Characteristics:**
- Daylight warm-vellum ground (`#f6f5f0`) with stepped tonal wells (`#eceae2`, `#e1ded3`) and optical-white data plates (`#ffffff`)
- Committed Prussian-slate command header (`#111c24`) housing responsive clearinghouse protocol stubs and section navigation
- Dual-grade quantitative inks and graphical fills across Dichroic Cobalt, Viridian Alpha, Oxidized Vermilion, and Ochre-Amber
- Zero drop shadows; depth relies strictly on stepped surface lightness and 1px hairline rules (`#d4d1c7`, `#b6b2a5`)
- Self-hosted variable typography pairing `Archivo` structural headers, `Public Sans` interface copy, and `JetBrains Mono` tabular figures
- Signature Twin-Tape Mirror Horizon bars and `-45deg` diagonal SVG conflict hatching across drawdown cells, friction costs, underwater equity zones, and calibration gaps

## Colors

An archival warm-vellum and Prussian-slate neutral chassis paired with cobalt, viridian, vermilion, and ochre-amber metrology signals split into text-safe inks and graphical fills.

### Primary
- **Dichroic Cobalt Fill** (`#1d5bd6`): Primary action button fill, active replay transport toggle, range scrubber accent, composite score bar fill, primary Model A equity curve, and primary empirical calibration curve.
- **Dichroic Cobalt Ink** (`#174bb8`): Text-grade primary accent for hyperlinks, calibration legend labels, mobile table swipe cues, and `System One` cohort badge labels on light plates.
- **Cobalt Hover** (`#1649b2`): Deepened hover fill for primary cobalt action buttons.

### Secondary
- **Viridian Alpha Ink** (`#0b6b49`): Positive basis-point returns, long-allocation readouts, and realized upside barrier hits on vellum and white surfaces.
- **Viridian Bar Fill** (`#12875d`): Graphical fill for positive Original/Mirror horizon bars, bullish 1-minute candlesticks, and `LONG` allocation segments.
- **Viridian Matrix Wash** (`#e5f3ed`): Low-chroma cell wash highlighting positive regime and asset cross-section returns (`> +8 bps`).
- **Oxidized Vermilion Ink** (`#b43220`): Negative returns, spread/slippage deductions, severe drawdown figures, and error alerts.
- **Vermilion Bar Fill** (`#cf402c`): Graphical fill for negative horizon bars, bearish candlesticks, `SHORT` allocation segments, and calibration residual strokes.
- **Vermilion Penalty Wash** (`#faeae7`): Negative matrix cell tint (`< -8 bps`) and base ground for diagonal SVG conflict and miscalibration hatch patterns.

### Tertiary
- **Ochre-Amber Trace** (`#8c5808`): Head-to-head comparator accent distinguishing dashed Model B equity curves, dashed comparator calibration curves, Model B replay telemetry markers, and dotted `EMA(9)` chart overlays.

### Neutral
- **Warm Vellum Ground** (`#f6f5f0`): Root viewport ground, plate header bands, key-value attribution cells, replay equity backgrounds, and primary light ink inside the Prussian-slate shell.
- **Tonal Vellum Well** (`#eceae2`): Recessed surface for filter toolbars, replay control bars, table headers, bar tracks, and chart gridlines.
- **Deep Vellum Well** (`#e1ded3`): Deepened well for sortable column header hover states and neutral `FLAT` exposure segments.
- **Optical Data Plate** (`#ffffff`): Crisp surface for leaderboard tables, head-to-head equity plots, candlestick canvases, reliability plots, and resting filter pills or inputs.
- **Cobalt Selection Wash** (`#eef3fb`): Subtle row highlight linking the selected contender row to the right head-to-head inspector.
- **Prussian Slate** (`#111c24`): Top command header and CLI code-block background, active filter pill fill, top-3 rank stamp fill, and primary ink across light surfaces.
- **Prussian Shell Surface** (`#182732`): Lifted dark surface inside the command header for version stamps and ghost buttons.
- **Prussian Shell Border** (`#2a3e4d`): Structural 1px divider across the command header, clearinghouse protocol stubs, and CLI code plates.
- **Shell Muted Ink** (`#b5c3cf`): Subtitle, inactive navigation tab, and protocol stub caption ink on Prussian slate.
- **Calibrated Secondary Slate** (`#374653`): Secondary ink for table column headers, filter labels, methodology prose, and chart axes.
- **Calibrated Muted Slate** (`#4f606e`): Tertiary metadata ink for vendor names, plate hints, footer provenance, and dashed 1:1 reference lines.
- **Hairline Grid Rule** (`#d4d1c7`): Primary 1px rule bounding data plates, table rows, attribution grids, chart axes, and the footer.
- **Reinforced Control Rule** (`#b6b2a5`): Stronger 1px border for interactive pills, selects, transport buttons, table header baselines, and scrollbars.

### Named Rules
**The Dual-Grade Signal Rule.** Quantitative hues split into darker text inks (`#0b6b49`, `#b43220`, `#174bb8`) for typography and brighter fills (`#12875d`, `#cf402c`, `#1d5bd6`) for bars, candles, and curves so every figure passes WCAG AA/AAA contrast on `#ffffff` and `#f6f5f0`.

**The Committed Prussian Frame Rule.** Dark Prussian slate (`#111c24`) is restricted to the top command header, CLI code blocks, active filter pills, and top-3 rank stamps—never applied to analytical data plates or chart canvases.

**The Conflict Hatch Rule.** Friction, drawdown, and miscalibration zones reinforce hue with `-45deg` `6x6` SVG diagonal hatch patterns (`#faeae7` ground with `#e5b7ae` strokes on severe drawdowns `> 220 bps`, underwater equity areas, and spread/slippage attribution cells; translucent `#faeae7` / `#d97f70` strokes across calibration gap polygons).

## Typography

**Display Font:** Archivo (with -apple-system, BlinkMacSystemFont, sans-serif)
**Body Font:** Public Sans (with -apple-system, BlinkMacSystemFont, sans-serif)
**Label/Mono Font:** JetBrains Mono (with ui-monospace, SFMono-Regular, Menlo, monospace)

**Character:** Self-hosted variable WOFF2 fonts pair `Archivo`'s grotesque engineering authority on structural titles, tabs, and column sort buttons with `Public Sans`'s neutral clarity for UI copy and `JetBrains Mono`'s fixed-width precision for numerical telemetry.

### Hierarchy
- **Display** (`700`, `1.35rem` on `15px` root, `1.15` line-height, `-0.025em` tracking): Command-header brand title, scaling to `1.12rem` at `<= 640px`.
- **Headline** (`700`, `1.25rem`, `1.25` line-height, `-0.02em` tracking): Long-form section headings inside Methodology specification plates.
- **Title** (`700`, `1.08rem`, `1.3` line-height, `-0.02em` tracking): Data plate titles, paired with `0.9rem` (`600`, `-0.01em`) navigation tabs and `0.88rem` (`700`) inspector sub-headings.
- **Body** (`400`–`600`, `1rem` / `15px` root, `1.5` UI / `1.65` prose line-height): Interface copy, contender names (`0.82rem`, `600`), and methodology prose constrained to `72ch`.
- **Label** (`600`, `0.73rem`, `1.3` line-height): `Archivo` column header sort buttons, alongside `0.76rem` (`600`) filter group labels and `0.68rem` (`0.04em` tracking, uppercase; `0.62rem` mobile) clearinghouse protocol cell captions.
- **Tabular Mono** (`400`–`600`, `0.68rem`–`0.92rem`, `1.4`–`1.55` line-height, `tabular-nums`): `JetBrains Mono` for all basis-point returns, calibration scores, latencies, costs, model slugs (`0.68rem`), version stamps (`0.72rem`), mobile scroll cues (`0.69rem`), chart ticks, and CLI snippets (`0.8rem`).

### Named Rules
**The Tabular Metrology Rule.** Every quantitative figure, signed basis-point delta, probability percentage, latency, cost, seed, ISO date, and model identifier renders in `JetBrains Mono` with `font-variant-numeric: tabular-nums` and right-aligned numerical columns, while surrounding prose disclaimers stay in `Public Sans`.

**The Zero-Eyebrow Rule.** Section and plate titles establish hierarchy directly in `Archivo` `700` beside inline contextual metadata—never preceded by decorative uppercase kicker or eyebrow labels.

## Layout

ScalpBench runs on a `15px` root grid inside a `1480px` max-width container padded with `24px` horizontal gutters (`18px` top, `56px` bottom clearance) with horizontal viewport overflow clipped cleanly. The Prussian-slate command header spans full viewport width while aligning its two hairline-divided tiers to the `1480px` frame: brand cluster and primary actions above, navigation tabs and the four-cell clearinghouse protocol stub (`Markets`, `Suite`, `Calls / Model`, `Primitives`) below.

Analytical views use asymmetric two-zone CSS Grids (`align-items: start`) below `10px 14px` tonal filter or control bars (`14px`–`16px` bottom margin):
- **Leaderboard Split:** `minmax(0, 1fr) 354px` (`14px` gap), pairing the 11-column ranking matrix with a sticky (`top: 16px`) right Head-to-Head Calibration & Equity Summary inspector.
- **1m Trade Replay Split:** `minmax(0, 1fr) 410px` (`16px` gap), pairing the `330px` candlestick canvas, `135px` dual-equity curve, and step scrubber with stacked (`14px` gap) Model A and Model B step telemetry plates.
- **Methodology Reader:** `minmax(0, 72ch) minmax(280px, 1fr)` (`28px` gap), pairing protocol prose with a CLI reproduction and friction-schedule rail.

Responsive breakpoints:
- **At `<= 1120px`:** Two-zone grids collapse to `1fr`, the sticky inspector unpins, and the command header's bottom tier stacks vertically so the clearinghouse protocol stub reflows into a full-width 4-column hairline grid (`repeat(4, minmax(0, 1fr))`, `6px 8px` cell padding) beneath the tabs.
- **At `<= 640px`:** Gutters tighten to `12px`, the clearinghouse protocol stub reflows into a 2x2 grid (`repeat(2, minmax(0, 1fr))`), filter pill groups wrap cleanly (`3px 8px`, `0.71rem` pills, `4px` gap), plate headers swap the desktop hint for a compact mono swipe cue, and table cells tighten to `5px` padding (`138px` max contender column width, hiding secondary model slugs and score bar tracks).

## Elevation & Depth

ScalpBench uses **zero `box-shadow` declarations**. Surfaces never float or blur; depth is conveyed strictly through **stepped tonal vellum zones** and **1px solid hairline borders**.

Recessed toolbars and table headers sit at `#eceae2` (`#e1ded3` on sortable hover), the page canvas rests at `#f6f5f0`, and primary analytical surfaces step forward onto `#ffffff` data plates framed by `1px solid #d4d1c7` rules. The top command header and CLI code blocks use `#111c24` and `#182732` with `#2a3e4d` borders. Interactive states shift surface tone or border ink (`#f8f7f3` row hover, `#eef3fb` selected row, `#111c24` active pill), animate bar widths over `320ms cubic-bezier(0.16, 1, 0.3, 1)` when `prefers-reduced-motion: no-preference`, and apply a `2px solid #1d5bd6` (`outline-offset: 2px`) focus ring across buttons, keyboard-focusable rows, and header sort triggers.

### Named Rules
**The Zero-Shadow Tonal Sheet Rule.** Never apply `box-shadow` or `backdrop-filter` to plates, buttons, or sticky panels; separate planes strictly by stepping surface lightness (`#e1ded3` -> `#eceae2` -> `#f6f5f0` -> `#ffffff`) across `1px` solid rules.

## Shapes

Corner radii follow a concentric functional scale:
- **Outer Data Plates & Toolbars (`12px` radius):** Applied to data plates and tonal control bars with `overflow: hidden` so header strips and table rules clip cleanly.
- **Nested Diagnostic Blocks (`8px` radius):** Used inside plates for 2x2 attribution grids, head-to-head equity SVG plots, dark CLI code blocks, and embedded SVG calibration diagrams.
- **Action Controls & Inputs (`6px` radius):** Shared by primary buttons, shell ghost buttons, row audit triggers, transport buttons, `<select>` dropdowns, and scrollbar thumbs.
- **Scope Filter Pills (`999px` full pill radius):** Reserved strictly for market, regime, and cohort filter toggles so scope filters remain visually distinct from `6px` action buttons and underlined tabs.
- **Micro Telemetry Marks (`2px`–`5px` radius):** `2px` on `7px`-tall twin-horizon tracks, `3px` on `6px`-tall score bars, `4px` on cohort badges, version stamps, hatched drawdown badges (`1px solid #e7beb7`), and `8px` probability tracks, and `5px` on `24x24px` top-3 rank stamps and `10px` allocation strips.

Tables and attribution blocks expose a visible clearinghouse grid: `1px solid #d4d1c7` row rules meet `1px solid #ebe8df` vertical cell dividers and 2x2 cross-hairs.

## Components

### Buttons
Low-profile mechanical triggers with `6px` corners (or full-cell flush geometry on table sort headers) and explicit `1px` borders.
- **Shape:** Gently rounded precision corners (`6px` radius) on standalone controls; flush full-cell buttons inside sortable `<th>` headers.
- **Primary:** Dichroic Cobalt Fill (`#1d5bd6`) with `#4880f7` border, `#ffffff` ink (`0.86rem`, `600`), `8px` icon gap, and `8px 15px` padding.
- **Hover / Focus:** Deepens to `#1649b2` over `140ms cubic-bezier(0.16, 1, 0.3, 1)` with a `2px solid #1d5bd6` (`2px` offset) focus ring.
- **Shell Ghost / Row Audit / Column Sort / Transport Variants:** Shell ghost buttons use `#182732` fill, `#2a3e4d` border, and `#f6f5f0` ink (`8px 12px`, hover `#213443` / `#466178`). Compact row `Replay` triggers (`4px 9px`, `0.75rem`, `#f6f5f0` fill, `#b6b2a5` border) invert to `#111c24` fill and `#ffffff` ink on hover. Column sort buttons (`9px 8px` desktop, `5px` mobile, `Archivo` `0.73rem` `600`) fill their `<th>` cell (`aria-sort` on parent) and deepen from `#eceae2` to `#e1ded3` on hover. Replay transport buttons (`6px 11px`, `#ffffff` fill, `#b6b2a5` border) shift to `#f6f5f0` on hover, dim to `0.45` opacity when disabled, and fill with `#1d5bd6` (`#ffffff` ink) when active.

### Chips
Full-pill scope toggles and compact rectangular cohort badges.
- **Style:** Scope filter pills use `999px` radius, `5px 11px` padding (`3px 8px`, `0.71rem` mobile), `0.8rem` (`500`) text, `#ffffff` fill, `#374653` ink, and `1px solid #b6b2a5` border inside `#eceae2` wells. Cohort badges use `4px` radius, `1px 5px` padding, and `0.66rem` (`600`) text—`#f6f5f0` with `#b6b2a5` border for `Baseline`, and `#edf3fe` fill with `#9cb8f5` border and `#174bb8` ink for `System One`.
- **State:** Unselected filter pills sharpen border and ink to `#111c24` on hover (`120ms ease`); pressed pills (`aria-pressed="true"`) commit to `#111c24` fill and `#ffffff` ink.

### Cards / Containers
Flat optical-white data plates with warm-vellum title bands, hairline cross-grids, and SVG hatch overlays.
- **Corner Style:** `12px` outer plate radius; `8px` nested attribution, equity summary, calibration, and code-block radius.
- **Background:** `#ffffff` body under a `#f6f5f0` header band (`border-bottom: 1px solid #d4d1c7`), `#eceae2` for recessed toolbars, `#111c24` for CLI code blocks, and `-45deg` `#faeae7` / `#e5b7ae` SVG hatch fill inside the `Spread + Slippage` attribution cell.
- **Shadow Strategy:** Strictly flat (`box-shadow: none`); see Elevation & Depth.
- **Border:** `1px solid #d4d1c7` on light plates and wells; `1px solid #2a3e4d` on dark code blocks.
- **Internal Padding:** `14px 18px 12px` on plate headers (`9px 12px 8px` mobile), `16px 18px` on inspector bodies (`16px` section gap), and `22px 24px` to `24px 28px` on prose plates.

### Inputs / Fields
Compact native selects (including inline head-to-head comparator selectors) and range scrubbers integrated into the vellum grid.
- **Style:** Standard dropdown selects use `6px` radius, `6px 10px` padding (`4px 7px`, `0.76rem`, `146px` max-width for the inspector `vs` comparator select), `1px solid #b6b2a5` border, `#ffffff` fill, and `#111c24` ink (`0.84rem`, `500`). Replay scrubbers stretch fluidly inside a `#f6f5f0` footer bar (`10px 16px` padding, `border-top: 1px solid #d4d1c7`) with `#1d5bd6` accent color.
- **Focus:** `2px solid #1d5bd6` outline with `2px` offset on `:focus-visible`.
- **Error / Disabled:** Disabled controls drop to `0.45` opacity (`not-allowed`); load errors render inside bordered plates in `#b43220` ink.

### Navigation
Prussian-slate command header pairing section tabs with responsive clearinghouse protocol cells.
- **Tabs & States:** Section tabs (`Archivo` `600`, `0.9rem`, `-0.01em` tracking, `11px 14px` padding; `7px 9px` and `0.8rem` mobile) sit over a `2px` bottom border with hidden horizontal scrollbars—`#b5c3cf` at rest, `#f6f5f0` on hover (`140ms ease`), and `#ffffff` with a `#5b91ff` active underline when selected.
- **Protocol Stub & Reflow:** Four clearinghouse cells (`7px 14px` padding) divide via `1px solid #2a3e4d` vertical borders on desktop, reflow into a full-width 4-column grid (`6px 8px` padding) beneath the tabs at `<= 1120px`, and compact into a 2x2 hairline grid at `<= 640px`.

### Twin-Tape Mirror Horizon & Head-to-Head Diagnostics
Signature quantitative micro-visualizations embedded in leaderboard cells and the pinned right inspector.
- **Twin-Tape Mirror Horizon & Hatched Drawdown:** Two stacked `3px`-gapped rows (`128px` min-width) compare Original (`ORG`) and Price-Inverted Mirror (`MIR`) net returns. Each `7px`-tall `#eceae2` horizon bar (`2px` radius) centers a `1px` `#374653` zero-axis at `50%`, morphing `#12875d` rightward or `#cf402c` leftward (`320ms cubic-bezier(0.16, 1, 0.3, 1)`) beside a `0.69rem` tabular readout. Drawdowns exceeding `220 bps` sit over a `6x6` `-45deg` SVG conflict hatch (`#faeae7` / `#e5b7ae`, `1px solid #e7beb7` border).
- **Head-to-Head Equity & 10-Bar Calibration Diagrams:** The inspector pairs a `340x112` scoped cumulative equity SVG (solid `#1d5bd6` primary curve with SVG-hatched underwater drawdown area vs. dashed `#8c5808` comparator curve) above a `340x192` calibration SVG (`8px` radius, `1px solid #d4d1c7`) featuring `#eceae2` quartile gridlines, a `-45deg` SVG-hatched miscalibration polygon, `#cf402c` vertical residuals, solid `#1d5bd6` vs. dashed `#8c5808` empirical curves, and an inset `#f6f5f0` `ECE · Brier` dual-model stamp.

## Do's and Don'ts

### Do:
- **Do** set every numerical value, signed basis-point return, calibration score, latency, dollar cost, seed, ISO date, and model slug in `JetBrains Mono` with `font-variant-numeric: tabular-nums` and right-align numerical table columns.
- **Do** separate text-grade signal inks (`#0b6b49`, `#b43220`, `#174bb8`) from graphical signal fills (`#12875d`, `#cf402c`, `#1d5bd6`) so tabular figures and chart marks each hold high contrast on `#ffffff` and `#f6f5f0`.
- **Do** pair aggregate PnL rankings with bidirectional `ORG` and `MIR` twin-tape horizon bars centered on a `50%` zero line, and apply `-45deg` SVG diagonal conflict hatching to severe drawdowns (`> 220 bps`), spread/slippage cells, underwater equity regions, and calibration gaps.
- **Do** build hierarchy strictly from `1px` hairline rules (`#d4d1c7`, `#b6b2a5`) and stepped vellum surfaces (`#e1ded3` -> `#eceae2` -> `#f6f5f0` -> `#ffffff`) inside the `1480px` workbench frame, using native `<button>` triggers inside `aria-sort` column headers and keyboard-accessible rows.
- **Do** reserve `999px` pill geometry exclusively for scope filter toggles while keeping action buttons, selects, and transport controls at `6px` radius and outer plates at `12px` radius.

### Don't:
- **Don't** apply dark backgrounds to analytical data plates, leaderboard tables, or candlestick, equity, and calibration chart canvases; dark Prussian slate (`#111c24`) belongs only on the top command header, CLI code blocks, active filter pills, and top-3 rank stamps.
- **Don't** introduce `box-shadow`, `backdrop-filter` glass blurs, neon glow accents, or oversized decorative KPI hero cards above the working split shell.
- **Don't** place decorative uppercase kicker or eyebrow labels above section or plate headings; restrict uppercase styling to clearinghouse protocol cell captions and compact directional state codes (`ORG`, `MIR`, `LONG`, `FLAT`, `SHORT`).
- **Don't** set quantitative metrics in proportional sans-serif (`Archivo` or `Public Sans`), animate data bars without gating on `prefers-reduced-motion: no-preference`, or encode risk breaches through color alone without signed tabular numbers and diagonal conflict hatching.
