import { FIRST_PARTY_LOOKS, type Look } from "@lumen/look-schema";
import { evaluateScene } from "@lumen/scene-engine";
import { animatedSceneState } from "./animation";
import { renderNodes } from "./canvasRenderer";

/**
 * The animated Look gallery. Each card runs its *own* deterministic demo loop
 * (spring zoom + alert motion) via evaluateScene — a wall of moving Looks, not
 * static thumbnails. rAF pauses when a card scrolls out of view so a big
 * gallery stays cheap.
 */
const CARD_W = 640;
const CARD_H = 360;

export function mountGallery(host: HTMLElement, onOpen: (look: Look) => void) {
	host.innerHTML = "";
	const grid = document.createElement("div");
	grid.className = "gallery-grid";
	host.appendChild(grid);

	for (const look of FIRST_PARTY_LOOKS) {
		grid.appendChild(makeCard(look, onOpen));
	}
}

function makeCard(look: Look, onOpen: (look: Look) => void): HTMLElement {
	const card = document.createElement("button");
	card.className = "look-card";
	card.type = "button";
	card.setAttribute("aria-label", `Open ${look.name}`);

	const canvas = document.createElement("canvas");
	canvas.width = CARD_W;
	canvas.height = CARD_H;
	const ctx = canvas.getContext("2d");

	const caption = document.createElement("div");
	caption.className = "look-card-caption";
	caption.innerHTML = `<strong>${look.name}</strong><span>${look.author?.handle ?? ""}</span>`;

	card.append(canvas, caption);
	card.addEventListener("click", () => onOpen(look));

	// Pointer-tracked spotlight sheen (restrained Magic UI-style flourish).
	card.addEventListener("pointermove", (e) => {
		const r = card.getBoundingClientRect();
		card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
		card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
	});

	// Animate only while visible; a static frame renders when idle.
	let raf = 0;
	let visible = false;
	const start = performance.now();
	const frame = () => {
		if (ctx) {
			const state = animatedSceneState(look, performance.now() - start, CARD_W, CARD_H);
			ctx.clearRect(0, 0, CARD_W, CARD_H);
			renderNodes(ctx, evaluateScene(look, state));
		}
		raf = requestAnimationFrame(frame);
	};

	const io = new IntersectionObserver((entries) => {
		for (const e of entries) {
			visible = e.isIntersecting;
			if (visible && !raf) raf = requestAnimationFrame(frame);
			else if (!visible && raf) {
				cancelAnimationFrame(raf);
				raf = 0;
			}
		}
	});
	io.observe(card);

	// Render one static frame immediately so cards aren't blank before first paint.
	if (ctx) renderNodes(ctx, evaluateScene(look, animatedSceneState(look, 0, CARD_W, CARD_H)));

	return card;
}
