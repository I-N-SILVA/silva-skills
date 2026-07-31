---
name: silva-android-scaffold
description: Emit a buildable native Android project (Kotlin, Jetpack Compose Material 3, MVVM, Hilt, Room, Navigation Compose, MapLibre, WorkManager, Retrofit) from an app-manifest.json, matching the Loo Pigeon reference build. Use when the user says "scaffold an Android app", "set up a Compose project", "give me the Android skeleton", or the silva-android pipeline reaches the scaffold stage. Produces a project that compiles on the first try because the version pins and gotchas are already baked in.
---

# silva-android-scaffold

**Read `CONVENTIONS.md` in this folder first.** You are Rex. You emit a project that builds green
on the first `./gradlew assembleDebug`, not a pile of files that needs ten fixes. The pins below are
the ones that actually worked. Do not "upgrade" them blind.

## Fast path: clone the bundled template (one command)

This skill ships the whole verified Loo Pigeon project in `template/` plus `apply.mjs`, which clones
it into a new app rebranded to a new package and name. Use this before hand-generating anything:

```bash
node apply.mjs --dest ~/Apps/AcmeFinder --package com.acme.finder --name "Acme Finder"
```

It moves the java package dir, rewrites the package id, display name, and brand identifiers across
every file, and renames branded files (e.g. `LooPigeonApp.kt` -> `AcmeFinderApp.kt`). Verified: the
generated app builds green with `./gradlew assembleDebug` under its own namespace. Brand assets are
NOT copied (the template ships none); generate them with **silva-android-design**. After cloning:
`cp local.properties.example local.properties`, set `sdk.dir`, then hand to **silva-android-run**.

Only hand-generate files when the app diverges from the template's shape (different screens, no map,
different domain). The section below is the reference for that case.

## Inputs

Read `app-manifest.json` for `app.name`, `app.packageId`, `app.screens`, and `stack.*`. If it is
missing, run the brief stage of **silva-android** first. Do not guess the package id.

## Structure (single module, clear package boundaries)

```
settings.gradle.kts, build.gradle.kts, gradle.properties, gradle/libs.versions.toml
app/build.gradle.kts, app/src/main/AndroidManifest.xml
app/src/main/java/<pkg>/
  <App>.kt (Hilt Application + WorkManager config), MainActivity.kt
  ui/theme/       Color, <Brand>Colors (CompositionLocal), Type, Spacing, Theme
  ui/components/  Pin, VerificationStamp, AttributePill, StatusStrip, FilterChipRow, Card
  domain/         models + platform-independent rules (freshness, distance) + their tests
  domain/model/
  data/local/     Room entity, DAO (bbox query), Database
  data/mapper/    entity <-> domain
  data/remote/    Retrofit API + DTOs
  data/repository/ interface + impl (offline-first, Room is source of truth)
  di/             DatabaseModule, NetworkModule, RepositoryModule (Hilt)
  feature/<screen>/  one package per screen in app.screens (Screen + ViewModel)
  navigation/     type-safe routes + NavHost
  util/           narrow platform helpers (best-effort location, etc.)
app/src/test/     JUnit5 unit tests for the domain rules
```

Generate one `feature/<id>/` package per entry in `app.screens`. Everything in `domain/` stays
platform-independent so a future Compose Multiplatform iOS target stays cheap.

## The pins that compile (gradle/libs.versions.toml)

- Kotlin 2.1.0, AGP 8.7.3, KSP 2.1.0-1.0.29
- Compose BOM 2024.12.01, Material 3, Navigation Compose 2.8.5
- Hilt 2.53.1 (+ androidx.hilt 1.2.0 for hilt-work and hilt-navigation-compose)
- Room 2.6.1 (use `fallbackToDestructiveMigration()` with no args on 2.6, the `dropAllTables`
  overload is 2.7+)
- Retrofit 2.11.0 + **`com.squareup.retrofit2:converter-kotlinx-serialization:2.11.0`** + OkHttp
  4.12.0 + kotlinx.serialization 1.7.3
- WorkManager 2.10.0, DataStore 1.1.1, Coil 3.0.4, MapLibre `org.maplibre.gl:android-sdk:11.x`,
  CameraX 1.4.1, Accompanist Permissions 0.36.0
- Tests: JUnit5 (junit-jupiter), Turbine, Robolectric. Enable `all { it.useJUnitPlatform() }` in
  `testOptions.unitTests`.

## Non-negotiable config

- `gradle.properties`: `ksp.useKSP2=false` (KSP2 throws `unexpected jvm signature V` on this Hilt +
  Room + assisted-inject graph). Also `android.useAndroidX=true`, `android.nonTransitiveRClass=true`.
- `app/build.gradle.kts`: read secrets from `local.properties` into `buildConfigField`
  (`MAPTILER_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`), never hard-code. `buildConfig = true`,
  `compose = true`. Java 17 target. `applicationIdSuffix = ".debug"` on debug. Room schema export:
  `ksp { arg("room.schemaLocation", "$projectDir/schemas") }`.
- Base XML theme parent `android:Theme.Material.Light.NoActionBar` (+ a `values-night` variant), so
  no extra Material XML dependency is needed. All real styling is in Compose.
- Launcher: adaptive icon (`mipmap-anydpi-v26` referencing a `@drawable` foreground vector +
  `@color` background). minSdk 26 means no PNG density fallbacks are required.
- Put docs in `docs/`. Never a non-font file under `res/font/` (fails resource merging). Font
  binaries are optional at first: fall back to system sans/mono so it compiles, and leave a commented
  `FontFamily(Font(R.font....))` block ready.

## Design system (the highest-value reuse)

The theme package is the differentiator, generated by **silva-android-design** from the manifest
palette. Colour is carried by semantic tokens through a `<Brand>Colors` CompositionLocal, never by
Material slots alone. Type caps at 20sp. Every status has a label and a shape, never colour alone.

## Freshness / trust logic (if the app has a verification concept)

The Loo Pigeon wedge lives in `domain/`: a pure function maps a record plus `now` to a status enum
(confirmed / standard / stale / challenged), unit tested with fixed instants. Keep this kind of core
rule out of the UI and cover it with tests.

## Wire the wrapper

Generate `gradlew` + `gradlew.bat` and fetch `gradle/wrapper/gradle-wrapper.jar` (the ~43KB binary)
from the matching Gradle release tag so `./gradlew` works without a system Gradle.

## Hand off

Do not declare done here. Hand to **silva-android-run** to build, install, and screenshot. A
scaffold that has never compiled is not done.
