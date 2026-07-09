import { LOOK_SCHEMA_ID, type Look, lookSchema } from "./schema.js";

/** First-party starter Look — the default scene on first launch. */
export const PEACH_TERMINAL: Look = lookSchema.parse({
	schema: LOOK_SCHEMA_ID,
	id: "01-peach-terminal",
	name: "Peach Terminal",
	author: { handle: "@lumen" },
	license: "CC0-1.0",
	tokens: {
		color: { bg: "#1a1423", accent: "#ff9e7d", text: "#f4ecd8" },
		font: { display: "system:ui-sans-serif", mono: "system:ui-monospace" },
		radius: 20,
		shadow: "soft-lg",
	},
	canvas: {
		background: {
			type: "gradient",
			angleDeg: 135,
			stops: [
				{ at: 0, color: "#2b1d3a" },
				{ at: 1, color: "token:color.bg" },
			],
		},
		padding: 0.06,
		cornerRadius: 18,
	},
	webcam: {
		shape: "squircle",
		size: 0.24,
		anchor: "bottom-left",
		border: { width: 3, color: "token:color.accent" },
		mirrored: false,
		reactiveZoom: true,
	},
	cursor: { theme: "macos-big", scale: 1.25, smoothing: 0.7, clickRipple: true },
	zoom: { auto: true, depth: 2, easing: "spring(180,24)" },
	layers: [
		{
			id: "chat-main",
			type: "chat",
			rect: { x: 0.74, y: 0.08, w: 0.24, h: 0.6 },
			style: { variant: "bubbles", textColor: "token:color.text", accent: "token:color.accent" },
			events: ["chat"],
			visibleIn: ["live"],
		},
		{
			id: "alert-follow",
			type: "alert",
			rect: { x: 0.35, y: 0.04, w: 0.3, h: 0.12 },
			style: { accent: "token:color.accent" },
			events: ["follow", "sub"],
			visibleIn: ["live"],
		},
	],
	scenes: { live: ["chat-main", "alert-follow"], recording: [], brb: [] },
});
