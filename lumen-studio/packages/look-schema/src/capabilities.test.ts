import { describe, expect, it } from "vitest";
import { degradeLook, inferCapabilities, withInferredRequires } from "./capabilities.js";
import { PEACH_TERMINAL } from "./presets.js";
import { type Look, lookSchema } from "./schema.js";

const shaderLook: Look = lookSchema.parse({
	...PEACH_TERMINAL,
	id: "shader-look",
	canvas: { ...PEACH_TERMINAL.canvas, background: { type: "shader", src: "asset:bg/aurora.frag" } },
});

describe("inferCapabilities", () => {
	it("detects a shader background", () => {
		expect(inferCapabilities(shaderLook)).toContain("shader-bg");
	});

	it("returns nothing for a plain gradient Look", () => {
		expect(inferCapabilities(PEACH_TERMINAL)).toEqual([]);
	});

	it("stamps requires from content", () => {
		expect(withInferredRequires(shaderLook).requires).toEqual(["shader-bg"]);
	});
});

describe("degradeLook", () => {
	it("is a no-op when the renderer supports everything", () => {
		const result = degradeLook(shaderLook, ["shader-bg"]);
		expect(result.dropped).toEqual([]);
		expect(result.look.canvas.background.type).toBe("shader");
	});

	it("falls back a shader background to a palette gradient", () => {
		const result = degradeLook(shaderLook, []);
		expect(result.dropped).toEqual(["shader-bg"]);
		expect(result.look.canvas.background.type).toBe("gradient");
		// fallback still schema-valid + shareable
		expect(() => lookSchema.parse(result.look)).not.toThrow();
	});

	it("builds the gradient fallback from the Look's tokens", () => {
		const result = degradeLook(shaderLook, []);
		const bg = result.look.canvas.background;
		expect(bg.type === "gradient" && bg.stops[0].color).toBe(shaderLook.tokens.color.bg);
	});

	it("strips lottie alert animations when unsupported", () => {
		const withLottie = lookSchema.parse({
			...PEACH_TERMINAL,
			id: "lottie",
			layers: PEACH_TERMINAL.layers.map((l) =>
				l.type === "alert" ? { ...l, style: { ...l.style, animation: "asset:lottie/pop.json" } } : l,
			),
		});
		expect(inferCapabilities(withLottie)).toContain("lottie-alerts");
		const result = degradeLook(withLottie, []);
		expect(result.dropped).toContain("lottie-alerts");
		const alert = result.look.layers.find((l) => l.type === "alert");
		expect(alert?.style.animation).toBeUndefined();
	});

	it("preserves the still-supported capabilities in requires", () => {
		const result = degradeLook(shaderLook, []);
		expect(result.look.requires).toEqual([]);
	});
});
