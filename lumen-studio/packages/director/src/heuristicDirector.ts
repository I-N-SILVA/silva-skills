import type { Director, DirectorInput, DirectorPlan, Directive } from "./plan.js";
import { type AppCategory, normalizeTelemetry } from "./telemetry.js";

export interface HeuristicConfig {
	/** How long a click punch-in zoom lasts (ms). */
	clickZoomMs: number;
	/** Depth of a click punch-in. */
	clickDepth: number;
	/** Keystrokes within this window in a text field count as "typing". */
	typingGapMs: number;
	/** Minimum sustained typing to hold a zoom (ms). */
	typingHoldMinMs: number;
	/** Idle span with zero events that becomes a cut candidate (ms). */
	deadAirMs: number;
	/** Merge two zoom directives whose gap is under this (ms). */
	mergeGapMs: number;
}

export const DEFAULT_HEURISTIC_CONFIG: HeuristicConfig = {
	clickZoomMs: 1400,
	clickDepth: 3,
	typingGapMs: 900,
	typingHoldMinMs: 1200,
	deadAirMs: 2500,
	mergeGapMs: 500,
};

/** Map an app category to a scene-variant name a Look is expected to define. */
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
 * Deterministic, rule-based director. Emits the same directive contract an AI
 * director will, so the AI can be swapped in behind this interface without any
 * downstream change. Pure function of its input — trivially testable and
 * reproducible.
 */
export class HeuristicDirector implements Director {
	readonly name = "heuristic";
	constructor(private readonly config: HeuristicConfig = DEFAULT_HEURISTIC_CONFIG) {}

	plan(input: DirectorInput): DirectorPlan {
		const events = normalizeTelemetry(input.telemetry);
		const directives: Directive[] = [];
		const cfg = this.config;

		// 1. Click punch-ins.
		for (const e of events) {
			if (e.kind !== "click" || e.button !== "left") continue;
			directives.push({
				kind: "zoom",
				startMs: e.t,
				endMs: Math.min(e.t + cfg.clickZoomMs, input.durationMs),
				focus: { cx: e.x, cy: e.y },
				depth: cfg.clickDepth,
				reason: "click",
				source: "auto",
			});
		}

		// 2. Sustained typing holds a zoom near the last click (the field).
		let runStart: number | null = null;
		let runEnd = 0;
		let anchor = { cx: 0.5, cy: 0.5 };
		let lastClick = { cx: 0.5, cy: 0.5 };
		const flushTyping = () => {
			if (runStart !== null && runEnd - runStart >= cfg.typingHoldMinMs) {
				directives.push({
					kind: "zoom",
					startMs: runStart,
					endMs: Math.min(runEnd + 400, input.durationMs),
					focus: anchor,
					depth: 2,
					reason: "typing",
					source: "auto",
				});
			}
			runStart = null;
		};
		for (const e of events) {
			if (e.kind === "click") lastClick = { cx: e.x, cy: e.y };
			const isTyping = e.kind === "key" && e.target !== "button";
			if (isTyping) {
				if (runStart === null || e.t - runEnd > cfg.typingGapMs) {
					flushTyping();
					runStart = e.t;
					anchor = lastClick;
				}
				runEnd = e.t;
			}
		}
		flushTyping();

		// 3. Scene switches on app-focus category changes.
		let currentScene: string | null = null;
		for (const e of events) {
			if (e.kind !== "focus") continue;
			const scene = CATEGORY_SCENE[e.appCategory];
			if (scene !== currentScene) {
				directives.push({
					kind: "scene",
					atMs: e.t,
					scene,
					reason: `focus:${e.appName}`,
					source: "auto",
				});
				currentScene = scene;
			}
		}

		// 4. Dead-air cut candidates (gaps with no events at all).
		let prevT = 0;
		for (const e of events) {
			if (e.t - prevT >= cfg.deadAirMs) {
				directives.push({
					kind: "cut",
					startMs: prevT,
					endMs: e.t,
					reason: "dead-air",
					source: "auto",
				});
			}
			prevT = e.t;
		}
		if (input.durationMs - prevT >= cfg.deadAirMs) {
			directives.push({
				kind: "cut",
				startMs: prevT,
				endMs: input.durationMs,
				reason: "dead-air-tail",
				source: "auto",
			});
		}

		return { directives: mergeAdjacentZooms(directives, cfg.mergeGapMs) };
	}
}

/** Coalesce overlapping/adjacent zooms so rapid clicks don't jitter the camera. */
function mergeAdjacentZooms(directives: Directive[], gapMs: number): Directive[] {
	const zooms = directives
		.filter((d) => d.kind === "zoom")
		.sort((a, b) => (a as { startMs: number }).startMs - (b as { startMs: number }).startMs);
	const others = directives.filter((d) => d.kind !== "zoom");
	const merged: Directive[] = [];
	for (const z of zooms) {
		const prev = merged[merged.length - 1];
		if (
			prev &&
			prev.kind === "zoom" &&
			z.kind === "zoom" &&
			z.startMs - prev.endMs <= gapMs
		) {
			prev.endMs = Math.max(prev.endMs, z.endMs);
			prev.depth = Math.max(prev.depth, z.depth);
			// Move focus toward the newer target so the camera follows the action.
			prev.focus = z.focus;
			// Preserve every contributing reason (e.g. "click+typing").
			const reasons = new Set([...prev.reason.split("+"), ...z.reason.split("+")]);
			prev.reason = [...reasons].join("+");
		} else {
			merged.push({ ...(z as object) } as Directive);
		}
	}
	return [...merged, ...others].sort((a, b) => startOf(a) - startOf(b));
}

function startOf(d: Directive): number {
	return d.kind === "scene" ? d.atMs : d.startMs;
}
