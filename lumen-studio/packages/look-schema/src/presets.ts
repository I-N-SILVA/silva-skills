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

/** Cool, minimal blue — the "clean SaaS demo" default. */
export const MIDNIGHT_GLASS: Look = lookSchema.parse({
	schema: LOOK_SCHEMA_ID,
	id: "02-midnight-glass",
	name: "Midnight Glass",
	author: { handle: "@lumen" },
	license: "CC0-1.0",
	tokens: {
		color: { bg: "#0d1117", accent: "#58a6ff", text: "#e6edf3" },
		font: { display: "system:ui-sans-serif", mono: "system:ui-monospace" },
		radius: 14,
		shadow: "soft-lg",
	},
	canvas: {
		background: {
			type: "gradient",
			angleDeg: 160,
			stops: [
				{ at: 0, color: "#161b22" },
				{ at: 1, color: "token:color.bg" },
			],
		},
		padding: 0.08,
		cornerRadius: 14,
	},
	webcam: {
		shape: "circle",
		size: 0.2,
		anchor: "bottom-right",
		border: { width: 2, color: "token:color.accent" },
		mirrored: true,
		reactiveZoom: true,
	},
	cursor: { theme: "default", scale: 1, smoothing: 0.6, clickRipple: true },
	zoom: { auto: true, depth: 3, easing: "spring(210,26)" },
	layers: [
		{
			id: "chat-glass",
			type: "chat",
			rect: { x: 0.03, y: 0.1, w: 0.22, h: 0.5 },
			style: { variant: "glass", textColor: "token:color.text", accent: "token:color.accent" },
			events: ["chat"],
			visibleIn: ["live"],
		},
	],
	scenes: { live: ["chat-glass"], recording: [], brb: [] },
});

/** Warm sunset gradient with a bold squircle cam — cozy-streamer energy. */
export const SUNSET_LOFI: Look = lookSchema.parse({
	schema: LOOK_SCHEMA_ID,
	id: "03-sunset-lofi",
	name: "Sunset Lofi",
	author: { handle: "@lumen" },
	license: "CC0-1.0",
	tokens: {
		color: { bg: "#2a1e3f", accent: "#ffd166", text: "#fff3e6" },
		font: { display: "system:ui-sans-serif", mono: "system:ui-monospace" },
		radius: 24,
		shadow: "soft-lg",
	},
	canvas: {
		background: {
			type: "gradient",
			angleDeg: 120,
			stops: [
				{ at: 0, color: "#ff7e5f" },
				{ at: 0.5, color: "#8e5a9e" },
				{ at: 1, color: "token:color.bg" },
			],
		},
		padding: 0.07,
		cornerRadius: 24,
	},
	webcam: {
		shape: "squircle",
		size: 0.26,
		anchor: "bottom-left",
		border: { width: 4, color: "token:color.accent" },
		mirrored: false,
		reactiveZoom: true,
	},
	cursor: { theme: "macos-big", scale: 1.3, smoothing: 0.8, clickRipple: true },
	zoom: { auto: true, depth: 2, easing: "spring(150,20)" },
	layers: [
		{
			id: "goal-bar",
			type: "goal",
			rect: { x: 0.3, y: 0.9, w: 0.4, h: 0.06 },
			style: { accent: "token:color.accent", textColor: "token:color.text", label: "Sub goal" },
			events: ["sub"],
			visibleIn: ["live"],
		},
		{
			id: "alert-lofi",
			type: "alert",
			rect: { x: 0.36, y: 0.05, w: 0.28, h: 0.12 },
			style: { accent: "token:color.accent" },
			events: ["follow", "sub", "raid"],
			visibleIn: ["live"],
		},
	],
	scenes: { live: ["goal-bar", "alert-lofi"], recording: [], brb: [] },
});

/** All first-party Looks, in gallery order. */
export const FIRST_PARTY_LOOKS: Look[] = [PEACH_TERMINAL, MIDNIGHT_GLASS, SUNSET_LOFI];
