import { evaluateScene, type RenderNode, type SceneState } from "@lumen/scene-engine";
import { Application, Container, FillGradient, Graphics } from "pixi.js";
import { useEffect, useRef } from "react";
import { useLookStore } from "../stores/lookStore";
import { useTransportStore } from "../stores/transportStore";

const CANVAS_W = 1920;
const CANVAS_H = 1080;

/**
 * The live compositor: renders the scene-engine's RenderNode list with PIXI.
 * v0 draws placeholder surfaces for screen/webcam; the capture textures bind
 * to the same nodes in phase 1 (video frames become PIXI textures).
 */
export function PixiCompositor() {
	const hostRef = useRef<HTMLDivElement>(null);
	const appRef = useRef<Application | null>(null);
	const stageRef = useRef<Container | null>(null);

	useEffect(() => {
		let disposed = false;
		const app = new Application();
		(async () => {
			await app.init({
				width: CANVAS_W,
				height: CANVAS_H,
				antialias: true,
				background: "#000000",
			});
			if (disposed || !hostRef.current) return;
			app.canvas.style.width = "100%";
			app.canvas.style.height = "100%";
			app.canvas.style.objectFit = "contain";
			hostRef.current.appendChild(app.canvas);
			const stage = new Container();
			app.stage.addChild(stage);
			appRef.current = app;
			stageRef.current = stage;
			draw(stage);
		})();

		const unsubscribe = [
			useLookStore.subscribe(() => stageRef.current && draw(stageRef.current)),
			useTransportStore.subscribe(() => stageRef.current && draw(stageRef.current)),
		];
		return () => {
			disposed = true;
			for (const u of unsubscribe) u();
			appRef.current?.destroy(true, { children: true });
			appRef.current = null;
		};
	}, []);

	// Sizing/radius comes from the parent .stage-canvas (token-driven).
	return <div ref={hostRef} style={{ width: "100%", height: "100%" }} />;
}

function currentSceneState(): SceneState {
	const transport = useTransportStore.getState();
	const scene = useLookStore.getState().scene;
	return {
		canvasWidth: CANVAS_W,
		canvasHeight: CANVAS_H,
		sourceAspect: 16 / 9,
		zoomScale: transport.zoomScale,
		zoomFocus: transport.zoomFocus,
		webcamEnabled: transport.webcamEnabled,
		scene,
	};
}

function draw(stage: Container) {
	const look = useLookStore.getState().look;
	const nodes = evaluateScene(look, currentSceneState());
	stage.removeChildren().forEach((c) => c.destroy({ children: true }));
	for (const node of nodes) stage.addChild(drawNode(node));
}

function drawNode(node: RenderNode): Graphics {
	const g = new Graphics();
	switch (node.kind) {
		case "background": {
			const { rect, fill } = node;
			if (fill.type === "solid") {
				g.rect(rect.x, rect.y, rect.w, rect.h).fill(fill.color);
			} else if (fill.type === "gradient") {
				const rad = (fill.angleDeg * Math.PI) / 180;
				const gradient = new FillGradient(
					rect.w / 2 - (Math.cos(rad) * rect.w) / 2,
					rect.h / 2 - (Math.sin(rad) * rect.h) / 2,
					rect.w / 2 + (Math.cos(rad) * rect.w) / 2,
					rect.h / 2 + (Math.sin(rad) * rect.h) / 2,
				);
				for (const stop of fill.stops) gradient.addColorStop(stop.at, stop.color);
				g.rect(rect.x, rect.y, rect.w, rect.h).fill(gradient);
			} else {
				// image/shader backgrounds bind real textures in phase 1
				g.rect(rect.x, rect.y, rect.w, rect.h).fill("#141018");
			}
			break;
		}
		case "screen": {
			const { rect, zoom } = node;
			g.roundRect(rect.x, rect.y, rect.w, rect.h, node.cornerRadius).fill("#0e1116");
			// placeholder "content" marker showing the zoom transform is applied
			const inner = new Graphics()
				.roundRect(
					rect.x + rect.w * 0.08,
					rect.y + rect.h * 0.08,
					rect.w * 0.84,
					rect.h * 0.84,
					node.cornerRadius * 0.6,
				)
				.stroke({ width: 2, color: "#2a3140" });
			inner.scale.set(zoom.scale);
			inner.position.set(zoom.tx, zoom.ty);
			g.addChild(inner);
			break;
		}
		case "webcam": {
			const { rect } = node;
			g.roundRect(rect.x, rect.y, rect.w, rect.h, node.cornerRadius).fill("#1c1420");
			if (node.border) {
				g.roundRect(rect.x, rect.y, rect.w, rect.h, node.cornerRadius).stroke({
					width: node.border.width,
					color: node.border.color,
				});
			}
			break;
		}
		case "widget": {
			const { rect } = node;
			const accent = typeof node.style.accent === "string" ? node.style.accent : "#888888";
			g.roundRect(rect.x, rect.y, rect.w, rect.h, 10)
				.fill({ color: accent, alpha: 0.08 })
				.stroke({ width: 1, color: accent, alpha: 0.5 });
			break;
		}
	}
	return g;
}
