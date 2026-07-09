import { PEACH_TERMINAL } from "@lumen/look-schema";
import { describe, expect, it } from "vitest";
import { evaluateScene } from "./evaluate.js";
import type { SceneState } from "./types.js";

/**
 * Golden structural snapshots of the render tree. The #1 regression class in
 * these apps is "export doesn't match preview" — since all three renderers
 * consume this exact RenderNode[], snapshotting it here catches any layout
 * drift in CI before it can diverge between preview, export, and stream.
 * Rounded so sub-pixel float noise never flaps the snapshot.
 */
function round(nodes: unknown): unknown {
	return JSON.parse(
		JSON.stringify(nodes, (_k, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)),
	);
}

const base: SceneState = {
	canvasWidth: 1920,
	canvasHeight: 1080,
	sourceAspect: 16 / 9,
	zoomScale: 1,
	zoomFocus: { cx: 0.5, cy: 0.5 },
	webcamEnabled: true,
	scene: "live",
};

describe("golden render tree", () => {
	it("1080p live scene", () => {
		expect(round(evaluateScene(PEACH_TERMINAL, base))).toMatchSnapshot();
	});

	it("zoomed to a corner (containment path)", () => {
		expect(
			round(evaluateScene(PEACH_TERMINAL, { ...base, zoomScale: 2.4, zoomFocus: { cx: 0.1, cy: 0.9 } })),
		).toMatchSnapshot();
	});

	it("vertical 9:16 canvas", () => {
		expect(
			round(evaluateScene(PEACH_TERMINAL, { ...base, canvasWidth: 1080, canvasHeight: 1920 })),
		).toMatchSnapshot();
	});
});
