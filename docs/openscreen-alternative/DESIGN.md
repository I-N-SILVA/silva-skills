# Project Brainstorm & Design: A Better OpenScreen (working title: "Lumen Studio")

> Goal: build an open-source app that records **and** live-streams your screen with
> Screen Studio-level polish, and whose entire visual configuration — backgrounds,
> webcam frame, cursor style, zoom behavior, overlays, alerts — can be **shared as a
> single link or file** ("Looks"), the way you'd share a Figma file or a VS Code theme.
> More customizable and more aesthetic than OBS; simpler than both OBS and Streamlabs.

---

## 1. Where OpenScreen stands today (code audit)

Repo: https://github.com/siddharthvaddem/openscreen — **archived and unmaintained** as of
2026. The README points to a community fork (EtienneLescot/openscreen). This is great
news for us: there is real, proven demand (it trended hard on GitHub) and a vacuum where
the canonical project used to be.

### What it is
A Screen Studio clone: record screen/window + webcam + mic/system audio, then post-edit
with auto-zooms, cursor smoothing, backgrounds, captions, annotations, and export to
MP4/GIF. **It has no live-streaming capability at all** — purely record → edit → export.

### Tech stack (verified from source)
| Layer | Tech |
|---|---|
| Shell | Electron 41 |
| UI | React 18 + Vite + Tailwind + Radix UI, Biome for lint/format |
| Compositing | PIXI.js 8 (WebGL) + pixi-filters (blur, drop shadow, motion blur) |
| Capture | Chromium `getDisplayMedia`/MediaRecorder → WebM, plus native helpers: ScreenCaptureKit (macOS) and Windows Graphics Capture (Windows) |
| Export | WebCodecs via `mediabunny` (mux/demux), streaming decoder + frame renderer |
| Captions | On-device speech-to-text (offline, no upload) |
| i18n | 13 languages |
| Native bridge | Versioned IPC contracts (`native-bridge:invoke`), adapters → services → renderer client |

### What it does well (keep these ideas)
- **The "native bridge" pattern** (`docs/architecture/native-bridge.md`): platform
  adapters → main-process services → one versioned IPC channel → typed renderer client.
  Clean, capability-first, resilient error envelopes. Worth carrying forward.
- **PIXI.js GPU compositing** for preview: the same scene graph concept can drive a
  live-stream compositor, not just a preview.
- **On-device captioning** — privacy-respecting, works offline.
- **Cursor telemetry recorded as data** (positions/clicks captured natively), which is
  why it can re-render smoothed cursors and auto-zooms in post. This
  "record events, not pixels" philosophy is the single most important idea to steal
  and generalize (see §5).
- 4K60 targets, sensible bitrate ladders, `fix-webm-duration` for MediaRecorder quirks.

### Weaknesses / debt (what we fix)
1. **God components.** `VideoEditor.tsx` ≈ 2,960 lines, `SettingsPanel.tsx` ≈ 2,190,
   `VideoPlayback.tsx` ≈ 2,170, `electron/ipc/handlers.ts` ≈ 2,920. No state-management
   library at all — everything is `useState` + prop drilling through massive trees.
   Any new feature (like streaming) would have to be threaded through these monsters.
2. **No schema for persisted projects.** `projectPersistence.ts` hand-normalizes every
   field with regexes and back-compat hacks (e.g. legacy `file://` wallpaper paths).
   A shareable-config feature dies without a versioned, validated schema (zod/JSON
   Schema + migrations).
3. **Recording path is MediaRecorder-first.** VBR WebM with variable frame timing;
   duration must be patched after the fact. Fine for demos, not for a live encoder
   pipeline (streams need CBR, keyframe-interval control, and A/V sync guarantees).
4. **Editor-only architecture.** The render pipeline (frameRenderer/videoExporter)
   assumes offline, pull-based frame rendering. Live streaming needs the same scene
   graph rendered push-based at a fixed tick with real-time deadlines.
