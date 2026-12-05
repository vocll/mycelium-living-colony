# MYCELIUM Design System (`src/client/styles/`)

Adaptive light/dark bioluminescent colony token and primitive system built for Reddit Devvit Web inline and expanded views (`Stage 5` + `Stage 8` theme switch).

## 1. Adaptive Light & Dark Palette & WCAG AA Contrast (`colors.css`)
- **Color-Scheme Switching:** Declares `<meta name="color-scheme" content="light dark" />` paired with `:root { color-scheme: light dark; }`, `light-dark()` tokens, `@media (prefers-color-scheme: dark)` fallback, and explicit `<meta>` override via `:root:has(> head > meta[name='color-scheme'][content='light'|'dark'])` toggled cleanly by `src/client/services/theme.ts`.
- **Dark Ground & Surfaces (`*-dark`):** Deep Forest `#091312`, Surface `#11201d`, Raised `#192b26`, Colony Green `#76e4a1`, Bio Teal `#5ebec1`, Spore Gold `#d8ae67`, Error Coral `#f08b83`, Text `#f1f6f2` (`>= 13:1`), Muted `#b4c7bc` (`>= 7:1`), Border `#597c6e` (`>= 3.0:1`).
- **Light Ground & Surfaces (`*-light`):** Soft Mint `#f4f8f5`, Surface `#ffffff`, Raised `#eaf2ed`, Colony Emerald `#126b42`, Bio Teal `#0e656a`, Spore Ochre `#7c5206`, Error Crimson `#b42318`, Text `#10231d` (`>= 13:1`), Muted `#355248` (`>= 6.5:1`), Border `#5c7d70` (`>= 3.7:1`).
- **Graph Semantics (never colour-only):**
  - Source Hub (`--node-source`): Hexagon marker.
  - Relay Node (`--node-relay`): Outlined circle marker.
  - Critical Target (`--node-target`): Diamond marker (`!` stroke when disconnected).
  - Seed Edge (`--edge-seed`): Solid foundation line + `Base`/cost pill.
  - Available Edge (`--edge-available`): Dashed line.
  - Selected / Reinforcement Edge (`--edge-selected` / `--edge-reinforcement`): Wide solid line + halo.
  - Failed Cut Edge (`--edge-failed`): Dashed error line + `X` label prefix.
- **Forced Colors Mode:** System keyword overrides (`Canvas`, `CanvasText`, `Highlight`, `ButtonBorder`, `Mark`) active inside `@media (forced-colors: active)`.

## 2. Typography (`typography.css`)
- Headings: `'Space Grotesk', system-ui, ...`; Body: `'DM Sans', system-ui, ...`; Mono: `ui-monospace, ...`.
- Fluid `rem` / `clamp()` scale (`--text-h1`..`--text-caption`), unitless `line-height: 1.55`, `text-wrap: balance` headings, `text-wrap: pretty` body copy, full offline system-font resilience.

## 3. Spacing, Elevation & Responsive Rules (`spacing.css`, `elevation.css`, `components.css`)
- Spacing `--space-1`..`--space-8` (`4px`–`64px`), radii `--radius-sm`..`--radius-pill`, `44px` minimum interactive touch targets (`48px` on `@media (pointer: coarse)`), container max-width `1200px`.
- Breakpoints: `< 640px` compact stacked view, `640–1023px` wider SVG + stacked panels, `>= 1024px` two-column expanded workspace (`1.32fr / 0.92fr`).

## 4. Primitives, Icons & Reduced Motion (`src/client/components/ui/`)
- Shared components: `Button`, `IconButton` (mandatory accessible `label`), `Card`, `StatusBadge`, `MetricCard` (abstract `V(G)` count, never percentage), `FormField`, `SkeletonLine`/`SkeletonBlock`, `EmptyState`, `ErrorPanel`, `NotFoundState`, and `ToastProvider`/`ToastViewport`.
- Icons: single inline SVG library in `Icons.tsx` (including `SunIcon`/`MoonIcon` for theme toggle).
- Motion: static by default; non-flashing pulse/shimmer transitions opt in strictly inside `@media (prefers-reduced-motion: no-preference)`.
