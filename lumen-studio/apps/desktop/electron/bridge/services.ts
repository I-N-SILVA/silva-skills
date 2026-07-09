import { desktopCapturer, screen } from "electron";
import type {
	BridgeErrorCode,
	BridgeResult,
	CaptureCapabilities,
	CaptureSource,
	StreamHealth,
} from "./contracts.js";

type OpHandler = (payload: unknown) => Promise<unknown>;

const err = (code: BridgeErrorCode, message: string): BridgeResult => ({
	ok: false,
	error: { code, message },
});
const ok = <T>(data: T): BridgeResult<T> => ({ ok: true, data });

/**
 * Domain services. v0 implements capture-source discovery via Chromium;
 * the ScreenCaptureKit / WGC / PipeWire helpers plug in behind the same ops
 * (see OpenScreen's native helpers for the porting source, MIT licensed).
 */
const services: Record<string, Record<string, OpHandler>> = {
	system: {
		async ping() {
			return { pong: true, platform: process.platform };
		},
	},

	capture: {
		async capabilities(): Promise<CaptureCapabilities> {
			return {
				nativeHelper:
					process.platform === "darwin"
						? "screencapturekit"
						: process.platform === "win32"
							? "wgc"
							: process.platform === "linux"
								? "pipewire"
								: "none",
				systemAudio: process.platform !== "linux",
				windowCapture: true,
				cursorTelemetry: false, // flips true when the native helper lands
			};
		},

		async listSources(): Promise<CaptureSource[]> {
			const sources = await desktopCapturer.getSources({
				types: ["screen", "window"],
				thumbnailSize: { width: 0, height: 0 },
			});
			const primary = screen.getPrimaryDisplay();
			return sources.map((s) => ({
				id: s.id,
				kind: s.id.startsWith("screen") ? "screen" : "window",
				title: s.name,
				width: primary.size.width,
				height: primary.size.height,
			}));
		},
	},

	stream: {
		// v0 stub: the encoder/muxer/RTMP session lives here in phase 3.
		async health(): Promise<StreamHealth> {
			return { state: "idle", bitrateKbps: 0, droppedFramePct: 0, rttMs: null };
		},
	},
};

export async function dispatch(
	domain: string,
	op: string,
	payload: unknown,
): Promise<BridgeResult> {
	const service = services[domain];
	if (!service) return err("NOT_FOUND", `Unknown bridge domain "${domain}"`);
	const handler = service[op];
	if (!handler) return err("NOT_FOUND", `Unknown op "${domain}.${op}"`);
	try {
		return ok(await handler(payload));
	} catch (cause) {
		return err("INTERNAL", cause instanceof Error ? cause.message : String(cause));
	}
}
