import { evaluateScene, type RenderNode, type SceneState } from "@lumen/scene-engine";
import { Application, Container, FillGradient, Graphics, Sprite, Texture } from "pixi.js";
import { useEffect, useRef } from "react";
import { useLookStore } from "../stores/lookStore";
import { useTransportStore } from "../stores/transportStore";

const CANVAS_W = 1920;
const CANVAS_H = 1080;

interface PixiCompositorProps {
	webcamStream: MediaStream | null;
	screenStream: MediaStream | null;
}

/**
 * The live compositor: renders the scene-engine's RenderNode list with PIXI.
 * Binds video streams to PIXI textures for real-time rendering.
 */
export function PixiCompositor({ webcamStream, screenStream }: PixiCompositorProps) {
	const hostRef = useRef<HTMLDivElement>(null);
	const appRef = useRef<Application | null>(null);
	const stageRef = useRef<Container | null>(null);

	const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
	const screenVideoRef = useRef<HTMLVideoElement | null>(null);
	const webcamTextureRef = useRef<Texture | null>(null);
	const screenTextureRef = useRef<Texture | null>(null);

	// Helper to sync MediaStream -> VideoElement -> PixiJS Texture
	const syncStreamToVideo = (
		stream: MediaStream | null,
		videoRef: React.MutableRefObject<HTMLVideoElement | null>,
		textureRef: React.MutableRefObject<Texture | null>,
		name: string,
	) => {
		if (stream) {
			if (!videoRef.current) {
				const video = document.createElement("video");
				video.autoplay = true;
				video.playsInline = true;
				video.muted = true;
				video.addEventListener("play", () => {
					console.log(`${name} video playing`);
					if (appRef.current && stageRef.current) {
						draw(stageRef.current, screenTextureRef.current, webcamTextureRef.current);
					}
				});
				videoRef.current = video;
			}
			if (videoRef.current.srcObject !== stream) {
				videoRef.current.srcObject = stream;
				videoRef.current.play().catch((e) => console.error(`Error playing ${name} video:`, e));
			}
			if (!textureRef.current) {
				textureRef.current = Texture.from(videoRef.current);
			}
		} else {
			if (videoRef.current) {
				videoRef.current.pause();
				videoRef.current.srcObject = null;
			}
			if (textureRef.current) {
				textureRef.current.destroy(true);
				textureRef.current = null;
			}
		}
	};

	useEffect(() => {
		syncStreamToVideo(webcamStream, webcamVideoRef, webcamTextureRef, "webcam");
		if (stageRef.current) {
			draw(stageRef.current, screenTextureRef.current, webcamTextureRef.current);
		}
	}, [webcamStream]);

	useEffect(() => {
		syncStreamToVideo(screenStream, screenVideoRef, screenTextureRef, "screen");
		if (stageRef.current) {
			draw(stageRef.current, screenTextureRef.current, webcamTextureRef.current);
		}
	}, [screenStream]);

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
			draw(stage, screenTextureRef.current, webcamTextureRef.current);
		})();

		const unsubscribe = [
			useLookStore.subscribe(
				() =>
					stageRef.current &&
					draw(stageRef.current, screenTextureRef.current, webcamTextureRef.current),
			),
			useTransportStore.subscribe(
				() =>
					stageRef.current &&
					draw(stageRef.current, screenTextureRef.current, webcamTextureRef.current),
			),
		];
		return () => {
			disposed = true;
			for (const u of unsubscribe) u();

			if (webcamVideoRef.current) {
				webcamVideoRef.current.pause();
				webcamVideoRef.current.srcObject = null;
			}
			if (screenVideoRef.current) {
				screenVideoRef.current.pause();
				screenVideoRef.current.srcObject = null;
			}
			if (webcamTextureRef.current) {
				webcamTextureRef.current.destroy(true);
			}
			if (screenTextureRef.current) {
				screenTextureRef.current.destroy(true);
			}

			appRef.current?.destroy(true, { children: true });
			appRef.current = null;
			stageRef.current = null;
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

function draw(stage: Container, screenTexture?: Texture | null, webcamTexture?: Texture | null) {
	const look = useLookStore.getState().look;
	const nodes = evaluateScene(look, currentSceneState());
	stage.removeChildren().forEach((c) => c.destroy({ children: true }));
	for (const node of nodes) stage.addChild(drawNode(node, screenTexture, webcamTexture));
}

function drawNode(
	node: RenderNode,
	screenTexture?: Texture | null,
	webcamTexture?: Texture | null,
): Container {
	switch (node.kind) {
		case "background": {
			const g = new Graphics();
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
			return g;
		}
		case "screen": {
			const { rect, zoom } = node;
			const container = new Container();

			// 1. Background outline / shadow
			const bg = new Graphics()
				.roundRect(rect.x, rect.y, rect.w, rect.h, node.cornerRadius)
				.fill("#0e1116");
			container.addChild(bg);

			// 2. Render screen texture
			if (screenTexture) {
				const screenSprite = new Sprite(screenTexture);
				screenSprite.width = rect.w;
				screenSprite.height = rect.h;

				const innerContainer = new Container();
				innerContainer.addChild(screenSprite);

				// Apply zoom transform
				screenSprite.scale.set(screenSprite.scale.x * zoom.scale, screenSprite.scale.y * zoom.scale);
				screenSprite.position.set(zoom.tx, zoom.ty);

				innerContainer.position.set(rect.x, rect.y);

				// Mask the zoomed content to the screen's rounded rect bounds
				const mask = new Graphics()
					.roundRect(rect.x, rect.y, rect.w, rect.h, node.cornerRadius)
					.fill(0xffffff);
				container.addChild(mask);
				innerContainer.mask = mask;

				container.addChild(innerContainer);
			} else {
				// Fallback placeholder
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
				container.addChild(inner);
			}
			return container;
		}
		case "webcam": {
			const { rect } = node;
			const container = new Container();

			// 1. Render webcam texture
			if (webcamTexture) {
				const webcamSprite = new Sprite(webcamTexture);
				webcamSprite.position.set(rect.x, rect.y);
				if (node.mirrored) {
					webcamSprite.anchor.x = 1;
					webcamSprite.width = rect.w;
					webcamSprite.scale.x = -webcamSprite.scale.x;
				} else {
					webcamSprite.width = rect.w;
				}
				webcamSprite.height = rect.h;

				const mask = new Graphics()
					.roundRect(rect.x, rect.y, rect.w, rect.h, node.cornerRadius)
					.fill(0xffffff);
				container.addChild(mask);
				webcamSprite.mask = mask;

				container.addChild(webcamSprite);
			} else {
				// Fallback placeholder
				const bg = new Graphics()
					.roundRect(rect.x, rect.y, rect.w, rect.h, node.cornerRadius)
					.fill("#1c1420");
				container.addChild(bg);
			}

			// 2. Draw border
			if (node.border) {
				const borderG = new Graphics()
					.roundRect(rect.x, rect.y, rect.w, rect.h, node.cornerRadius)
					.stroke({
						width: node.border.width,
						color: node.border.color,
					});
				container.addChild(borderG);
			}

			return container;
		}
		case "widget": {
			const g = new Graphics();
			const { rect } = node;
			const accent = typeof node.style.accent === "string" ? node.style.accent : "#888888";
			g.roundRect(rect.x, rect.y, rect.w, rect.h, 10)
				.fill({ color: accent, alpha: 0.08 })
				.stroke({ width: 1, color: accent, alpha: 0.5 });
			return g;
		}
	}
}
