import type { WebcamConfig } from "@lumen/look-schema";
import type { Rect } from "./types.js";

/**
 * Fit the captured screen inside the canvas with Look padding, preserving the
 * source aspect ratio. Padding is a fraction of the shorter canvas edge, so a
 * Look renders proportionally at 1080p, 4K, or a 9:16 vertical canvas.
 */
export function computeScreenRect(
	canvasWidth: number,
	canvasHeight: number,
	padding: number,
	sourceAspect: number,
): Rect {
	const pad = Math.min(canvasWidth, canvasHeight) * padding;
	const availW = canvasWidth - pad * 2;
	const availH = canvasHeight - pad * 2;
	let w = availW;
	let h = w / sourceAspect;
	if (h > availH) {
		h = availH;
		w = h * sourceAspect;
	}
	return {
		x: (canvasWidth - w) / 2,
		y: (canvasHeight - h) / 2,
		w,
		h,
	};
}

const ANCHOR_MARGIN = 0.025;

/**
 * Webcam PiP rectangle. `size` is a fraction of the canvas reference dimension
 * (the shorter edge). A free `position` (normalized center) overrides the anchor;
 * either way the rect is clamped fully inside the canvas.
 */
export function computeWebcamRect(
	canvasWidth: number,
	canvasHeight: number,
	webcam: WebcamConfig,
	zoomScale = 1,
): Rect {
	const ref = Math.min(canvasWidth, canvasHeight);
	let side = ref * webcam.size;
	if (webcam.reactiveZoom && zoomScale > 1) {
		// Shrink smoothly toward 60% as zoom deepens so the PiP never dominates.
		side *= 1 - Math.min((zoomScale - 1) / 4, 1) * 0.4;
	}
	const margin = ref * ANCHOR_MARGIN;

	let cx: number;
	let cy: number;
	if (webcam.position) {
		cx = webcam.position.cx * canvasWidth;
		cy = webcam.position.cy * canvasHeight;
	} else {
		switch (webcam.anchor) {
			case "top-left":
				cx = margin + side / 2;
				cy = margin + side / 2;
				break;
			case "top-right":
				cx = canvasWidth - margin - side / 2;
				cy = margin + side / 2;
				break;
			case "bottom-right":
				cx = canvasWidth - margin - side / 2;
				cy = canvasHeight - margin - side / 2;
				break;
			case "center":
				cx = canvasWidth / 2;
				cy = canvasHeight / 2;
				break;
			default: // bottom-left
				cx = margin + side / 2;
				cy = canvasHeight - margin - side / 2;
		}
	}

	const aspect = webcam.shape === "rectangle" ? 16 / 9 : 1;
	const w = aspect >= 1 ? side * aspect : side;
	const h = aspect >= 1 ? side : side / aspect;

	const x = clamp(cx - w / 2, 0, canvasWidth - w);
	const y = clamp(cy - h / 2, 0, canvasHeight - h);
	return { x, y, w, h };
}

/** Map a normalized layer rect (0–1 canvas space) to pixels. */
export function layerRectToPixels(
	rect: { x: number; y: number; w: number; h: number },
	canvasWidth: number,
	canvasHeight: number,
): Rect {
	return {
		x: rect.x * canvasWidth,
		y: rect.y * canvasHeight,
		w: rect.w * canvasWidth,
		h: rect.h * canvasHeight,
	};
}

export function clamp(v: number, min: number, max: number): number {
	return Math.min(Math.max(v, min), max);
}
