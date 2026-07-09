import {
	diffLooks,
	forkLook,
	type Look,
	lineageOf,
	patchTokens,
	PEACH_TERMINAL,
} from "@lumen/look-schema";
import { evaluateScene } from "@lumen/scene-engine";
import { renderNodes } from "./canvasRenderer";

/**
 * Browser remix editor. The registry serves look.json by id (`/l/:id`) in
 * phase 2; here we seed with the bundled preset. Everything — evaluate, fork,
 * diff, lineage — runs client-side against the shared packages, proving a Look
 * page can be a live, forkable editor rather than a static screenshot.
 */

// In-memory "registry" so lineage resolves; a real one is a fetch by id.
const registry = new Map<string, Look>([[PEACH_TERMINAL.id, PEACH_TERMINAL]]);
const original = PEACH_TERMINAL;
let current: Look = original;

const canvas = document.getElementById("preview") as HTMLCanvasElement;
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Canvas 2D unavailable");

function render() {
	const nodes = evaluateScene(current, {
		canvasWidth: canvas.width,
		canvasHeight: canvas.height,
		sourceAspect: 16 / 9,
		zoomScale: 1,
		zoomFocus: { cx: 0.5, cy: 0.5 },
		webcamEnabled: true,
		scene: "live",
	});
	ctx?.clearRect(0, 0, canvas.width, canvas.height);
	if (ctx) renderNodes(ctx, nodes);

	setText("look-name", current.name);
	setText(
		"look-meta",
		`by ${current.author?.handle ?? "unknown"} · ${current.license} · schema ${current.schema}`,
	);
	renderLineage();
}

function renderSwatches() {
	const host = document.getElementById("swatches");
	if (!host) return;
	host.innerHTML = "";
	for (const [key, value] of Object.entries(current.tokens.color)) {
		const row = document.createElement("div");
		row.className = "row";
		const label = document.createElement("label");
		label.textContent = key;
		const input = document.createElement("input");
		input.type = "color";
		input.value = normalizeHex(value);
		input.addEventListener("input", () => {
			current = patchTokens(current, { [key]: input.value });
			render();
		});
		row.append(label, input);
		host.appendChild(row);
	}
}

function renderLineage() {
	const el = document.getElementById("lineage");
	if (!el) return;
	const chain = lineageOf(current, (id) => registry.get(id));
	const diff = diffLooks(original, current);
	const changed = diff.colorChanges.length
		? diff.colorChanges.map((c) => `<code>${c.key}</code>`).join(", ")
		: "nothing yet";
	el.innerHTML =
		`<strong>Lineage:</strong> ${chain.map((l) => l.name).join(" ← ")}<br />` +
		`<strong>Changed vs original:</strong> ${changed}`;
}

document.getElementById("fork")?.addEventListener("click", () => {
	const fork = forkLook(current, {
		id: `remix-${Math.random().toString(36).slice(2, 8)}`,
		author: { handle: "@you" },
	});
	registry.set(fork.id, fork);
	current = fork;
	render();
	renderSwatches();
});

document.getElementById("reset")?.addEventListener("click", () => {
	current = original;
	render();
	renderSwatches();
});

function setText(id: string, text: string) {
	const el = document.getElementById(id);
	if (el) el.textContent = text;
}

/** <input type=color> needs #rrggbb; expand #rgb and pass others through. */
function normalizeHex(value: string): string {
	if (/^#[0-9a-fA-F]{3}$/.test(value)) {
		return `#${value
			.slice(1)
			.split("")
			.map((c) => c + c)
			.join("")}`;
	}
	return /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#888888";
}

renderSwatches();
render();
