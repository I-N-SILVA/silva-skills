# Lumen Studio

**Record like Screen Studio. Stream like OBS. Share your whole look like a Figma link.**

Open-source screen recorder + live-streaming studio where the complete visual
configuration — background, webcam frame, cursor style, zoom behavior, chat and
alert overlays — is a portable, versioned, remixable artifact called a **Look**.

Design rationale, competitive research, and roadmap: see
[`../docs/openscreen-alternative/DESIGN.md`](../docs/openscreen-alternative/DESIGN.md).

## Architecture

One declarative scene graph (a Look), three consumers:

```
                 ┌────────────────────────────────────────────┐
                 │       Look  (packages/look-schema)          │
                 │   zod-validated, versioned, migratable      │
                 └───────┬───────────────┬────────────────┬───┘
                         ▼               ▼                ▼
                  Desktop preview    Offline exporter   Web Look preview
                  (PIXI, apps/desktop)  (WebCodecs, phase 1) (canvas2d, apps/web)
                         └───────────────┴────────────────┘
                           packages/scene-engine (headless,
                           deterministic: layout, springs, zoom)
```

| Path | What it is |
|---|---|
| `packages/look-schema` | The Look format: zod schemas, migrations, token resolution, first-party presets |
| `packages/scene-engine` | Headless layout/animation engine → flat `RenderNode[]`; no DOM deps |
| `packages/director` | Telemetry-driven auto-director: offline `HeuristicDirector` + incremental `LiveDirector` behind one `Director` interface (AI swaps in later); deterministic replay-session format |
| `packages/project` | Event-sourced project model: append-only command log, pure reducer, infinite undo/redo, JSONL persistence + crash-recovery replay |
| `packages/widgets` | Live widget registry (chat, alerts, goals…) as headless view-models |
| `apps/desktop` | Electron shell: versioned native-bridge IPC, zustand stores, PIXI compositor |
| `apps/web` | Look registry + in-browser live preview (renders real Looks, not screenshots) |
| `crates/pipeline` | Reserved seam for the Rust capture/encode/RTMP/WHIP sidecar (phase 3) |
| `design/` | Design system (Linear × Raycast tokens + spec), inspiration/component-sourcing catalog, and an `inspo/` folder for reference screenshots |
| `.claude/agents/lumen-frontend.md` | Specialized front-end design agent that builds to the design system and self-reviews |

Ground rules (hard-won from the OpenScreen post-mortem):

- **All layout math lives in `scene-engine`** — renderers never re-derive it.
  This is what keeps preview, export, and stream pixel-identical.
- **Parsing a Look is always `migrateLook()` then `lookSchema.parse()`** — no
  ad-hoc normalizers, no absolute paths, assets are content-addressed.
- **Looks negotiate capabilities.** A Look declares `requires`; renderers declare
  support; `degradeLook()` substitutes schema-valid fallbacks (shader → gradient)
  so a shared Look never renders broken on a weaker machine.
- **Every edit is a command.** Project state is a pure fold over an append-only
  log (`@lumen/project`) → infinite undo/redo, crash recovery, and a future
  CRDT-merge collab story instead of a rewrite.
- **Secrets never enter a Look.** Stream keys are keychain references, so
  sharing is safe by construction.
- **One IPC channel** (`native-bridge:invoke`) with versioned envelopes; the
  renderer consumes the typed SDK in `apps/desktop/src/native/client.ts`.
- Components stay small; state lives in domain stores (zustand), not props.

## Getting started

```bash
pnpm install
pnpm test          # schema + engine + widget suites
pnpm dev:desktop   # Electron app (placeholder compositor, transport bar)
pnpm dev:web       # browser Look preview
```

## Status

Phase 0 scaffold: Look format v2 with migrations + remix/lineage + capability
negotiation, deterministic scene engine (springs, zoom containment, proportional
layout, golden snapshots), telemetry-driven auto-director (heuristic + live),
event-sourced project model (undo/redo + crash recovery), widget registry,
Electron shell with bridge + stores + PIXI compositor, and a web app with an
animated Look gallery + browser remix editor (live palette swap + fork). Capture,
editing, export, and Go Live land per the roadmap in the design doc.
**69 tests** across the packages.

vNext backlog (browser remix, AI director, team Looks, Rust sidecar, …) is
prioritized in [`../docs/openscreen-alternative/DESIGN.md` §10](../docs/openscreen-alternative/DESIGN.md).
