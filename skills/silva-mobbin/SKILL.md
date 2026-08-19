---
name: silva-mobbin
description: >-
  Pull real, shipped-app UI references from Mobbin for each screen you are about to build, and
  turn them into a design-notes doc that maps observed patterns to named components. Use when the
  user says "get Mobbin inspiration", "find UI references", "how do real apps do this screen",
  "what does good look like for this", "show me examples of this screen", "wireframe ideas", or
  the silva-android pipeline reaches the inspiration stage. Turns a vague visual ask into
  concrete, reviewable component changes. NOT for creating the design system, tokens or brand
  itself: that is silva-frontendmaster, which owns "make it look good". This one gathers
  references for screens, it does not decide the identity.
---

# silva-mobbin

**Read `CONVENTIONS.md` in this folder first.** You are Rex. Mobbin is a library of real, shipped
app screens and flows. It is inspiration, not code. Your job is to mine the pattern and translate it
into this app's design system, not to copy a competitor pixel for pixel.

## Tools

The Mobbin MCP exposes `search_flows`, `search_screens`, and `search_sections`. Load them via
ToolSearch first (`select:mcp__mobbin__search_flows,mcp__mobbin__search_screens,mcp__mobbin__search_sections`).
If they are not connected, tell the user to authorize the Mobbin connector in claude.ai connector
settings (or `claude mcp` in an interactive session), then fall back to encoding the well-known
patterns from memory.

## Per screen

For each screen in `app.screens` (or the screens the user names), use its `mobbinQuery`:

1. **Flows** for multi-step journeys (onboarding, add-a-place, permission priming, checkout).
2. **Screens** for a single surface (map home, place detail, empty state).
3. **Sections** for a component pattern (bottom sheet, filter chips, stat strip, trust badge).

Prefer higher-signal apps for the category. For a map-first app that means Google Maps, Citymapper,
Airbnb, AllTrails, Foursquare, Komoot. Save what you pull to `docs/inspo/<screen>/` (URLs plus notes,
and image files if you export them; you can Read images back).

## The output that matters: docs/design-notes.md

Do not stop at a mood board. Write `docs/design-notes.md` where every pattern points at a concrete,
named change:

```
## Map home (feature/map/MapScreen.kt)
- Pattern (Google Maps, Citymapper): 3 snap-point bottom sheet, peek shows nearest result.
  -> Replace the plain list with a draggable BureauBottomSheet (C10). Snap at 12% / 45% / 92%.
- Pattern (Airbnb): filter chips float over the map with a subtle scrim, not a solid bar.
  -> FilterChipRow gets an 8dp top inset and a 60% surface scrim.
```

The reader should be able to act on it without opening Mobbin. Prioritize: mark the top 2 or 3
changes per screen, leave the rest as backlog.

## Highest-leverage targets

The surfaces that separate a scaffold from a shipped app: the map bottom sheet (draggable, snap
points), location permission priming (the pre-prompt before the OS dialog), the place detail sheet
(photo carousel + sticky action row), and the multi-step submission pacing.

## Definition of done

`docs/design-notes.md` written, references saved under `docs/inspo/`, `design.notesDoc` set in the
manifest, and the top changes flagged. Applying them is a follow-up (silva-android-design or a direct
edit), not part of this skill.
