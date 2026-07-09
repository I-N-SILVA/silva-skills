import { type Look, resolveStyleTokens, resolveToken } from "@lumen/look-schema";
import { computeScreenRect, computeWebcamRect, layerRectToPixels } from "./layout.js";
import type { RenderNode, SceneState } from "./types.js";
import { computeZoomTransform } from "./zoom.js";

/**
 * Evaluate a Look + runtime state into a flat, z-ordered render tree.
 * Pure and deterministic: same inputs → same nodes, on any renderer
 * (live compositor, offline exporter, browser Look preview).
 */
export function evaluateScene(look: Look, state: SceneState): RenderNode[] {
	const nodes: RenderNode[] = [];
	const { canvasWidth, canvasHeight } = state;
	const tokens = look.tokens;

	// 1. Background
	const bg = look.canvas.background;
	nodes.push({
		kind: "background",
		id: "background",
		rect: { x: 0, y: 0, w: canvasWidth, h: canvasHeight },
		fill:
			bg.type === "solid"
				? { type: "solid", color: resolveToken(bg.color, tokens) }
				: bg.type === "gradient"
					? {
							type: "gradient",
							angleDeg: bg.angleDeg,
							stops: bg.stops.map((s) => ({ at: s.at, color: resolveToken(s.color, tokens) })),
						}
					: bg.type === "image"
						? { type: "image", src: bg.src, blur: bg.blur }
						: { type: "shader", src: bg.src },
	});

	// 2. Screen content with zoom containment
	const screenRect = computeScreenRect(
		canvasWidth,
		canvasHeight,
		look.canvas.padding,
		state.sourceAspect,
	);
	nodes.push({
		kind: "screen",
		id: "screen",
		rect: screenRect,
		cornerRadius: look.canvas.cornerRadius,
		shadow: tokens.shadow,
		zoom: computeZoomTransform(screenRect, state.zoomFocus, state.zoomScale),
	});

	// 3. Webcam PiP
	if (state.webcamEnabled) {
		const rect = computeWebcamRect(canvasWidth, canvasHeight, look.webcam, state.zoomScale);
		nodes.push({
			kind: "webcam",
			id: "webcam",
			rect,
			shape: look.webcam.shape,
			cornerRadius:
				look.webcam.shape === "circle"
					? Math.min(rect.w, rect.h) / 2
					: look.webcam.shape === "rectangle"
						? tokens.radius
						: Math.min(rect.w, rect.h) * (look.webcam.shape === "squircle" ? 0.28 : 0.16),
			mirrored: look.webcam.mirrored,
			border: look.webcam.border
				? { width: look.webcam.border.width, color: resolveToken(look.webcam.border.color, tokens) }
				: null,
		});
	}

	// 4. Widget layers visible in the active scene variant
	const visibleIds = new Set(look.scenes[state.scene] ?? []);
	for (const layer of look.layers) {
		if (!visibleIds.has(layer.id) && !layer.visibleIn.includes(state.scene)) continue;
		nodes.push({
			kind: "widget",
			id: layer.id,
			widgetType: layer.type,
			rect: layerRectToPixels(layer.rect, canvasWidth, canvasHeight),
			style: resolveStyleTokens(layer.style, tokens),
		});
	}

	return nodes;
}
