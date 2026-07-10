# Lumen Design System

**North star: Linear × Raycast.** A serious instrument, not a toy — dark-first,
dense, quiet, fast. The interface recedes so the *content* (your scene, your
Look) is the loudest thing on screen. Every pixel of chrome earns its place.

Tokens live in [`tokens.css`](./tokens.css). Inspiration and component sourcing
live in [`INSPIRATION.md`](./INSPIRATION.md). The `lumen-frontend` agent
(`.claude/agents/lumen-frontend.md`) builds against this document.

---

## 1. The two-surface rule (read this first)

We have two front-ends with **different jobs and different aesthetics**. Using
the wrong vocabulary on the wrong surface is the #1 way to look amateur.

| | **Desktop editor** (`apps/desktop`) | **Web** (`apps/web` — gallery, share, marketing) |
|---|---|---|
| Job | Get work done, fast, for hours | Seduce in 5 seconds, get the click |
| Feel | Linear/Raycast: dense, calm, precise | Expressive: motion, depth, gradients |
| Motion | Micro only (hover/press/enter). Never decorative. | Hero motion welcome (spotlight, shimmer, parallax) |
| Density | High — 13px base, tight rows | Airy — big type, whitespace |
| Sources | shadcn/ui + Radix + Lucide | shadcn + Magic UI + Aceternity + Cult UI |

If a component is flashy, it belongs on the web. If it's a control, it belongs
in the editor and must be quiet. When in doubt: **the editor is Linear; the
landing page is a launch film.**

## 2. Color

- **Dark is the designed mode.** Light is a port, not the source of truth.
- **One accent.** Peach (`--accent`) carries from the default Look so the brand
  and the product feel continuous. Never introduce a second accent hue for
  decoration; use the semantic status colors (`--success/--warning/--danger`)
  only for their meaning.
- **Hierarchy comes from the surface ladder + text ramp, not from borders.**
  Four surfaces (`--surface-0…3`), four text levels (`--text-1…3` + disabled).
  Borders are hairlines that *separate*, never *shout*.
- **Never pure white on pure black** — `--text-1` is `#ececf1` on `--surface-0`
  `#0b0b0f`. Softer, less eye-strain, more premium.
- **Chrome tokens ≠ Look tokens.** `tokens.css` themes the *app*. A Look's
  `tokens.color` themes the *canvas content*. They must never cross.

Contrast: body text ≥ 4.5:1, large/secondary ≥ 3:1. `--text-3` is for metadata
only, never for anything a user must read to act.

## 3. Typography

- **Inter** for UI (enable `ss03`), a mono for numbers, keycaps, timecodes,
  bitrates — anything tabular.
- **Dense base: 13px** (`--text-base`), not 16. This is a pro tool.
- **Negative tracking at display sizes** (`--tracking-display: -0.02em`) for
  pressure/density; **positive tracking at caption sizes** (`--tracking-caps`)
  so tiny metadata stays scannable. (Straight from Raycast's playbook.)
- Weight does the work: 400 body, 500 labels, 600 headings. Rarely 700.

## 4. Space, radius, elevation

- **4px spacing base.** Compose from the `--space-*` ramp; don't invent values.
- **Radius band 5–16px.** Keycaps/badges `--radius-xs/sm`, cards `--radius-md`,
  sheets/modals `--radius-lg`. Consistency of radius is a huge part of "clean."
- **Elevation = border + faint shadow**, not big drop shadows. Dark UIs read
  depth from a lighter border and a low-spread shadow (`--shadow-md`), not blur.

## 5. Motion

- **Fast and physical.** `--dur-1` (90ms) for hover/press, `--dur-2` (160ms) for
  most enter/exit. If a user waits on an animation to use a control, it's too slow.
- **Springs for direct manipulation** (dragging the webcam, zoom handles),
  **eases for chrome** (panels, menus). The scene-engine spring already governs
  canvas motion; UI chrome uses `--ease-out`.
- **Respect `prefers-reduced-motion`** — tokens already zero out durations.
- Motion communicates causality (where did this come from, where did it go). It
  is never decoration *in the editor*.

## 6. Components (conventions)

- **Contextual over modal.** Following Figma/Screen Studio: when a user selects a
  layer, its controls appear on/near it — not in a giant settings panel. The
  OpenScreen 2,200-line `SettingsPanel` is the anti-pattern we're deleting.
- **Command palette (⌘K) is a first-class navigation surface**, not an add-on.
- **Every interactive element has a visible focus ring** (`--ring`) and a hover
  and a press state. No dead-feeling controls.
- **One primary action per view.** The Record / Go Live button is *the* accent
  fill; everything else is ghost/secondary so the eye knows where to go.
- **Empty states never blank.** Show the finished-looking thing (a demo Look,
  a sample recording) immediately — the first session should end in a share.
- Icons: **Lucide**, 1.5px stroke, sized to the type (16px in 13px rows).

## 7. Accessibility (non-negotiable)

- Keyboard-operable everything; visible focus always; logical tab order.
- Contrast per §2. Don't encode meaning in color alone (pair the live dot with
  a label).
- Hit targets ≥ 28px in dense rows, ≥ 36px for primary actions.
- Honor reduced-motion and forced-colors.

## 8. How this maps to Tailwind/shadcn (when we adopt it)

Each token becomes a `theme.extend` entry (`colors.surface.0`, `borderRadius.md`,
`transitionTimingFunction.out`, …), so `tokens.css` is the single source of truth
whether or not Tailwind is present. shadcn components get restyled by pointing
their CSS variables at ours. Nothing here is thrown away in that migration — it's
the reason we chose framework-agnostic tokens first.
