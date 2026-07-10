import {
	diffLooks,
	FIRST_PARTY_LOOKS,
	forkLook,
	type Look,
	lineageOf,
	patchTokens,
} from "@lumen/look-schema";
import { evaluateScene } from "@lumen/scene-engine";
import { renderNodes } from "./canvasRenderer";
import { mountGallery } from "./gallery";

/**
 * Two-view web app: an animated Look gallery (the "this thing is alive" demo)
 * that opens into the browser remix editor. Both run the shared packages
 * client-side; the registry serves look.json by id here in phase 2.
 */

const registry = new Map(FIRST_PARTY_LOOKS.map((l) => [l.id, l] as const));
const firstLook = FIRST_PARTY_LOOKS[0];
if (!firstLook) throw new Error("No first-party Looks available");
let original = firstLook;
let current = original;

const galleryEl = document.getElementById("gallery") as HTMLElement;
const editorEl = document.getElementById("editor") as HTMLElement;
const canvas = document.getElementById("preview") as HTMLCanvasElement;
const ctx = canvas.getContext("2d");

function showGallery() {
	editorEl.classList.remove("active");
	galleryEl.style.display = "block";
}

function openEditor(look: Look) {
	original = look;
	current = look;
	galleryEl.style.display = "none";
	editorEl.classList.add("active");
	renderSwatches();
	renderPreview();
	window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderPreview() {
	if (!ctx) return;
	const nodes = evaluateScene(current, {
		canvasWidth: canvas.width,
		canvasHeight: canvas.height,
		sourceAspect: 16 / 9,
		zoomScale: 1,
		zoomFocus: { cx: 0.5, cy: 0.5 },
		webcamEnabled: true,
		scene: "live",
	});
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	renderNodes(ctx, nodes);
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
			renderPreview();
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
	renderPreview();
	renderSwatches();
});
document.getElementById("reset")?.addEventListener("click", () => {
	current = original;
	renderPreview();
	renderSwatches();
});
document.getElementById("back")?.addEventListener("click", showGallery);

function setText(id: string, text: string) {
	const el = document.getElementById(id);
	if (el) el.textContent = text;
}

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

mountGallery(galleryEl, openEditor);
