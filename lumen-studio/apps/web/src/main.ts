import { PEACH_TERMINAL } from "@lumen/look-schema";
import { evaluateScene } from "@lumen/scene-engine";
import { renderNodes } from "./canvasRenderer";

// v0: render the bundled preset. The registry serves look.json by id here
// (`/l/:id` → fetch → migrateLook → evaluateScene) in phase 2.
const look = PEACH_TERMINAL;

const canvas = document.getElementById("preview") as HTMLCanvasElement;
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Canvas 2D unavailable");

const nodes = evaluateScene(look, {
	canvasWidth: canvas.width,
	canvasHeight: canvas.height,
	sourceAspect: 16 / 9,
	zoomScale: 1,
	zoomFocus: { cx: 0.5, cy: 0.5 },
	webcamEnabled: true,
	scene: "live",
});
renderNodes(ctx, nodes);

const nameEl = document.getElementById("look-name");
const metaEl = document.getElementById("look-meta");
if (nameEl) nameEl.textContent = look.name;
if (metaEl) {
	metaEl.textContent = `by ${look.author?.handle ?? "unknown"} · ${look.license} · schema ${look.schema}`;
}