5. **Two renderers to keep in sync.** Preview (DOM/PIXI) and export (frameRenderer)
   duplicate layout math (`compositeLayout.ts`, rotation/zoom code) — a classic
   source of "export doesn't match preview" bugs. One compositor should serve
   preview, export, *and* stream.
6. **Electron weight.** ~200MB installs, high idle RAM. Not fatal (OBS-quality capture
   is genuinely easier in Electron/Chromium), but worth a deliberate decision (§6).

---

## 2. Competitive landscape (July 2026)

| Product | Model | Strengths | Gaps we exploit |
|---|---|---|---|
| **Screen Studio** | $29/mo, macOS only | The polish benchmark | Mac-only, closed, no streaming, subscription fatigue |
| **Cap (cap.so)** | Open core, Tauri v2 + Rust + SolidStart | Rust capture crates, instant share links, monorepo discipline | Reliability complaints (desync, RAM spikes); no streaming; sharing = *videos*, not *configs* |
| **OpenScreen** | FOSS, archived | Feature-rich editor, community goodwill | Dead; no streaming; monolith code |
| **OBS Studio** | FOSS | The streaming standard; scene collections import/export (JSON) | Intimidating UX; ugly defaults; overlays are bolted on via browser sources; sharing a *whole look* means emailing JSON files + missing assets |
| **Streamlabs / StreamElements** | Freemium SaaS | Overlay themes, alert widgets, one-click overlay install via share URLs/codes | Heavy, ad/upsell-laden, overlays live in *their* cloud as browser sources; config still fragmented across OBS + their dashboard |
| **Meld Studio** | Free, native GPU app | Modern drag-drop UI, built-in alerts/widgets, imports OBS scenes — proof the "prettier OBS" thesis works | Closed source; no recorder/editor side; no community marketplace of shareable configs |

**The gap nobody fills:** one open-source app where *the same beautiful scene* serves
recording (demos) **and** live streaming (Twitch/YouTube), and where that scene — the
complete aesthetic identity — is a portable, versioned, remixable artifact you can share
with a link. StreamElements share-URLs and OBS scene-collection JSON prove people
desperately want this; both are half-solutions (platform-locked links, or JSON with
broken asset paths).

---

## 3. Product vision

**Three modes, one scene graph:**

1. **Record** — OpenScreen/Screen Studio territory: capture, auto-zoom, edit, export.
2. **Stream** — go live to Twitch/YouTube/Kick/RTMP-anything with the same scene,
   plus live-only layers (chat, alerts, goals, starting-soon screens).
3. **Present** — bonus mode: use the scene as a virtual camera in Zoom/Meet
   (huge adoption wedge; Meld and mmhmm proved demand).

**The differentiating primitive: "Looks."**

A **Look** is a named, versioned bundle of everything visual + behavioral:

- Canvas: background (wallpaper/gradient/solid/image/shader), padding, rounded corners,
  shadow, 3D rotation presets.
- Webcam: shape, size, position, border, mirror, reactive-zoom behavior.
- Cursor: theme, size, smoothing, click effects.
- Zoom behavior: auto-zoom sensitivity, depth, easing.
- Live layers: chat overlay style, alert styles/sounds, goal bars, scene transitions,
  starting-soon / BRB / ending screens.
- Typography + color tokens (a mini design system, so every widget inherits one palette).

Sharing a Look:
- `lumen://look/...` deep link and `lumen.studio/l/abc123` web link with **live preview
  in the browser** (the compositor is WebGL — render the actual Look on the landing
  page, not a screenshot).
- Single-file `.look` archive (zip: `look.json` + assets + fonts w/ license metadata)
  for fully-offline sharing. No cloud dependency ever required.
- **Remix chain**: every Look records its lineage (`remixedFrom`), à la Figma community.
- **Import from OBS**: parse scene-collection JSON and StreamElements overlays into a
  Look (Meld proved auto-import is the killer onboarding move).
- In-stream discovery: a small optional "Look by @creator" credit → viewers click →
  install. Looks become self-propagating.

