---
name: Serene Studio
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#45464d'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#76777d'
  outline-variant: '#c6c6cd'
  surface-tint: '#565e74'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#131b2e'
  on-primary-container: '#7c839b'
  inverse-primary: '#bec6e0'
  secondary: '#006a61'
  on-secondary: '#ffffff'
  secondary-container: '#86f2e4'
  on-secondary-container: '#006f66'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#002113'
  on-tertiary-container: '#009668'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dae2fd'
  primary-fixed-dim: '#bec6e0'
  on-primary-fixed: '#131b2e'
  on-primary-fixed-variant: '#3f465c'
  secondary-fixed: '#89f5e7'
  secondary-fixed-dim: '#6bd8cb'
  on-secondary-fixed: '#00201d'
  on-secondary-fixed-variant: '#005049'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 3rem
    fontWeight: '700'
    lineHeight: 3.5rem
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 2.25rem
    fontWeight: '700'
    lineHeight: 2.75rem
    letterSpacing: -0.025em
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 2rem
    fontWeight: '600'
    lineHeight: 2.5rem
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.75rem
    fontWeight: '600'
    lineHeight: 2.25rem
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: 2rem
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: '600'
    lineHeight: 1.625rem
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 1.125rem
    fontWeight: '400'
    lineHeight: 1.75rem
    letterSpacing: -0.005em
  body-md:
    fontFamily: Inter
    fontSize: 0.9375rem
    fontWeight: '400'
    lineHeight: 1.5rem
    letterSpacing: 0em
  body-sm:
    fontFamily: Inter
    fontSize: 0.8125rem
    fontWeight: '400'
    lineHeight: 1.25rem
    letterSpacing: 0em
  label-md:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '500'
    lineHeight: 1.25rem
    letterSpacing: 0.005em
  label-sm:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.025em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

The design system embodies the ethos: *"The calmest tool a teacher owns."* Geared toward independent educators and language center instructors, the experience prioritizes quiet productivity over gamified clutter. The visual atmosphere is understated, uncluttered, and deeply reassuring, designed to absorb administrative friction during chaotic teaching schedules.

The visual style blends **Modern Minimalism** with **Refined Editorial Clarity**:
- **Generous Spatial Rhythm:** Unhurried negative space that encourages focus and reduces cognitive fatigue between back-to-back classes.
- **Architectural Line Work:** Delicate 1px borders establish order, framing key data without visual weight.
- **Utilitarian Elegance:** Zero unnecessary decoration, vibrant rainbow accents, or juvenile school motifs. Interactions evoke tactile precision through micro-transitions, muted surfaces, and legible hierarchy.

## Colors

The palette is anchored in deep nautical navies, grounded neutrals, and soothing botanical accents that minimize screen strain.

### Palette Architecture
- **Primary (`#0F172A` / `#1E293B`):** Deep Slate Navy. Communicates institutional authority, deep focus, and high legibility across typography and core structural actions.
- **Secondary (`#0D9488` / `#14B8A6`):** Muted Sage & Teal. Applied to primary affordances, active tabs, and positive progress indicators without jarring contrast.
- **Tertiary & Semantics:**
  - **Attendance / Complete:** Deep Emerald (`#10B981`).
  - **Pending / In-Progress:** Balanced Warm Amber (`#F59E0B`).
  - **Absence / Alert:** Soft Crimson Rose (`#F43F5E`).
- **Canvas & Surfaces:**
  - **Canvas Base:** Soft Alabaster (`#F8FAFC`).
  - **Card Surface:** Crisp White (`#FFFFFF`).
  - **Border Stroke:** Calibrated Slate Border (`#E2E8F0`).
- **Typography Neutrals:** Headings render in `#0F172A`, body narrative in `#475569`, and auxiliary microcopy in `#64748B`.

## Typography

The typographic hierarchy pairs the human-centric geometry of **Plus Jakarta Sans** for prominent titles with the systematic legibility of **Inter** for high-density administrative data.

- **Headlines:** Display weights utilize negative letter-spacing to present a tight, editorial look that avoids corporate stiffness.
- **Body & Data:** Line heights remain generous (`1.5` to `1.6`) to provide effortless scanning across roster grids, session journals, and grading notes.
- **Numbers & Metrics:** Tabular figures (`tnum`) should be enabled across all numerical tables, time stamps, and attendance summaries.

## Layout & Spacing

The layout is built upon a 12-column adaptive fluid grid designed around natural dashboard modules (class rosters, upcoming schedules, and lesson planners).

### Breakpoints & Canvas Logic
- **Desktop (≥ 1280px):** 12 columns, `margin: 2.5rem`, `gutter: 1.5rem`. Max container constraint of `1440px` centered to maintain optimal eye-tracking distance.
- **Tablet (768px – 1279px):** 8 columns, `margin: 1.5rem`, `gutter: 1.25rem`. Side navigation collapses into a dedicated dock; secondary sidebars stack into tabbed views.
- **Mobile (< 768px):** 4 columns, `margin: 1rem`, `gutter: 1rem`. High-priority cards (e.g., current active lesson) take full-width priority, pushing analytics below the fold.

