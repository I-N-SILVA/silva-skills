import { describe, expect, it } from "vitest";
import { HeuristicDirector } from "./heuristicDirector.js";
import { LiveDirector } from "./liveDirector.js";
import { partitionPlan } from "./plan.js";
import { normalizeTelemetry, type TelemetryEvent } from "./telemetry.js";

const director = new HeuristicDirector();

describe("HeuristicDirector", () => {
	it("emits a zoom punch-in on a left click, focused on the click point", () => {
		const plan = director.plan({
			durationMs: 5000,
			sourceAspect: 16 / 9,
			telemetry: [{ kind: "click", t: 1000, x: 0.3, y: 0.7, button: "left" }],
		});
		const { zooms } = partitionPlan(plan);
		expect(zooms).toHaveLength(1);
		expect(zooms[0].focus).toEqual({ cx: 0.3, cy: 0.7 });
		expect(zooms[0].startMs).toBe(1000);
		expect(zooms[0].source).toBe("auto");
	});

	it("ignores right clicks", () => {
		const plan = director.plan({
			durationMs: 5000,
			sourceAspect: 16 / 9,
			telemetry: [{ kind: "click", t: 1000, x: 0.3, y: 0.7, button: "right" }],
		});
		expect(partitionPlan(plan).zooms).toHaveLength(0);
	});

	it("merges rapid clicks into one continuous zoom", () => {
		const telemetry: TelemetryEvent[] = [
			{ kind: "click", t: 1000, x: 0.2, y: 0.2, button: "left" },
			{ kind: "click", t: 1600, x: 0.8, y: 0.8, button: "left" },
		];
		const { zooms } = partitionPlan(
			director.plan({ durationMs: 5000, sourceAspect: 16 / 9, telemetry }),
		);
		expect(zooms).toHaveLength(1);
		// follows the newer click
		expect(zooms[0].focus).toEqual({ cx: 0.8, cy: 0.8 });
	});

	it("holds a zoom while sustained typing occurs", () => {
		const telemetry: TelemetryEvent[] = [
			{ kind: "click", t: 500, x: 0.5, y: 0.4, button: "left", target: "text-field" },
			{ kind: "key", t: 700, target: "text-field" },
			{ kind: "key", t: 1100, target: "text-field" },
			{ kind: "key", t: 1600, target: "text-field" },
			{ kind: "key", t: 2100, target: "text-field" },
		];
		const { zooms } = partitionPlan(
			director.plan({ durationMs: 5000, sourceAspect: 16 / 9, telemetry }),
		);
		const typingZoom = zooms.find((z) => z.reason.includes("typing"));
		expect(typingZoom).toBeDefined();
		expect(typingZoom?.focus).toEqual({ cx: 0.5, cy: 0.4 });
	});

	it("switches scenes when the focused app category changes", () => {
		const telemetry: TelemetryEvent[] = [
			{ kind: "focus", t: 0, appName: "VS Code", appCategory: "editor" },
			{ kind: "focus", t: 3000, appName: "Chrome", appCategory: "browser" },
			{ kind: "focus", t: 6000, appName: "iTerm", appCategory: "terminal" },
		];
		const { scenes } = partitionPlan(
			director.plan({ durationMs: 9000, sourceAspect: 16 / 9, telemetry }),
		);
		expect(scenes.map((s) => s.scene)).toEqual(["code", "browser", "code"]);
	});

	it("flags dead-air gaps as cut candidates", () => {
		const telemetry: TelemetryEvent[] = [
			{ kind: "click", t: 500, x: 0.5, y: 0.5, button: "left" },
			{ kind: "click", t: 6000, x: 0.5, y: 0.5, button: "left" },
		];
		const { cuts } = partitionPlan(
			director.plan({ durationMs: 7000, sourceAspect: 16 / 9, telemetry }),
		);
		expect(cuts.length).toBeGreaterThanOrEqual(1);
		expect(cuts[0].startMs).toBe(500);
		expect(cuts[0].endMs).toBe(6000);
	});

	it("is deterministic (same input -> identical plan)", () => {
		const telemetry: TelemetryEvent[] = [
			{ kind: "click", t: 1000, x: 0.3, y: 0.7, button: "left" },
			{ kind: "focus", t: 2000, appName: "Figma", appCategory: "design" },
		];
		const input = { durationMs: 5000, sourceAspect: 16 / 9, telemetry };
		expect(director.plan(input)).toEqual(director.plan(input));
	});

	it("sorts unordered telemetry before planning", () => {
		const shuffled: TelemetryEvent[] = [
			{ kind: "click", t: 3000, x: 0.1, y: 0.1, button: "left" },
			{ kind: "click", t: 1000, x: 0.9, y: 0.9, button: "left" },
		];
		expect(normalizeTelemetry(shuffled)[0].t).toBe(1000);
	});
});

describe("LiveDirector", () => {
	it("zooms toward a click then settles after the hold window", () => {
		const live = new LiveDirector();
		const afterClick = live.push({ kind: "click", t: 1000, x: 0.4, y: 0.6, button: "left" });
		expect(afterClick.zoomScale).toBeGreaterThan(1);
		expect(afterClick.zoomFocus).toEqual({ cx: 0.4, cy: 0.6 });

		const later = live.tick(5000);
		expect(later.zoomScale).toBe(1);
		expect(later.reason).toBe("settle");
	});

	it("switches scene on app focus without needing the future", () => {
		const live = new LiveDirector();
		const d = live.push({ kind: "focus", t: 0, appName: "Discord", appCategory: "comms" });
		expect(d.scene).toBe("talking");
	});
});