**Why creators switch:** today an aesthetic stream setup = OBS + StreamElements account
+ overlay pack from Etsy/OWN3D + hours of browser-source plumbing. With Looks it's:
click a link → everything installs → type your Twitch key → live. Aesthetic-first
streamers (the fastest-growing segment: cozy/lofi/VTuber-adjacent) are underserved by
OBS's engineer aesthetics.

---

## 4. The Look format (technical sketch)

```jsonc
// look.json (inside .look zip, or served by the registry)
{
  "schema": "lumen.look/2",           // versioned; migrations are first-class
  "id": "01J9...ULID",
  "name": "Peach Terminal",
  "author": { "handle": "@ian", "url": "..." },
  "license": "CC-BY-4.0",
  "remixedFrom": "01J8...",           // lineage
  "tokens": {                          // design tokens cascade into all widgets
    "color": { "bg": "#1a1423", "accent": "#ff9e7d", "text": "#f4ecd8" },
    "font": { "display": "asset:fonts/ClashDisplay.woff2", "mono": "system:ui-monospace" },
    "radius": 20, "shadow": "soft-lg"
  },
  "canvas": { "background": { "type": "shader", "src": "asset:bg/aurora.frag" },
               "padding": 0.06, "cornerRadius": 18 },
  "webcam":  { "shape": "squircle", "size": 0.24, "anchor": "bottom-left",
               "border": { "width": 3, "color": "token:color.accent" } },
  "cursor":  { "theme": "macos-big", "smoothing": 0.7, "clickRipple": true },
  "zoom":    { "auto": true, "depth": 2, "easing": "spring(180,24)" },
  "layers": [                          // live-only widgets; z-ordered
    { "type": "chat", "style": "bubbles", "position": {...}, "bindings": "token:*" },
    { "type": "alert", "events": ["follow","sub"], "animation": "asset:lottie/pop.json" }
  ],
  "scenes": { "live": [...], "brb": [...], "ending": [...] },   // scene variants
  "assets": { "manifest": [ { "path": "bg/aurora.frag", "hash": "sha256-..." } ] }
}
```

Design rules learned from OpenScreen's pain:
- **zod schema + explicit migrations** (`look/1 → look/2` upgraders), never ad-hoc
  normalizers.
- **No absolute paths ever** — assets are content-addressed inside the bundle
  (OpenScreen literally has regex hacks to repair old `file://` wallpaper URLs;
  OBS scene sharing breaks for the same reason).
- **Tokens, not hardcoded styles**, so one palette swap restyles chat, alerts, borders,
  and captions coherently — this is what makes shared Looks feel designed, not themed.
- Secrets (stream keys, OAuth tokens) live in the OS keychain, **never** in a Look —
  safe to share by construction.

---

## 5. Architecture proposal

### Core principle: one scene graph, three consumers

```
                 ┌────────────────────────────────────────────┐
                 │            Scene Graph (the Look)          │
                 │  declarative, serializable, schema-versioned │
                 └───────┬───────────────┬────────────────┬───┘
                         ▼               ▼                ▼
                   Preview panel    Export renderer   Live compositor
                   (60fps, WebGL)   (offline, WebCodecs) (fixed tick, real-time)
```

One layout/animation engine evaluated by three schedulers. This kills OpenScreen's
preview-vs-export duplication and makes streaming "free" once the compositor exists.

