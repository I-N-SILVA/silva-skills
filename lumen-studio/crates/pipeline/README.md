# @lumen pipeline (Rust sidecar) — reserved seam

This crate replaces the Chromium capture/encode/mux path for Stream mode
(phase 3+) without touching renderer code. It speaks the same versioned
bridge contract as `apps/desktop/electron/bridge/contracts.ts`, transported
over stdio/IPC instead of Electron IPC.

Planned crates (mirroring Cap's proven split, one concern per crate):

- `lumen-capture` — ScreenCaptureKit / Windows Graphics Capture / PipeWire
- `lumen-encode` — hardware encoders (VideoToolbox, NVENC, AMF, QSV) via FFmpeg
- `lumen-mux` — MP4/FLV/TS muxing
- `lumen-rtmp` — RTMP(S) output sessions with reconnect + health telemetry
- `lumen-whip` — WHIP/WebRTC output (RFC 9725)

Nothing here yet by design: v0 ships on WebCodecs, and this directory
existing is the architectural commitment that the swap stays possible.
