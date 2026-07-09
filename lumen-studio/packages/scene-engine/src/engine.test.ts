import { PEACH_TERMINAL } from "@lumen/look-schema";
import { describe, expect, it } from "vitest";
import { evaluateScene } from "./evaluate.js";
import { computeScreenRect, computeWebcamRect } from "./layout.js";
import { parseEasing, springSettleTime, springValue } from "./spring.js";
import type { SceneState } from "./types.js";
import { computeZoomTransform, depthToScale, visibleRegion } from "./zoom.js";

const state1080: SceneState = {
	canvasWidth: 1920,
	canvasHeight: 1080,
	sourceAspect: 16 / 9,
	zoomScale: 1,
	zoomFocus: { cx: 0.5, cy: 0.5 },
	webcamEnabled: true,
	scene: "live",
};

describe("layout", () => {
	it("fits and centers the screen with padding", () => {
		const rect = computeScreenRect(1920, 1080, 0.06, 16 / 9);
		expect(rect.y).toBeCloseTo(1080 * 0.06);
		expect(rect.h).toBeCloseTo(1080 - 2 * 1080 * 0.06);
		expect(rect.w / rect.h).toBeCloseTo(16 / 9);
		expect(rect.x + rect.w / 2).toBeCloseTo(960);
	});

	it("letterboxes portrait sources on a landscape canvas", () => {
		const rect = computeScreenRect(1920, 1080, 0, 9 / 16);
		expect(rect.h).toBe(1080);
		expect(rect.w).toBeCloseTo(1080 * (9 / 16));
	});

	it("keeps the webcam inside the canvas for every anchor", () => {
		for (const anchor of ["top-left", "top-right", "bottom-left", "bottom-right", "center"]) {
			const rect = computeWebcamRect(1920, 1080, {
				...PEACH_TERMINAL.webcam,
				anchor: anchor as never,
				position: null,
			});
			expect(rect.x).toBeGreaterThanOrEqual(0);
			expect(rect.y).toBeGreaterThanOrEqual(0);
			expect(rect.x + rect.w).toBeLessThanOrEqual(1920);
			expect(rect.y + rect.h).toBeLessThanOrEqual(1080);
		}
	});

	it("shrinks a reactive webcam when zoomed", () => {
		const base = computeWebcamRect(1920, 1080, PEACH_TERMINAL.webcam, 1);
		const zoomed = computeWebcamRect(1920, 1080, PEACH_TERMINAL.webcam, 3);
		expect(zoomed.w).toBeLessThan(base.w);
	});
});

describe("zoom containment", () => {
	const content = { x: 100, y: 60, w: 1720, h: 960 };

	it("is identity at scale 1", () => {
		expect(computeZoomTransform(content, { cx: 0.2, cy: 0.9 }, 1)).toEqual({
			scale: 1,
			tx: 0,
			ty: 0,
		});
	});

	it("never exposes background at corner focus", () => {
		for (const focus of [
			{ cx: 0, cy: 0 },
			{ cx: 1, cy: 1 },
			{ cx: 0.03, cy: 0.97 },
		]) {
			const z = computeZoomTransform(content, focus, 2.4);
			const vis = visibleRegion(content, z);
			expect(vis.x).toBeGreaterThanOrEqual(-1e-9);
			expect(vis.y).toBeGreaterThanOrEqual(-1e-9);
			expect(vis.x + vis.w).toBeLessThanOrEqual(1 + 1e-9);
			expect(vis.y + vis.h).toBeLessThanOrEqual(1 + 1e-9);
		}
	});

	it("keeps a central focus point stationary", () => {
		const z = computeZoomTransform(content, { cx: 0.5, cy: 0.5 }, 2);
		// focus pixel: content-local (860, 480) → scaled 1720,960 + t → must stay 860,480
		expect(860 * z.scale + z.tx).toBeCloseTo(860);
		expect(480 * z.scale + z.ty).toBeCloseTo(480);
	});

	it("maps depth presets monotonically", () => {
		let prev = 1;
		for (let d = 1; d <= 6; d++) {
			const s = depthToScale(d);
			expect(s).toBeGreaterThan(prev);
			prev = s;
		}
	});
});

describe("spring", () => {
	const params = parseEasing("spring(180,24)");

	it("parses easing strings", () => {
		expect(params).toEqual({ stiffness: 180, damping: 24 });
		expect(parseEasing("ease-in-out")).toEqual({ stiffness: 180, damping: 24 });
	});

	it("starts at `from` and settles at `to`", () => {
		expect(springValue(0, 0, 1, params)).toBe(0);
		expect(springValue(springSettleTime(params), 0, 1, params)).toBeCloseTo(1, 2);
	});

	it("is deterministic and frame-order independent", () => {
		const a = springValue(0.123, 0, 1, params);
		const b = springValue(0.123, 0, 1, params);
		expect(a).toBe(b);
	});

	it("handles critically- and over-damped params", () => {
		const crit = { stiffness: 100, damping: 20 }; // zeta == 1
		const over = { stiffness: 100, damping: 40 }; // zeta > 1
		expect(springValue(1, 0, 1, crit)).toBeCloseTo(1, 1);
		expect(springValue(2, 0, 1, over)).toBeCloseTo(1, 1);
	});
});

describe("evaluateScene", () => {
	it("produces background, screen, webcam, then widgets in z-order", () => {
		const nodes = evaluateScene(PEACH_TERMINAL, state1080);
		expect(nodes.map((n) => n.kind)).toEqual([
			"background",
			"screen",
			"webcam",
			"widget",
			"widget",
		]);
	});

	it("resolves token references into concrete values", () => {
		const nodes = evaluateScene(PEACH_TERMINAL, state1080);
		const webcam = nodes.find((n) => n.kind === "webcam");
		expect(webcam && webcam.kind === "webcam" && webcam.border?.color).toBe("#ff9e7d");
		const chat = nodes.find((n) => n.id === "chat-main");
		expect(chat && chat.kind === "widget" && chat.style.accent).toBe("#ff9e7d");
	});

	it("hides live widgets outside the live scene", () => {
		const nodes = evaluateScene(PEACH_TERMINAL, { ...state1080, scene: "recording" });
		expect(nodes.filter((n) => n.kind === "widget")).toHaveLength(0);
	});

	it("omits the webcam when disabled", () => {
		const nodes = evaluateScene(PEACH_TERMINAL, { ...state1080, webcamEnabled: false });
		expect(nodes.some((n) => n.kind === "webcam")).toBe(false);
	});

	it("renders identically on a vertical canvas (proportional layout)", () => {
		const nodes = evaluateScene(PEACH_TERMINAL, {
			...state1080,
			canvasWidth: 1080,
			canvasHeight: 1920,
		});
		const screen = nodes.find((n) => n.kind === "screen");
		expect(screen).toBeDefined();
		if (screen?.kind === "screen") {
			expect(screen.rect.w).toBeLessThanOrEqual(1080);
			expect(screen.rect.w / screen.rect.h).toBeCloseTo(16 / 9);
		}
	});
});
