import { DEFAULT_HEURISTIC_CONFIG, type HeuristicConfig } from "./heuristicDirector.js";
import type { AppCategory, TelemetryEvent } from "./telemetry.js";

/** What the live compositor should be doing *right now*. */
export interface LiveDirective {
	zoomScale: number;
	zoomFocus: { cx: number; cy: number };
	scene: string;
	reason: string;
}

const CATEGORY_SCENE: Record<AppCategory, string> = {
	editor: "code",
	terminal: "code",
	browser: "browser",
	design: "design",
	comms: "talking",
	media: "media",
	other: "live",
};

/**
 * Incremental director for Stream mode. Unlike the offline HeuristicDirector,
 * it can't see the future — it maintains state and, on each event, returns the
 * directive the compositor should ease toward. The renderer applies the actual
 * spring smoothing (from @lumen/scene-engine), so this only decides *targets*.
 */
export class LiveDirector {
	private scene = "live";
	private zoomScale = 1;
	private zoomFocus = { cx: 0.5, cy: 0.5 };
	private zoomUntil = 0;
	private lastReason = "idle";

	constructor(private readonly config: HeuristicConfig = DEFAULT_HEURISTIC_CONFIG) {}

	/** Feed one event; returns the current target directive. */
	push(event: TelemetryEvent): LiveDirective {
		const cfg = this.config;
		switch (event.kind) {
			case "click":
				if (event.button === "left") {
					this.zoomScale = 1 + cfg.clickDepth * 0.2;
					this.zoomFocus = { cx: event.x, cy: event.y };
					this.zoomUntil = event.t + cfg.clickZoomMs;
					this.lastReason = "click";
				}
				break;
			case "key":
				if (event.target !== "button") {
					this.zoomScale = Math.max(this.zoomScale, 1.4);
					this.zoomUntil = Math.max(this.zoomUntil, event.t + cfg.typingGapMs);
					this.lastReason = "typing";
				}
				break;
			case "focus": {
				const next = CATEGORY_SCENE[event.appCategory];
				if (next !== this.scene) {
					this.scene = next;
					this.lastReason = `focus:${event.appName}`;
				}
				break;
			}
		}
		// Expire the zoom once its hold window passes.
		if (event.t >= this.zoomUntil && this.zoomScale > 1) {
			this.zoomScale = 1;
			this.zoomFocus = { cx: 0.5, cy: 0.5 };
			this.lastReason = "settle";
		}
		return this.snapshot();
	}

	/** Advance time without an event (call on a tick to let zooms expire). */
	tick(nowMs: number): LiveDirective {
		if (nowMs >= this.zoomUntil && this.zoomScale > 1) {
			this.zoomScale = 1;
			this.zoomFocus = { cx: 0.5, cy: 0.5 };
			this.lastReason = "settle";
		}
		return this.snapshot();
	}

	private snapshot(): LiveDirective {
		return {
			zoomScale: this.zoomScale,
			zoomFocus: { ...this.zoomFocus },
			scene: this.scene,
			reason: this.lastReason,
		};
	}
}