### Spacing Principles
Internal component padding relies strictly on consistent rem increments:
- Use `space-xs` and `space-sm` for inline status chips, form field padding, and tight metadata grouping.
- Use `space-md` as the standard interior padding for interactive elements and list rows.
- Use `space-lg` and `space-xl` for container separation, sectioning major dashboard quadrants.

## Elevation & Depth

Depth is established through subtle tonal differentiation and whisper-soft ambient diffusion, completely avoiding heavy drop shadows and high-contrast structural borders.

### Surface Tiers
- **Tier 0 (Base Canvas):** `#F8FAFC`. The foundational backdrop against which interactive work happens.
- **Tier 1 (Cards & Workspaces):** Pure `#FFFFFF` resting on `#F8FAFC`. Defined by a crisp `1px solid #E2E8F0` border and an ambient shadow: `box-shadow: 0 1px 3px 0 rgba(15, 23, 42, 0.03), 0 1px 2px -1px rgba(15, 23, 42, 0.02)`.
- **Tier 2 (Popovers, Flyouts & Menus):** Pure `#FFFFFF` with `box-shadow: 0 10px 15px -3px rgba(15, 23, 42, 0.05), 0 4px 6px -4px rgba(15, 23, 42, 0.03)` and a refined border of `1px solid #CBD5E1`.
- **Tier 3 (Modals & Focus Dialogs):** Centered floating modals supported by a backdrop blur (`backdrop-filter: blur(4px)`) tinted with `#0F172A` at 20% opacity.

## Shapes

The design system incorporates a disciplined **Rounded** geometry (`roundedness: 2`), projecting warmth and accessibility while staying anchored in professional productivity.

- **Micro Elements (Tags, Inputs, Buttons):** `0.5rem` (`rounded-md` / `rounded-base`) ensures consistent touch and click boundaries without feeling playful.
- **Medium Panels (Cards, Rosters, Popovers):** `0.75rem` to `1rem` (`rounded-lg` / `rounded-xl`) soften the density of information displays.
- **Compound Modals & Drawers:** `1rem` to `1.5rem` (`rounded-xl` / `rounded-2xl`) for focused parent surfaces.
- **Badges & Pills:** Full circular radii (`rounded-full`) reserved exclusively for circular avatars and compact status counters.

## Components

### Buttons
- **Primary:** Background `#0F172A`, text `#FFFFFF`, border `none`, hover state shifts to `#1E293B` with a subtle `transform: translateY(-0.5px)`. Height: `2.5rem` (desktop), padding `0.75rem 1.25rem`.
- **Secondary (Teal Action):** Background `#0D9488`, text `#FFFFFF`, hover `#0F766E`. Reserved for completion actions, marking attendance, or publishing notes.
- **Tertiary / Subtle:** Background `transparent`, border `1px solid #E2E8F0`, text `#1E293B`. Hover introduces `#F1F5F9`.
- **Ghost:** Background `transparent`, text `#64748B`, hover `#F8FAFC` and `#0F172A`.

### Status Badges & Chips
- Compact pills utilizing 12px vertical padding with 8px horizontal clearance, set in `label-sm`.
- **Present / Completed:** Background `#ECFDF5`, text `#065F46`, subtle border `#A7F3D0`.
- **Upcoming / Scheduled:** Background `#FFFBEB`, text `#92400E`, subtle border `#FDE68A`.
- **Absent / Canceled:** Background `#FFF1F2`, text `#9F1239`, subtle border `#FECDD3`.

### Input Fields & Controls
- **Inputs:** `1px solid #E2E8F0` on `#FFFFFF`, text `#0F172A`, placeholder `#94A3B8`. Focused state: border `#0D9488` with a 3px matching ring at 15% opacity (`ring-teal-500/15`). No harsh dark focus rings.
- **Checkboxes & Radios:** `1.125rem` square/circle, subtle slate border. Checked state uses deep slate `#0F172A` with a crisp white check icon.

### Cards & Grouped Lists
- **Class Card:** Structured with `space-lg` padding, `1px solid #E2E8F0`, white background. Metadata rows are broken up with horizontal dividers tinted `#F1F5F9`.
- **Interactive List Items:** Table/list rows employ subtle `#F8FAFC` background transitions on hover, with a 2px left border accentuating the active item.

### Specialized Component: Quick Attendance Matrix
A compact, tactile row item showing the student's name, primary language background, and a 3-way segmental toggle: **Present**, **Late**, **Absent**. Segmented states switch seamlessly using soft pill indicators with zero harsh layout shifts.