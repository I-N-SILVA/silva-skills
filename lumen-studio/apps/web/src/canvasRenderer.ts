import type { RenderNode } from "@lumen/scene-engine";

/**
 * Minimal Canvas2D renderer for the web Look preview: the registry landing
 * page renders the *actual* Look (same scene-engine nodes as the app), not a
 * screenshot. Kept dependency-free so it can run in any share-page context.
 */
export function renderNodes(ctx: CanvasRenderingContext2D, nodes: RenderNode[]) {
	for (const node of nodes) {
		switch (node.kind) {
			case "background": {
				const { rect, fill } = node;
				if (fill.type === "solid") {
					ctx.fillStyle = fill.color;
				} else if (fill.type === "gradient") {
					const rad = (fill.angleDeg * Math.PI) / 180;
					const cx = rect.w / 2;
					const cy = rect.h / 2;
					const grad = ctx.createLinearGradient(
						cx - (Math.cos(rad) * rect.w) / 2,
						cy - (Math.sin(rad) * rect.h) / 2,
						cx + (Math.cos(rad) * rect.w) / 2,
						cy + (Math.sin(rad) * rect.h) / 2,
					);
					for (const stop of fill.stops) grad.addColorStop(stop.at, stop.color);
					ctx.fillStyle = grad;
				} else {
					ctx.fillStyle = "#141018";
				}
				ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
				break;
			}
			case "screen": {
				const { rect, zoom } = node;
				roundedPath(ctx, rect.x, rect.y, rect.w, rect.h, node.cornerRadius);
				ctx.fillStyle = "#0e1116";
				ctx.fill();
				ctx.save();
				ctx.clip();
				ctx.translate(rect.x + zoom.tx, rect.y + zoom.ty);
				ctx.scale(zoom.scale, zoom.scale);
				ctx.strokeStyle = "#2a3140";
				ctx.lineWidth = 2 / zoom.scale;
				roundedPath(
					ctx,
					rect.w * 0.08,
					rect.h * 0.08,
					rect.w * 0.84,
					rect.h * 0.84,
					node.cornerRadius * 0.6,
				);
				ctx.stroke();
				ctx.restore();
				break;
			}
			case "webcam": {
				const { rect } = node;
				roundedPath(ctx, rect.x, rect.y, rect.w, rect.h, node.cornerRadius);
				ctx.fillStyle = "#1c1420";
				ctx.fill();
				if (node.border) {
					ctx.strokeStyle = node.border.color;
					ctx.lineWidth = node.border.width;
					ctx.stroke();
				}
				break;
			}
			case "widget": {
				const { rect } = node;
				const accent = typeof node.style.accent === "string" ? node.style.accent : "#888";
				roundedPath(ctx, rect.x, rect.y, rect.w, rect.h, 10);
				ctx.save();
				ctx.globalAlpha = 0.08;
				ctx.fillStyle = accent;
				ctx.fill();
				ctx.globalAlpha = 0.5;
				ctx.strokeStyle = accent;
				ctx.lineWidth = 1.5;
				ctx.stroke();
				ctx.restore();
				break;
			}
		}
	}
}

function roundedPath(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number,
) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
}
