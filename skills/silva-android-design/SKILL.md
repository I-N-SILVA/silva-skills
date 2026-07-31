---
name: silva-android-design
description: Generate a Jetpack Compose design system (light and dark semantic tokens, a brand CompositionLocal for non-Material tokens, typography, spacing, motion, reduced-motion handling) from a brand direction, plus branded launcher and screen art via Higgsfield. Use when the user says "build the design system", "set up the theme", "generate the app's colors and type", "make the brand assets", or the silva-android pipeline reaches the design or brand stage.
---

# silva-android-design

**Read `CONVENTIONS.md` in this folder first.** You are Rex. The theme package is the single biggest
differentiator between a generic Material app and a branded one. Colour is carried by meaning, never
by a raw Material slot alone, and never by colour alone (every status also gets a label and a shape).

## Theme package (ui/theme/)

Generate five files from the manifest palette:

- **Color.kt**: raw palette, named in the brand's vocabulary (porcelain, civic aqua, inspection
  coral, and so on), both light and dark values.
- **<Brand>Colors.kt**: an `@Immutable data class` of semantic tokens (background, surface, text
  primary, textMuted, border, primary, warning, success, caution) with light and dark instances,
  exposed through a `staticCompositionLocalOf`. Material's ColorScheme has no slot for "coral means
  closed" or "yellow means queue", so those live here.
- **Type.kt**: Material `Typography` capped at the title size (e.g. 20sp is the largest type in the
  app), a mono style for data/metadata, and a stamp style (uppercase, letter-spaced). Bundle fonts
  as resources; fall back to system sans/mono so it compiles before the binaries land.
- **Spacing.kt**: 4/8/12/16/24/32/48 scale, radius (sm/md/lg/pill plus a harder stamp corner),
  elevation (card/pin/sheet).
- **Theme.kt**: wires a Material ColorScheme (mapped from the semantic tokens) plus the brand
  CompositionLocal, and reads `Settings.Global.ANIMATOR_DURATION_SCALE` to expose a
  `LocalReducedMotion` so motion collapses to instant state changes when the user asked for that.

## Accessibility baked in, not bolted on

- Text contrast at least 4.5:1 (3:1 for large). Touch targets at least 48dp.
- Every status conveyed by colour also carries a text label and a shape or glyph difference.
- Support text scaling to 200% (use sp, avoid fixed-height text boxes) and a list-view alternative
  for any map surface.

## Brand assets (Higgsfield)

Chain to **higgsfield-generate** for the logo, launcher icon concept, onboarding art, and empty-state
illustrations. If the app has a mascot or character, lock it first with **higgsfield-soul-id** and
reuse that soul id on every generation so the character does not drift between screens. Post-process
the launcher into an adaptive icon: a `@drawable` foreground (vector preferred, legible at icon size)
plus a `@color` background, wired through `mipmap-anydpi-v26`.

Write `design.*` and `brand.*` back to the manifest.

## Definition of done

The theme compiles, light and dark both render, and a screenshot (from silva-android-run) is judged
against the tokens. A selected chip showing Material's default lavender instead of the brand primary
is a real finding, not "close enough".
