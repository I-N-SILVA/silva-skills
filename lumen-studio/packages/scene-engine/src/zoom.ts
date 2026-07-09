import { clamp } from "./layout.js";
import type { Rect, ZoomTransform } from "./types.js";

/**
 * Zoom-with-containment: scale the screen content about a focus point while
 * guaranteeing the visible viewport never leaves the content bounds (no bare
 * background bleeding through at the edges of a deep zoom).
 *
 * Focus is normalized (0–1) in *screen content* space; the returned transform
 * is expressed in canvas pixels relative to the content rect's origin.
 */
export function computeZoomTransform(
	content: Rect,
	focus: { cx: number; cy: number },
	scale: number,
): ZoomTransform {
	const s = Math.max(scale, 1);
	if (s === 1) return { scale: 1, tx: 0, ty: 0 };

	const fx = clamp(focus.cx, 0, 1) * content.w;
	const fy = clamp(focus.cy, 0, 1) * content.h;

	// Desired: keep (fx, fy) stationary → translate by (1 - s) * f.
	// Then clamp so the scaled content still covers the original rect.
	const minTx = content.w - content.w * s; // most negative allowed
	const minTy = content.h - content.h * s;
	const tx = clamp((1 - s) * fx, minTx, 0);
	const ty = clamp((1 - s) * fy, minTy, 0);
	return { scale: s, tx, ty };
}

/** The sub-rect of the content (normalized) that remains visible at this zoom. */
export function visibleRegion(content: Rect, zoom: ZoomTransform): Rect {
	return {
		x: -zoom.tx / zoom.scale / content.w,
		y: -zoom.ty / zoom.scale / content.h,
		w: 1 / zoom.scale,
		h: 1 / zoom.scale,
	};
}

/** Map a zoom depth preset (1–6) to a scale factor. */
export function depthToScale(depth: number): number {
	return 1 + clamp(depth, 1, 6) * 0.35;
}
