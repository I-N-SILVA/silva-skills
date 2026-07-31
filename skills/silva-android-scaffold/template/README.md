# Loo Pigeon, Android MVP

> Always knows a spot.

Loo Pigeon is a cheeky, map-first Android app for finding, submitting, and verifying
public toilets. Its scruffy city-pigeon mascot acts as the guide; the product remains
useful under the jokes by making every listing's confirmation age visible.

## Product and identity

- **Name:** Loo Pigeon
- **Package:** `com.loopigeon.app`
- **Voice:** playful, useful, concise; never vague about trust or access
- **Palette:** chunky aqua, coral accents, warm porcelain surfaces, ink-black outlines
- **Mark:** pigeon head nested in a map pin, legible at launcher-icon size
- **Brand assets:** [`docs/brand/loo-pigeon-logo.svg`](docs/brand/loo-pigeon-logo.svg) and
  [`docs/brand/loo-pigeon-concept.png`](docs/brand/loo-pigeon-concept.png)

## Architecture

The app is a single Android module with clear package boundaries:

- `feature/`, Compose screens and Hilt view models; screen state is exposed as `StateFlow`
- `domain/`, platform-independent facility, freshness, distance, and verification rules
- `data/`, Room entities/DAO, mappers, repository, seed data, and remote API contracts
- `navigation/`, the type-safe route graph and top-level flow
- `ui/`, reusable components and the Loo Pigeon design system
- `util/`, narrow Android platform helpers such as best-effort device location

Room is the offline-first source of truth. Screens observe repository flows; writes update
Room immediately. A remote sync implementation can be added behind the repository without
changing Compose screens. See [`docs/architecture.md`](docs/architecture.md) for boundaries,
data flow, testing strategy, and the backend path.

## Stack

Kotlin 2.1, Jetpack Compose Material 3, Navigation Compose, Hilt, Room, WorkManager,
Retrofit/OkHttp, kotlinx.serialization, DataStore, Coil 3, MapLibre, and CameraX.
Minimum SDK 26; compile/target SDK 36.

## Implemented

- MapLibre home map with real facility markers, filters, nearby cards, and location centering
- Facility detail, directions hand-off, save, verification, and issue reporting
- Five-step add-a-spot flow with local persistence and process-safe draft/step restoration
- First-run onboarding with contextual location permission
- Room-backed London seed data and visible confirmation-freshness states
- Light/dark semantic design tokens, accessibility labels, and reduced-motion handling
- Branded adaptive launcher icon, wordmark concept, playful copy, and `LooPigeonTheme`
- Unit tests for confirmation rules and geospatial behavior

## Deliberately still behind interfaces

- Supabase/PostGIS backend, authentication, moderation queue, and production sync
- WorkManager retry queue for offline remote writes
- CameraX evidence capture and signed photo upload
- Custom production MapLibre style/tiles and persisted user filters
- Formal map/list accessibility toggle and a draggable facility-detail sheet

## Setup

Requirements: JDK 17 or 21 and Android SDK 36. Android Studio is optional; the command-line
SDK works too.

1. Copy `local.properties.example` to `local.properties`.
2. Set `sdk.dir`; optionally add `MAPTILER_KEY`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY`.
3. Keep those local values out of source control.

Build and verify:

```bash
./gradlew lintDebug testDebugUnitTest assembleDebug
```

Install on a connected device or running emulator:

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.loopigeon.app.debug/com.loopigeon.app.MainActivity
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`.
