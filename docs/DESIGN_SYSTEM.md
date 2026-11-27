# Nilami Design System & Token Specification

The Nilami design system is built around a warm, tactile, premium marketplace aesthetic rooted in sage green, parchment sand, warm tan, and ivory surfaces paired with WCAG AA/AAA typography and purposeful real-time urgency cues.

---

## 1. Brand Color Palette

### 1.1 Core Tokens (Source of Truth)

| Token | Hex | Role | Usage |
|---|---|---|---|
| `--nilami-green` | `#5D866C` | Primary brand sage green | Brand identity accents, active icon highlights (`border-nilami-green`) |
| `--nilami-tan` | `#C2A68C` | Secondary warm tan accent | Callout borders, active filter chips, warm badges (`bg-nilami-tan`) |
| `--nilami-sand` | `#E6D8C3` | Parchment sand surfaces | Card fills, filter panels, chips (`bg-nilami-sand`) |
| `--nilami-ivory` | `#F5F5F0` | Page canvas background | Main viewport canvas (`bg-nilami-ivory`) |

---

### 1.2 Derived Shades (Strictly Derived from Core Palette)

Because white text on `#5D866C` yields ~4.12:1 contrast (below WCAG AA 4.5:1 for normal text), all primary buttons, small text labels, and foreground text use the darker green/green-black tokens verified below:

| Token | Hex | Role / Use Case | Verified Contrast Ratio |
|---|---|---|---|
| `--nilami-green-dark` | `#3F5F4B` | Primary CTA buttons, heading highlights, dark text links | **7.12:1** white-on-fill / **6.51:1** on `#F5F5F0` (WCAG AA/AAA) |
| `--nilami-green-pressed` | `#314B3B` | CTA hover & pressed states | **9.41:1** on white (WCAG AAA) |
| `--nilami-green-light` | `#CBD8D0` | Subtle green borders & dividers | N/A (Borders) |
| `--nilami-green-surface` / `-subtle` | `#EEF3EF` | Leading / active badge fills | N/A (Surfaces) |
| `--nilami-text` | `#1F2A24` | Primary body text & headings | **13.57:1** on `#F5F5F0` / **11.69:1** on `#EDE3D4` (WCAG AAA) |
| `--nilami-text-secondary` | `#43534A` | Secondary captions & labels | **7.46:1** on `#F5F5F0` / **6.42:1** on `#EDE3D4` (WCAG AAA) |
| `--nilami-text-muted` | `#516157` | Timestamps, muted hints, icon captions | **6.01:1** on `#F5F5F0` / **5.17:1** on `#EDE3D4` / **4.68:1** on `#E6D8C3` (WCAG AA) |
| `--nilami-tan-dark` | `#6E5239` | Accessible tan text & icons on light surfaces | **6.56:1** on `#F5F5F0` / **5.65:1** on `#EDE3D4` (WCAG AA) |
| `--nilami-tan-light` | `#F2EAE1` | Scheduled / warm alert tint | N/A (Surfaces) |
| `--nilami-sand-dark` | `#CBB99F` | Card dividers & secondary borders | N/A (Borders) |
| `--nilami-sand-surface` | `#EDE3D4` | Card bodies, sidebars, panels | N/A (Surfaces) |
| `--nilami-sand-light` | `#F7F2EB` | Elevated light wells | N/A (Surfaces) |
| `--nilami-ivory-surface` | `#FAFAF7` | Form inputs & clean surface cards | N/A (Surfaces) |
| `--nilami-border` | `#D9CCB8` | Standard borders | N/A (Borders) |
| `--nilami-border-subtle` | `#E8DFCF` | Internal hairline dividers | N/A (Borders) |
| `--nilami-border-strong` | `#C2A68C` | Emphasized card outlines | N/A (Borders) |

---

### 1.3 Semantic Colors (Muted for Palette Harmony)

| Token | Hex | Role | Verified Contrast Ratio |
|---|---|---|---|
| `--nilami-danger` | `#B5523B` | Graphic danger accents | Graphics & borders |
| `--nilami-danger-dark` | `#963E29` | Terracotta text for outbid alerts, errors | **6.23:1** on `#FBF0ED` / **6.36:1** on `#F5F5F0` (WCAG AA) |
| `--nilami-danger-surface` / `-subtle` | `#FBF0ED` | Outbid alert fill | N/A |
| `--nilami-danger-border` | `#F0D0C8` | Outbid alert border | N/A |
| `--nilami-warning` | `#C47D2B` | Graphic warning accents | Graphics & badges |
| `--nilami-warning-dark` | `#7B460B` | Warm amber-ochre warning text | **7.05:1** on `#F5F5F0` / **6.07:1** on `#EDE3D4` (WCAG AA) |
| `--nilami-warning-surface` | `#FDF4EA` | Warning surface fill | N/A |
| `--nilami-warning-border` | `#E8CAA2` | Warning border | N/A |
| `--nilami-success` | `#3F5F4B` | Leading bidder, reserve met | **6.51:1** on `#F5F5F0` (WCAG AA) |
| `--nilami-success-surface` | `#EEF3EF` | Success fill | N/A |
| `--nilami-success-border` | `#CBD8D0` | Success border | N/A |

---

## 2. Typography, Spacing & Motion
- **Display Font (`font-serif`)**: Fraunces
- **UI Body Font (`font-sans`)**: Inter (minimum 16px on mobile inputs to prevent iOS zoom)
- **Monospace (`font-mono`)**: JetBrains Mono (`tabular-nums` / currency / timers)
- **Radii**: `rounded-lg` (8px), `rounded-xl` (12px), `rounded-2xl` (16px cards), `rounded-3xl` (24px hero & sheets)
- **Reduced Motion**: Global `@media (prefers-reduced-motion: reduce)` rule + `motion-reduce:animate-none` utility guards on all live indicators.
