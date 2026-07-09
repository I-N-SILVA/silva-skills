/**
 * Versioned native-bridge contracts (pattern carried over from OpenScreen's
 * native-bridge architecture, generalized). The renderer talks to exactly one
 * IPC channel with typed request/response envelopes; every native capability —
 * capture, devices, encoder, stream outputs — lives behind a domain service.
 *
 * This file is the seam that lets the Chromium pipeline be swapped for a Rust
 * sidecar later without touching renderer code.
 */

export const BRIDGE_CHANNEL = "native-bridge:invoke";
export const BRIDGE_VERSION = 1;

export interface BridgeRequest<P = unknown> {
	v: typeof BRIDGE_VERSION;
	domain: BridgeDomain;
	op: string;
	payload: P;
}

export type BridgeResult<T = unknown> =
	| { ok: true; data: T }
	| { ok: false; error: { code: BridgeErrorCode; message: string } };

export type BridgeDomain = "capture" | "devices" | "stream" | "system";

export type BridgeErrorCode =
	| "UNSUPPORTED"
	| "PERMISSION_DENIED"
	| "NOT_FOUND"
	| "BUSY"
	| "INVALID_REQUEST"
	| "INTERNAL";

// ---- capture domain ----

export interface CaptureSource {
	id: string;
	kind: "screen" | "window";
	title: string;
	appName?: string;
	width: number;
	height: number;
}

export interface CaptureCapabilities {
	nativeHelper: "screencapturekit" | "wgc" | "pipewire" | "none";
	systemAudio: boolean;
	windowCapture: boolean;
	cursorTelemetry: boolean;
}

// ---- stream domain ----

export interface StreamTarget {
	id: string;
	protocol: "rtmp" | "whip";
	/** Platform preset applied (bitrate/keyframe/CBR rules). */
	platform: "twitch" | "youtube" | "kick" | "custom";
	url: string;
	/** Stream keys are stored in the OS keychain and referenced by id — never inline. */
	keyRef: string;
}

export interface StreamHealth {
	state: "idle" | "connecting" | "live" | "reconnecting" | "failed";
	bitrateKbps: number;
	droppedFramePct: number;
	rttMs: number | null;
}
