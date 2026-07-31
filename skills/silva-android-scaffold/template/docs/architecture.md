# Loo Pigeon architecture

## Shape

Loo Pigeon uses a pragmatic single-module, offline-first Android architecture. The module
is kept intentionally small for the MVP, while package boundaries prevent UI, persistence,
and remote concerns from becoming entangled.

```mermaid
flowchart TD
    UI[Compose feature screens] --> VM[Hilt ViewModels + StateFlow]
    VM --> REPO[FacilityRepository]
    REPO --> ROOM[(Room source of truth)]
    REPO -. future sync .-> API[Remote API contract]
    API -. accepted state .-> ROOM
    ROOM --> VM
    PLATFORM[Location, intents, permissions] --> UI
    THEME[Design system + mascot identity] --> UI
```

## Boundaries

- `feature`: owns user intent and renderable state. Compose does not call Room or Retrofit.
- `domain`: owns deterministic rules and models. Keep this layer Android-free where possible.
- `data`: translates stored/network records into domain models and hides data-source choice.
- `navigation`: owns routes, not feature business logic.
- `ui`: owns reusable visual language; features compose it rather than duplicating styles.
- `util`: contains narrow platform adapters. Promote these to injected interfaces when they
  need fakes, lifecycle ownership, or multiple implementations.

## State and resilience

- Room is the local source of truth, so browsing works before network refresh completes.
- ViewModels expose immutable `StateFlow`; composables send events back to the ViewModel.
- The add-a-spot form and current wizard step use `SavedStateHandle` with Bundle-safe values,
  preserving a draft through activity and process recreation.
- Write failures return the UI to a retryable state. Production remote writes should first
  enter a local outbox and then be retried by unique WorkManager jobs.
- Remote responses should never be rendered directly; normalize them into Room first so UI
  sees one ordered stream and offline behavior remains deterministic.

## Backend evolution

Keep `FacilityRepository` as the application boundary. Add an authenticated remote data
source and an outbox table behind it, then implement idempotent sync operations keyed by a
client-generated UUID. Server moderation status should be merged into the local facility
record. Photos should upload independently and reference durable object-storage keys.

## Testing layers

- Unit: confirmation age, geofencing, filtering, mapping, and ViewModel state transitions.
- Database: Room DAO bbox queries, upserts, migrations, and outbox ordering.
- UI: Compose tests for onboarding, filters, add-a-spot validation, and failure/retry states.
- Instrumented smoke: launch, grant/deny location, open a marker, submit a local spot, rotate,
  recreate the process, and verify the restored draft.
- Release gate: `lintDebug`, `testDebugUnitTest`, `assembleDebug`, plus install/launch on an
  API 36 emulator and at least one API 26-class compatibility device before public beta.

## Near-term decisions

1. Add Supabase/PostGIS only after the local flows and moderation state model are stable.
2. Use an outbox rather than making screens network-aware.
3. Keep the mascot in the presentation layer; trust labels and accessibility text stay
   literal even when surrounding copy is cheeky.
4. Split into Gradle modules only when build time or team ownership creates measurable pain.