### Capture: record events, not pixels (generalize OpenScreen's best idea)
- Screen via ScreenCaptureKit / Windows Graphics Capture / PipeWire (Linux — OBS-parity
  differentiator vs Screen Studio and Cap's weak Linux story).
- Cursor, clicks, keystrokes, window focus captured as **telemetry streams** alongside
  video. In Record mode this enables post-hoc smoothing/zoom (as today); in Stream mode
  the *same* telemetry drives live auto-zoom — an effect OBS simply cannot do, and an
  instantly-demoable "wow" clip for launch.

### Streaming pipeline
- Compositor output → hardware encoder (VideoToolbox / NVENC / AMF / QSV; WebCodecs
  gives this cross-platform in Chromium, or via FFmpeg in a Rust sidecar) → muxer →
  **RTMP(S)** to Twitch/YouTube/Kick (still the universal creator ingest in 2026) with
  **WHIP/WebRTC** (RFC 9725) as the modern low-latency path where supported.
- Multi-output from day one (simultaneous Twitch + YouTube + local recording of the
  clean feed) — the recorder and streamer share the encoder session, so "stream and
  keep a pristine local 4K copy for editing" is a headline feature.
- Presets per platform (Twitch 1080p60 6Mbps CBR, YouTube 4K, vertical 9:16 canvas for
  TikTok/IG simulcast — a second canvas rendered from the same scene graph).

### Shell decision: Electron vs Tauri/Rust

| | Electron (evolve OpenScreen) | Tauri v2 + Rust (Cap's path) |
|---|---|---|
| Capture/encode | Chromium APIs work today; WebCodecs HW encode | Full control, best perf; must build capture crates |
| Perf while gaming/streaming | Heavier; competes with the game for resources | Lightweight shell; Rust pipeline off the UI thread |
| Dev velocity | Reuse OpenScreen learnings; JS-only team | Slower start; Cap shows the maturity risk (desync/RAM bugs) |
| Compositor | PIXI.js (proven here) | wgpu/WGSL (proven in Cap) |

**Recommendation:** *Hybrid.* Ship v0 in Electron + PIXI (fastest path to a working
Record mode and Look sharing — the UX is the moat, not the pipeline), but from day one
isolate capture/encode/mux behind the native-bridge-style contract so a Rust sidecar
(FFmpeg or GStreamer based) can replace the Chromium pipeline for Stream mode in v1
without touching UI code. This is exactly the seam OpenScreen's native-bridge doc
already sketches — finish that thought.

### Code architecture rules (fixing OpenScreen's debt)
- **Monorepo** (turborepo/pnpm): `packages/scene-engine` (pure TS, zero DOM deps —
  runs in app, exporter worker, and the web Look-preview), `packages/look-schema`
  (zod + migrations), `packages/widgets` (chat/alerts), `apps/desktop`, `apps/web`
  (registry + browser preview), `crates/pipeline` (later).
- **Real state management**: zustand/jotai stores per domain (project, transport,
  devices, stream health), selectors instead of prop drilling. Hard cap ~300 lines
  per component; the timeline, settings, and preview become composed features, not
  three god-files.
- **The scene engine is headless and tested**: layout math (compositeLayout, zoom
  containment, 3D rotation) becomes a pure library with golden-image tests — the #1
  regression class in these apps.
- Keep: Biome, Radix, versioned IPC contracts, on-device captions, i18n from day one.

---

## 6. UI/UX direction ("super clean")

Design principles:
1. **Canvas-first.** The scene preview *is* the app; every control is contextual to
   the selected layer (Figma model), not a wall of settings tabs (OBS model).
   OpenScreen's 2,200-line SettingsPanel is the anti-pattern: settings should live
   on the object you clicked.
2. **Zero-to-live in 60 seconds.** First-run: pick a Look from a gallery → sign in
   with Twitch/YouTube (OAuth, no manual stream keys) → Go Live. Everything else is
   progressive disclosure.
3. **One Go Live / Record button**, always visible, with a pre-flight check
   (mic level, disk space, bitrate test) instead of OBS's silent failure modes.
4. **Direct manipulation everywhere**: drag webcam, scroll to resize, snap guides,
   alt-drag to duplicate a layer. No numeric-field-first editing.
5. **Live style editing**: change the Look while live; transitions tween via the
   spring system so on-air edits look intentional.
6. **Stream health as ambient UI**: a thin status bar (bitrate/dropped frames/CPU)
   that turns amber/red, expanding on click — not a stats window.
7. **Beautiful defaults**: ship 15–20 first-party Looks designed properly (typography,
   spacing, palettes). The default experience must screenshot well — that's the
   marketing engine.
8. Dark/light native feel, GPU-accelerated micro-interactions, no chrome hoarding:
   panels collapse to a floating pill during recording.

---

## 7. Roadmap

**Phase 0 — Foundation (weeks 1–4)**
Monorepo, look-schema package (zod + migrations), headless scene-engine with golden
tests, Electron shell, capture via ScreenCaptureKit/WGC (port OpenScreen's native
helpers — MIT licensed, attribution kept), PIXI compositor rendering a Look.

**Phase 1 — Recorder parity, better bones (weeks 5–10)**
Record mode: webcam PiP, auto-zoom from cursor telemetry, backgrounds, export via
WebCodecs. Ship Looks locally: save/apply/import/export `.look` files. This alone is
"OpenScreen, alive and better-architected."

**Phase 2 — The share moment (weeks 11–16)**
Web registry + browser Look preview (scene-engine running on the landing page),
share links, remix lineage, OBS scene-collection importer. Launch on HN/Product Hunt
around *this* — it's the novel thing.

**Phase 3 — Go Live (weeks 17–26)**
RTMP output (Twitch/YouTube/Kick OAuth), live layers (chat via Twitch IRC/YouTube API,
alerts via EventSub), scene variants (BRB/ending), stream health UI, multi-output +
clean local recording. WHIP output behind a flag.

**Phase 4 — Ecosystem**
Virtual camera, vertical simulcast canvas, widget SDK (sandboxed web widgets with
token bindings), Look marketplace curation, Linux (PipeWire) capture.

---

## 8. Risks & mitigations
- **Real-time encoding in Electron underperforms** → the Rust-sidecar seam is designed
  in from day 0; WebCodecs HW encode covers 1080p60 comfortably in the meantime.
- **Cap or Meld ships config-sharing first** → our moat is *open* format + remix
  lineage + browser-rendered previews + one app for record+stream; move Phase 2 early.
- **Overlay-pack sellers (OWN3D/Etsy) see us as a threat** → opposite: give them a
  `.look` export target and a marketplace with attribution/licensing baked into the
  schema — they become the content flywheel.
- **Scope explosion (OBS took a decade)** → we are not OBS: no plugins-in-C, no
  NDI/decklink/pro-AV. Creator-streamer + demo-recorder only, and Record mode ships
  value before any streaming code exists.

## 9. Naming candidates
Lumen Studio, Glaze, Setframe, Looks.live, Prism Studio, Staged, Vibecast.
(Avoid "OpenScreen" derivatives — the Open Screen Protocol (W3C) and the archived repo
both collide.)

---

## Appendix: sources
- OpenScreen repo + `docs/architecture/native-bridge.md` (code audit done 2026-07-08)
- Cap architecture: https://github.com/CapSoftware/cap , https://openalternative.co/cap
- Meld Studio (modern-OBS thesis + OBS auto-import): https://meldstudio.co/ , https://meldstudio.co/blog/meld-studio-vs-obs-the-complete-2026-comparison/
- StreamElements overlay share/import flow: https://support.streamelements.com/hc/en-us/articles/10474479981074-Adding-Overlays-to-OBS-Studio , https://nerdordie.zendesk.com/hc/en-us/articles/360043183912-StreamElements-Overlays-Quick-Import
- OBS scene-collection sharing pain: https://obsproject.com/forum/threads/sharing-obs-setup.136389/
- WHIP (RFC 9725) status & RTMP reality for Twitch/YouTube in 2026: https://www.rfc-editor.org/rfc/rfc9725.html , https://www.forasoft.com/blog/article/whip-whep-replace-rtmp-live-streaming-2026

---

## 10. vNext — prioritized improvement backlog

Ranked by leverage (moat > wow-demo > reliability > everything else). Status
reflects what already exists in the `lumen-studio/` scaffold.

### Tier 1 — the moat and the money
1. **Browser-native remix** — *scaffolded, + animated gallery.* Every shared Look
   is a live, forkable editor page (not a screenshot): swap the palette, fork
   with lineage, publish. The `apps/web` landing page is now an **animated Look
   gallery** — each card runs its own deterministic spring-zoom demo loop via
   `evaluateScene` (moving Looks, not thumbnails) and opens into the remix editor.
   Figma-Community / VS-Code-Marketplace network effect competitors can't copy by
   adding a feature. Implemented in `packages/look-schema/src/remix.ts`
   (`forkLook`/`patchTokens`/`diffLooks`/`lineageOf`) + `apps/web`.
2. **AI-native Director** — *pipeline scaffolded.* Turn recorded cursor/click/
   key/focus telemetry into an auto-edit (intent-aware zooms, dead-air cuts,
   scene switches) — and drive live auto-direction from the same stream.
   `packages/director` ships a deterministic `HeuristicDirector` + incremental
   `LiveDirector` behind a `Director` interface; an `AIDirector` implements the
   same contract later with zero downstream change.
3. **Team / brand Looks** — one org Look (logo, palette, lower-thirds) inherited
   by everyone; update once, restyle every recording and stream. The paid wedge
   (teams pay, individuals stay free) without paywalling the app. The token
   cascade + CRDT doc (#9) make this cheap.

### Tier 2 — product differentiators
4. **Instant-share recordings** (Loom/Cap's real killer feature): stop → hosted
   player link with transcript, timestamped comments, viewer analytics.
   Self-hostable so it stays open.
5. **Reactive Looks / widget SDK**: sandboxed widgets bound to live state
   (now-playing, polls, keycap display, focus-dim). Community writes these.
6. **Multi-cam / guest** via WebRTC (Riverside/StreamYard territory) — absent
   from OBS-without-plugins.
7. **One record → every aspect ratio**: auto-reframe 16:9 into 9:16 for
   Shorts/TikTok using cursor telemetry to keep the action in frame. A second
   canvas rendered from the same scene graph.

### Tier 3 — architecture & reliability
7b. **Event-sourced project model** — *scaffolded.* Every edit is a command in an
   append-only log; state = `fold(log)`. Infinite undo/redo, crash-recovery
   replay, and session-replay-in-bug-reports for free — and the collab story
   below becomes "merge two logs" instead of a rewrite. `packages/project`
   (`ProjectStore`, `apply` reducer, JSONL serialize/restore).
7c. **Capability negotiation** — *scaffolded.* Looks declare `requires`; renderers
   declare support; `degradeLook()` substitutes schema-valid fallbacks
   (shader → gradient) so a shared Look never renders broken on a weaker machine.
   Added to `look/2` while zero Looks exist in the wild.
   `packages/look-schema/src/capabilities.ts`.
8. **Pull the Rust sidecar forward to phase 1.** Real-time encode in a JS
   runtime is the top reliability risk (Cap's documented A/V desync + RAM
   spikes). `crates/pipeline` is the reserved seam; move capture+encode there
   before the streaming story, not after.
9. **CRDT-backed Look/project docs** (Yjs/Automerge) from day one → real-time
   co-edit, offline-first, conflict-free remix. The event-sourced log (7b) is the
   substrate — swap the array for a CRDT-of-commands. Brutal to retrofit; cheap now.
10. **Golden-image compositor tests** — *scaffolded.* Snapshot the scene-engine
    `RenderNode[]` in CI so preview/export/stream can never silently diverge.
    See `packages/scene-engine/src/golden.test.ts`.
11. **Deterministic replay format** — *scaffolded.* Persist source video +
    telemetry separately from the Look (`RecordingSession` in
    `packages/director/src/telemetry.ts`) so any past recording can be
    re-rendered under a *different* Look — a magic moment competitors can't match.

### Tier 4 — growth & distribution
12. **Git-native Look format + `npx create-lumen-look`**: Looks are JSON+assets,
    so they diff and PR beautifully — version-control your brand. Developers
    (your first evangelists) love this.
13. **Import everything**: OBS scene collections, StreamElements overlays,
    Screen Studio projects → a Look. Meld proved zero switching cost is the
    top-of-funnel move.

**Next three to build:** finish the AI swap behind `Director` (#2), wire real
capture telemetry into `LiveDirector` (#2/#11), and stand up the Rust capture/
encode sidecar (#8).
