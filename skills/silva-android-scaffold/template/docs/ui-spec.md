# Loo Pigeon, Compose UI Spec

Grounded in what already exists: the `Facility` domain model (`domain/model/Facility.kt`),
the confirmation-freshness logic (`domain/ConfirmationStatus.kt`), the geofence rule
(`domain/Geo.kt`), and the four components already built (`FacilityPin`, `AttributePill`,
`StatusStrip`, `VerificationStamp`) plus the Loo Pigeon design tokens (`PigeonColors`, `Space`,
`Radius`, `Elevation`, `PigeonTypography`). Nothing below invents a new visual language,
it routes Mobbin reference patterns through the one that's already there.

## 0. Build blocker

`MainActivity.kt` already calls `com.loopigeon.app.navigation.LooPigeonNavHost`, that
package doesn't exist yet, so the app doesn't currently compile. Section 3 defines exactly
what it needs. This is the first thing to build, before any screen.

---

## 1. Reference library

Curated from Mobbin, organized by the screen they inform. Open any link to see the full
gallery, these are jumping-off points for interaction pattern, not literal visuals (the
Loo Pigeon has its own aqua/coral/green/yellow language, IBM Plex Mono metadata, 20sp type cap).

### Map + nearby list (Home), your two favorites lead here
- ⭐ [Lyft, "Find a store" flow](https://mobbin.com/flows/67e10576-f35e-4a22-8471-95a5d66ad0fe), full-bleed map, pins, tap → bottom sheet slides up with detail + primary action. This is the closest existing pattern to "tap a pin, get a Loo Pigeon card."
- ⭐ [Snapchat, Search places flow](https://mobbin.com/flows/743f1e0f-d868-4d24-bfd3-bad9ae93731e), search bar → horizontal filter-chip row (Favorites/Restaurants/Cafes/Parks) → scrollable result list with photo, name, tags, distance. The filter-chip row maps almost directly onto `AttributePill` used in a selectable mode (Free / Open now / Step-free / Baby changing).
- [Karrot (Daangn), Location details flow](https://mobbin.com/flows/6ec50974-c797-42bf-afb2-2165145e10b4), clustered pins at zoom-out, individual pins at zoom-in
- [Tesla Robotaxi, map + list screen](https://mobbin.com/screens/6b6f38d1-fd46-4d90-8e18-41538814d7b2), minimal chrome, list docked under map
- [CVS Health, store locator list](https://mobbin.com/screens/9ab883b3-395d-4d2b-bf63-a8fbc07b62e6), map↔list toggle button, worth stealing for the segmented control

### Facility detail (bottom sheet / expanded card)
- [Apple Maps, place card](https://mobbin.com/screens/6953954a-2b88-449b-b889-f68e38685b57), amenities list + directions/call row
- [Grab, detail with photos, hours, save](https://mobbin.com/screens/c6d503a6-eeab-440a-aae0-c53bf539ecfc)
- [Beli, score card + photo grid](https://mobbin.com/screens/9fcaacf8-9a73-400c-b52f-84b18c1caa03), closest existing pattern for a numeric "cleanliness" score
- [Swarm, photo-first detail with tips](https://mobbin.com/screens/8c0200d7-a4b7-4dee-9b66-fade867864b2)

### Report an issue (maps to `ReportReason` enum)
- [Apple Maps, "Report an Issue" flow](https://mobbin.com/flows/4df8c077-6be3-4c00-b4aa-9039385f7f49), category list → send → thank-you confirmation. This is almost a 1:1 template for the app report flow.

### Submit / add a facility (camera + location tag)
- [Citizen, photo upload flow](https://mobbin.com/flows/f5f8b2ea-e859-4a68-ae92-f2f4fd2c41e9), camera capture attached to a live map pin
- [Instagram, adding a location to a post](https://mobbin.com/flows/cc5df83c-be17-43af-98ac-5cbaba30d96f), location search/tag pattern

---

## 2. Package layout to build

Additions to `com.loopigeon.app`, following the existing `domain` / `ui.components` /
`ui.theme` split:

```
navigation/
  PigeonDestinations.kt      sealed Route class (Map, FacilityDetail, Confirm, Report, Submit, Onboarding)
  LooPigeonNavHost.kt            NavHost wiring the above, the missing piece MainActivity needs

ui/screens/map/
  MapScreen.kt                 Home: MapLibre + search + filter chips + bottom sheet list
  MapViewModel.kt
  MapUiState.kt                camera position, visible facilities, active filters, sheet state

ui/screens/detail/
  FacilityDetailSheet.kt        expanded bottom-sheet content (not a full-screen route)
  FacilityDetailViewModel.kt

ui/screens/confirm/
  ConfirmPresenceSheet.kt       "Confirm you're here", field vs remote, per Geo.FIELD_CONFIRM_RADIUS_M
  ConfirmPresenceViewModel.kt

ui/screens/report/
  ReportIssueScreen.kt          ReportReason picker + note + submit
  ReportIssueViewModel.kt

ui/screens/submit/
  AddFacilityScreen.kt          multi-step: location -> details -> access -> photo -> review
  AddFacilityViewModel.kt
  steps/LocationStep.kt
  steps/DetailsStep.kt
  steps/AccessStep.kt
  steps/PhotoStep.kt
  steps/ReviewStep.kt

ui/screens/onboarding/
  OnboardingScreen.kt            location + camera rationale, playful Pigeon copy
```

---

## 3. Navigation graph (Section 0's blocker)

```
Route.Map (start destination)
  -> tapping a pin does NOT navigate; it opens FacilityDetailSheet as a modal
     bottom sheet over Map (shared nav-suite / ModalBottomSheet, not a new route)
  -> FacilityDetailSheet "Confirm you're here"   -> ConfirmPresenceSheet (nested sheet or dialog)
  -> FacilityDetailSheet "Report an issue"        -> Route.Report(facilityId)
  -> Map's FAB "Add a facility"                   -> Route.Submit
  -> First launch (no location/camera permission granted yet) -> Route.Onboarding, then Map
```

Keeping facility detail as a bottom sheet rather than a route (per the Lyft/Snapchat
reference) means map camera state survives the interaction, no re-fetch, no jank when
dismissing. Only Report and Submit get real back-stack entries, since those are
multi-step, interruptible flows a user might abandon and return to later (offline
queue via WorkManager, per `LooPigeonApp`'s worker factory setup).

---

## 4. Screen specs

### 4.1 Map (Home)
**References:** Lyft find-a-store, Snapchat search places, Tesla Robotaxi.

- Full-bleed MapLibre `MapView` (AndroidView interop), pins rendered via `FacilityPin`
  snapshotted to bitmaps (already designed for this in the component's doc comment).
- Floating search bar, top, `Space.lg` inset, tapping expands into the Snapchat-style
  search overlay with recents/suggestions.
- Below the search bar: horizontal scrollable row of `AttributePill` used as **toggle
  filters**, Free, Open now, Step-free, Baby changing. This requires a small addition
  to `AttributePill`: an `isSelected` param that swaps `colors.surface` for a filled
  `tone` background when active (currently the component only supports an unselected
  outlined look).
- Bottom: a persistent draggable sheet (Material3 `BottomSheetScaffold`, peek height ~
  one list row) listing nearby facilities, closest first. Each row is a new
  `FacilityListItem` component: `FacilityPin` (small) + name + area + `StatusStrip` +
  distance in `PigeonMono`. Dragging the sheet up to full height is the "list view";
  down to peek is "map view", this replaces a separate map/list toggle button (simpler
  than CVS's segmented control, same effect).
- Empty/loading states: MapLibre tile load + Room-cached facilities means the list can
  populate before the map does, show cached data immediately, never a blank spinner
  over the whole screen.

### 4.2 Facility detail (bottom sheet content)
**References:** Apple Maps place card, Grab detail, Beli score card, Swarm.

Content, top to bottom:
1. Photo carousel (`PhotoRef` list), new `PhotoCarousel` component, falls back to a
   flat placeholder tile (surfaceAlt) when `photos` is empty rather than a stock photo.
2. Name (`titleLarge`, the 20sp cap) + area, `VerificationStamp` pinned top-right using
   `ConfirmationStatus` → tone mapping already defined in `ConfirmationRules.label`.
3. `StatusStrip` (already built, reuse as-is).
4. Condition profile, if present, cleanliness (1-5) and findability (1-5) as a small
   new `ConditionMeter` component (five dots/ticks, never color-only per the pill rule),
   queue likelihood as a plain `AttributePill` (LOW/MEDIUM/HIGH -> GREEN/YELLOW/CORAL).
5. `entryNote` (140-char access note) in body text, if present.
6. `RelativeTime.lastConfirmed(...)` in `PigeonMono`, small, muted.
7. Actions row: "Confirm you're here" (primary), "Report an issue" (secondary/text),
   "Directions" (opens external maps intent, no in-app routing needed for v1).

### 4.3 Confirm presence
**Domain tie-in:** `Geo.FIELD_CONFIRM_RADIUS_M` / `Geo.verificationKindFor`.

- On open, compute distance from current location to the facility.
- If ≤150m: single-tap "Confirm, field verified" -> `VerificationKind.FIELD_CONFIRM`,
  stamps immediately with the `VerificationStamp` ink-spread animation (already built),
  tone `CONFIRMED`.
- If >150m: same action is relabeled "Confirm from memory" -> `VerificationKind.REMOTE_CONFIRM`,
  stamp tone `PENDING` until enough remote confirms accumulate (server-side threshold,
  UI just needs to render whatever `FacilityStatus`/`ConfirmationStatus` comes back).
- This distinction should be visible before the user taps, not discovered after, the
  Loo Pigeon voice makes the mechanism transparent rather than hiding it as "magic."

### 4.4 Report an issue
**Domain tie-in:** `ReportReason` enum. **Reference:** Apple Maps report-an-issue flow.

- List of six reasons as tappable rows (not a dropdown, matches Apple Maps reference
  exactly): Closed for good, Temporarily closed, Now requires purchase, Access
  restricted, Wrong location, Not accessible.
- Optional note field, 140-char cap enforced live (matches `entryNote`'s existing limit
  elsewhere in the model, consistent cap across the app).
- Submit -> queued via WorkManager if offline, confirmation screen with a `PENDING`-tone
  `VerificationStamp` reading "REPORT ON RECORD" (in-voice for "thanks, submitted").

### 4.5 Add a facility
**Reference:** Citizen photo-upload flow, Instagram location-tag flow.

Five-step flow (linear, back-navigable, state held in one `AddFacilityViewModel` /
`SavedStateHandle` so process death doesn't lose a half-finished submission):
1. **Location**, drop pin on a mini map (defaults to current location) or search.
2. **Details**, name, `VenueType` picker (chip row, reuse `AttributePill`), area.
3. **Access**, the `AccessProfile` fields as toggles: free/requires purchase/staff
   permission/code, gender-neutral, step-free, baby changing, radar key, opening hours,
   entry note (140 chars).
4. **Photo**, CameraX capture (optional, skippable), permission already declared in
   the manifest.
5. **Review**, full `FacilityDetailSheet`-style preview before submit, so what gets
   submitted is what the submitter will see rendered back, no surprises.

New facilities land as `FacilityStatus.UNDER_REVIEW`, the detail sheet must render
that state clearly (the "Under review" `AttributePill` in `StatusStrip` already handles
this) rather than looking indistinguishable from a confirmed listing.

### 4.6 Onboarding
- Two permission asks: location ("route you to the nearest verified facility") and
  camera ("attach photo evidence when you submit or report"). Ask contextually rather
  than both up front is also defensible, recommend asking location on first Map
  launch and camera only when the user first opens the photo step, since camera isn't
  needed to just browse.

---

## 5. New components needed (beyond the existing four)

| Component | Used by | Notes |
|---|---|---|
| `FacilityListItem` | Map bottom sheet | `FacilityPin` + name/area + `StatusStrip` + distance |
| `PhotoCarousel` | Facility detail, Review step | empty-state uses `surfaceAlt`, never a stock photo |
| `ConditionMeter` | Facility detail | 1-5 dot/tick meter for cleanliness + findability, label always present |
| `SelectableAttributePill` (or extend `AttributePill` with `isSelected`) | Map filter row, Add-facility venue picker | fill vs outline, still label-carried |
| `StepIndicator` | Add-facility flow | 5-step progress, Pigeon mono numerals fit the aesthetic well |
| `ReportReasonRow` | Report screen | tappable row, not a dropdown |

---

## 6. Brainstormed ideas & flows

Kept in the app's deadpan-civic voice, extending what's already there, not
gamifying it into something the existing tone would reject.

- **"Nearest confirmed" quick action**, a one-tap shortcut from the map's app bar that
  re-centers and zooms to the single closest `CONFIRMED` (not just `STANDARD`) facility.
  Solves the actual urgent use case without a separate screen.
- **Challenge resolution view**, right now `CHALLENGED` just renders a slashed pin.
  Worth a dedicated small screen showing *why* it's challenged (which `ReportReason`s
  triggered it) and letting a nearby user resolve it with a field confirm, turns a
  dead-end status into an action.
- **"Field Agent" framing for confirms**, lean into the pigeon-guide conceit: confirms
  within the 150m geofence could literally be labeled "Field Agent Report" vs "Desk
  Report" for remote ones, reinforcing why one counts more than the other without
  needing a tooltip.
- **Offline queue indicator**, since WorkManager is already wired for submission
  uploads, surface a small persistent strip ("2 reports pending flock review, will
  submit when connected") rather than letting queued submissions vanish silently.
- **Widget / quick tile**, Android home-screen widget showing distance + status to the
  nearest confirmed facility, no app open required. High-value for the core "I need one
  now" moment; low build cost relative to payoff.
- **Transit-station bulk view**, `VenueType.STATION` facilities clustered at zoom-out
  could get a distinct pin treatment (a small station glyph) since stations often have
  multiple facilities (platforms) worth surfacing as a group rather than N overlapping pins.
- **Share a pin**, deep link to a specific facility (`loopigeon://facility/{id}`)
  so "there's a free one near the station, here" is a text message, not a screenshot.
- **Accessibility filter preset**, a single toggle in the filter row that combines
  step-free + gender-neutral + radar-key rather than three separate taps, for users who
  always need all three.

---

## Suggested build order

1. `navigation/` package, unblocks compilation.
2. Map screen (static, mock data), validates the map+list interaction against the
   Lyft/Snapchat references before wiring real data.
3. Facility detail sheet, second-highest-traffic screen, reuses the most existing
   components (`StatusStrip`, `VerificationStamp`).
4. Confirm presence, small, high domain-logic value (proves the geofence rule end to end).
5. Report, template is nearly 1:1 with the Apple Maps reference, fast to build.
6. Add facility, longest flow, do last once the patterns above are proven.
7. Onboarding, trivial once permission-gated screens above define what they need.
