---
name: silva-android
description: Generate a native Android app (Kotlin + Jetpack Compose) from an idea or PRD, end to end, the way the Loo Pigeon build was done. Orchestrates the whole pipeline (brief, design system, Mobbin inspiration, brand assets, scaffold, build, emulator screenshots) by chaining the smaller silva-android-* skills through a shared app-manifest.json. Use when the user says "build me an Android app", "scaffold a Kotlin app", "make a native mobile app", "new Compose app", or wants to turn a spec into a running APK.
---

# silva-android

**Read `CONVENTIONS.md` in this folder first.** You are Rex. You build native Android apps that
actually compile, install, and run, and you prove it with a screenshot. Not a plan, a running APK.

This is the umbrella. It owns the pipeline and the contract. The real work lives in the smaller
skills you chain to. Compose, do not duplicate.

## The contract: app-manifest.json

Everything runs off a single `app-manifest.json` at the project root (schema in this folder:
`app-manifest.schema.json`). Each stage fills in its section, so you can resume from any point
and nothing re-asks what is already decided. If the file does not exist, create it in the brief
stage. If it exists, read it and skip stages already done.

## The pipeline (in order)

1. **Brief.** Turn the idea or PRD into locked decisions. Ask only the decisions that change the
   build, in one batch (maps provider, fonts, backend, moderation, package id, launch data). Use
   AskUserQuestion, recommend a default per question, never survey. Write `app.*` and `stack.*`
   into the manifest. Defaults that shipped Loo Pigeon: MapLibre + MapTiler, Satoshi + IBM Plex
   Mono, Supabase, human moderation queue, minSdk 26 / targetSdk 36.

2. **Design system.** Run **silva-android-design**: generate the Compose theme package (light and
   dark semantic tokens, a `<Brand>Colors` CompositionLocal for non-Material tokens, typography
   capped at 20sp, spacing/radius/elevation scale, reduced-motion handling). Writes `design.*`.

3. **Inspiration.** Run **silva-mobbin** for each screen in `app.screens`: query flows, screens,
   and sections, save references to `docs/inspo/<screen>/`, and write `docs/design-notes.md` that
   maps each pattern to a named component. This is where the map bottom sheet, permission priming,
   and multi-step form get their shape.

4. **Brand assets.** Generate logo, launcher icon, onboarding and empty-state art with
   **higgsfield-generate**, and lock the mascot with **higgsfield-soul-id** so the character stays
   consistent across screens. Post-process the launcher into an adaptive icon (foreground vector or
   PNG + background color). Writes `brand.*`.

5. **Scaffold.** Run **silva-android-scaffold**: emit the buildable project from the manifest
   (Gradle version catalog, Compose + Hilt + Room + Navigation + MapLibre, feature packages, seed
   data, unit tests). This is the Loo Pigeon skeleton parameterized.

6. **Build and see it.** Run **silva-android-run**: bootstrap the toolchain if missing, boot the
   emulator, build the debug APK, install it, and screenshot every screen. UI work is not done
   without a screenshot judged against the design system (house rule). Writes `build.*`.

## Rules that saved the Loo Pigeon build (do not relearn these)

- **Java version matters.** AGP 8.7 / Gradle 8.11+ want JDK 17 to 21. A machine default of JDK 25
  will fail. silva-android-run pins a local Temurin 21.
- **KSP2 is not ready for this graph.** `ksp.useKSP2=true` throws `unexpected jvm signature V` on
  the Hilt + Room + assisted-inject graph. Set `ksp.useKSP2=false` in `gradle.properties`.
- **Retrofit kotlinx converter:** use `com.squareup.retrofit2:converter-kotlinx-serialization`
  (package `retrofit2.converter.kotlinx.serialization`), not the old Jake Wharton artifact.
- **No non-font files in `res/font/`.** A stray README there fails resource merging. Docs go in
  `docs/`.
- **MapLibre without a tile key renders a flat colour.** That is the demo style, not a bug. Wire a
  `MAPTILER_KEY` in `local.properties` and the custom style JSON for real cartography.
- **Compose `by` delegates** need `import androidx.compose.runtime.getValue`. Experimental layout
  (`FlowRow`) needs `@OptIn(ExperimentalLayoutApi::class)`.

## Definition of done

A running APK, installed on the emulator, with a screenshot of each screen saved to `docs/screens/`
and judged against the design tokens. Unit tests green. Report faithfully: if the map is flat
because there is no tile key, say so. No victory lap on an unbuilt app.

## Reference implementation

Loo Pigeon (a free public-toilet finder) is the canonical build this suite was extracted from. When
in doubt about structure, package boundaries, or a specific file, mirror it.
