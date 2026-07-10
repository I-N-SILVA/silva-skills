import { z } from "zod";

/**
 * The Look format: a portable, versioned bundle describing the complete visual
 * identity of a scene — safe to share by construction (no secrets, no absolute
 * paths; assets are referenced through the content-addressed bundle manifest).
 */

export const LOOK_SCHEMA_ID = "lumen.look/2" as const;

/** `asset:<bundle-relative-path>`, `token:<dot.path>`, `system:<name>`, or a plain value. */
const assetRef = z.string().regex(/^asset:[^/].*/, "asset refs are bundle-relative");
const tokenRef = z.string().regex(/^token:[a-zA-Z0-9_.]+$/);
const colorValue = z.union([z.string().regex(/^#([0-9a-fA-F]{3,8})$/), tokenRef]);

export const tokensSchema = z.object({
	color: z.record(z.string()).default({}),
	font: z.record(z.string()).default({}),
	radius: z.number().min(0).max(200).default(16),
	shadow: z.enum(["none", "soft-sm", "soft-lg", "hard"]).default("soft-lg"),
});

export const backgroundSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("solid"), color: colorValue }),
	z.object({
		type: z.literal("gradient"),
		stops: z.array(z.object({ at: z.number().min(0).max(1), color: colorValue })).min(2),
		angleDeg: z.number().default(45),
	}),
	z.object({ type: z.literal("image"), src: assetRef, blur: z.number().min(0).max(64).default(0) }),
	z.object({ type: z.literal("shader"), src: assetRef }),
]);

export const canvasSchema = z.object({
	background: backgroundSchema,
	/** Padding around the screen content as a fraction of the shorter canvas edge. */
	padding: z.number().min(0).max(0.4).default(0.06),
	cornerRadius: z.number().min(0).max(120).default(18),
});

export const webcamAnchor = z.enum([
	"top-left",
	"top-right",
	"bottom-left",
	"bottom-right",
	"center",
]);

export const webcamSchema = z.object({
	shape: z.enum(["rectangle", "square", "circle", "rounded", "squircle"]).default("rounded"),
	/** Fraction of the canvas reference dimension (0.10–0.50). */
	size: z.number().min(0.1).max(0.5).default(0.24),
	anchor: webcamAnchor.default("bottom-left"),
	/** Optional free position overriding the anchor (normalized center). */
	position: z.object({ cx: z.number().min(0).max(1), cy: z.number().min(0).max(1) }).nullish(),
	border: z
		.object({ width: z.number().min(0).max(24).default(0), color: colorValue })
		.nullish(),
	mirrored: z.boolean().default(false),
	/** Shrink the PiP as zoom depth increases so it never dominates a zoomed shot. */
	reactiveZoom: z.boolean().default(true),
});

export const cursorSchema = z.object({
	theme: z.string().default("default"),
	scale: z.number().min(0.5).max(4).default(1),
	/** 0 = raw telemetry, 1 = maximum smoothing. */
	smoothing: z.number().min(0).max(1).default(0.7),
	clickRipple: z.boolean().default(true),
});

export const zoomSchema = z.object({
	auto: z.boolean().default(true),
	depth: z.number().int().min(1).max(6).default(2),
	/** e.g. "spring(180,24)" or "ease-in-out". Parsed by @lumen/scene-engine. */
	easing: z.string().default("spring(180,24)"),
});

const rectSchema = z.object({
	x: z.number().min(0).max(1),
	y: z.number().min(0).max(1),
	w: z.number().min(0).max(1),
	h: z.number().min(0).max(1),
});

/** Live-only widget layers (chat, alerts, goals…). Styling flows from tokens. */
export const layerSchema = z.object({
	id: z.string().min(1),
	type: z.enum(["chat", "alert", "goal", "label", "image", "timer"]),
	rect: rectSchema,
	style: z.record(z.unknown()).default({}),
	/** Which live events this layer reacts to (alert layers). */
	events: z.array(z.enum(["follow", "sub", "raid", "tip", "chat"])).default([]),
	visibleIn: z.array(z.string()).default(["live"]),
});

/**
 * Rendering capabilities a Look may depend on. A Look declares what it needs;
 * a renderer declares what it supports; the engine degrades gracefully when
 * they don't match (e.g. an animated shader background falls back to a static
 * gradient). This kills the "shared config looks broken on my machine" failure
 * mode that plagues OBS scene sharing — declared while zero Looks exist so it's
 * free to enforce forever.
 */
export const CAPABILITIES = [
	"shader-bg", // animated/GLSL background
	"image-bg", // raster background
	"motion-blur", // per-frame motion blur on zoom
	"3d-rotation", // perspective webcam/screen rotation
	"lottie-alerts", // vector alert animations
] as const;

export const capabilitySchema = z.enum(CAPABILITIES);
export type Capability = z.infer<typeof capabilitySchema>;

export const lookSchema = z.object({
	schema: z.literal(LOOK_SCHEMA_ID),
	id: z.string().min(1),
	name: z.string().min(1).max(80),
	author: z.object({ handle: z.string(), url: z.string().url().nullish() }).nullish(),
	license: z.string().default("CC-BY-4.0"),
	/** Remix lineage: id of the Look this one was derived from. */
	remixedFrom: z.string().nullish(),
	/** Capabilities this Look depends on; renderers use it to degrade gracefully. */
	requires: z.array(capabilitySchema).default([]),
	tokens: tokensSchema,
	canvas: canvasSchema,
	webcam: webcamSchema,
	cursor: cursorSchema,
	zoom: zoomSchema,
	layers: z.array(layerSchema).default([]),
	/** Scene variants: which layer ids are visible per scene. */
	scenes: z.record(z.array(z.string())).default({ live: [] }),
	assets: z
		.object({
			manifest: z
				.array(z.object({ path: z.string(), hash: z.string().regex(/^sha256-/) }))
				.default([]),
		})
		.default({ manifest: [] }),
});

export type Look = z.infer<typeof lookSchema>;
export type LookTokens = z.infer<typeof tokensSchema>;
export type LookLayer = z.infer<typeof layerSchema>;
export type WebcamConfig = z.infer<typeof webcamSchema>;
export type CanvasConfig = z.infer<typeof canvasSchema>;
