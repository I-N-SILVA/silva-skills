import type { Look } from "@lumen/look-schema";
import { parseEasing, type SceneState, springValue } from "@lumen/scene-engine";

/**
 * Drive a Look card's demo loop: a repeating "click punch-in → hold → release"
 * that exercises the exact spring + zoom-containment path the real editor uses.
 * Because evaluateScene is deterministic in time, a card preview *is* the live
 * product, not a video — this is what makes the gallery feel alive for ~free.
 */
const LOOP_MS = 4200;

export function animatedSceneState(
	look: Look,
	tMs: number,
	canvasWidth: number,
	canvasHeight: number,
): SceneState {
	const phase = (tMs % LOOP_MS) / LOOP_MS;
	const easing = parseEasing(look.zoom.easing);
	const targetScale = 1 + look.zoom.depth * 0.18;

	// 0.0–0.15 idle, 0.15–0.55 zoom in, 0.55–0.8 hold, 0.8–1.0 release.
	let scale = 1;
	const focus = { cx: 0.34, cy: 0.4 };
	if (phase >= 0.15 && phase < 0.55) {
		const t = ((phase - 0.15) / 0.4) * 0.6; // seconds into the spring
		scale = springValue(t, 1, targetScale, easing);
	} else if (phase >= 0.55 && phase < 0.8) {
		scale = targetScale;
	} else if (phase >= 0.8) {
		const t = ((phase - 0.8) / 0.2) * 0.5;
		scale = springValue(t, targetScale, 1, easing);
	}

	return {
		canvasWidth,
		canvasHeight,
		sourceAspect: 16 / 9,
		zoomScale: Math.max(1, scale),
		zoomFocus: focus,
		webcamEnabled: true,
		scene: "live",
	};
}

/** Alert-pop scale for a widget, looping so cards show live motion. */
export function alertPop(tMs: number): number {
	const phase = (tMs % LOOP_MS) / LOOP_MS;
	if (phase < 0.55 || phase > 0.85) return 0;
	const local = (phase - 0.55) / 0.3;
	// ease-out overshoot then settle
	return Math.sin(local * Math.PI) * (1 - local * 0.3);
}
