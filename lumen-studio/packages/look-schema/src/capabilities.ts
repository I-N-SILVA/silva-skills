import { type Capability, type Look, lookSchema } from "./schema.js";

/**
 * Capability negotiation. A Look declares `requires`; a renderer declares what
 * it can do; `degradeLook` returns a Look that renders correctly on the given
 * renderer, substituting safe fallbacks for anything unsupported. The result is
 * always schema-valid, so a downgraded Look can still be saved and shared.
 */

/** Derive the capabilities a Look actually uses from its content. */
export function inferCapabilities(look: Look): Capability[] {
	const caps = new Set<Capability>();
	if (look.canvas.background.type === "shader") caps.add("shader-bg");
	if (look.canvas.background.type === "image") caps.add("image-bg");
	for (const layer of look.layers) {
		if (layer.type === "alert" && typeof layer.style.animation === "string") {
			caps.add("lottie-alerts");
		}
	}
	return [...caps];
}

/** Stamp a Look's `requires` from its actual content (call on save/publish). */
export function withInferredRequires(look: Look): Look {
	return lookSchema.parse({ ...look, requires: inferCapabilities(look) });
}

export interface DegradeResult {
	look: Look;
	/** Capabilities that were required but unsupported, and thus substituted. */
	dropped: Capability[];
}

/**
 * Return a Look guaranteed to render on a renderer with `supported` capabilities.
 * Fallbacks are baked into the schema so the output is valid and still shareable.
 */
export function degradeLook(look: Look, supported: readonly Capability[]): DegradeResult {
	const have = new Set(supported);
	const required = look.requires.length ? look.requires : inferCapabilities(look);
	const missing = required.filter((c) => !have.has(c));
	if (missing.length === 0) return { look, dropped: [] };

	let canvas = look.canvas;
	// shader / image background → static gradient built from the palette.
	if (
		(missing.includes("shader-bg") && canvas.background.type === "shader") ||
		(missing.includes("image-bg") && canvas.background.type === "image")
	) {
		canvas = {
			...canvas,
			background: {
				type: "gradient",
				angleDeg: 135,
				stops: [
					{ at: 0, color: look.tokens.color.bg ?? "#1a1423" },
					{ at: 1, color: look.tokens.color.accent ?? "#333333" },
				],
			},
		};
	}

	// lottie alerts → drop the animation ref; the renderer uses its built-in pop.
	const layers =
		missing.includes("lottie-alerts")
			? look.layers.map((l) =>
					l.type === "alert" && typeof l.style.animation === "string"
						? { ...l, style: { ...l.style, animation: undefined } }
						: l,
				)
			: look.layers;

	const degraded = lookSchema.parse({
		...look,
		canvas,
		layers,
		requires: required.filter((c) => have.has(c)),
	});
	return { look: degraded, dropped: missing };
}
