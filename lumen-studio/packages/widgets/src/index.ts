/**
 * Widget registry: live-layer types a Look can reference. Widgets are headless
 * view-models here — each renderer (PIXI compositor, DOM preview) supplies the
 * actual drawing. Keeping this package DOM-free lets the exporter and the web
 * registry preview render widgets identically.
 */

export type LiveEventType = "follow" | "sub" | "raid" | "tip" | "chat";

export interface LiveEvent {
	type: LiveEventType;
	/** Platform the event came from. */
	platform: "twitch" | "youtube" | "kick";
	username: string;
	message?: string;
	amount?: number;
	at: number;
}

export interface WidgetDefinition {
	type: string;
	displayName: string;
	/** Style keys the widget understands; values may be `token:` refs. */
	styleKeys: string[];
	defaultStyle: Record<string, unknown>;
	/** Events this widget consumes; empty = static. */
	consumes: LiveEventType[];
}

export const WIDGETS: Record<string, WidgetDefinition> = {
	chat: {
		type: "chat",
		displayName: "Chat overlay",
		styleKeys: ["variant", "textColor", "accent", "maxMessages", "fadeAfterSec"],
		defaultStyle: {
			variant: "bubbles",
			textColor: "token:color.text",
			accent: "token:color.accent",
			maxMessages: 12,
			fadeAfterSec: 0,
		},
		consumes: ["chat"],
	},
	alert: {
		type: "alert",
		displayName: "Alerts",
		styleKeys: ["accent", "sound", "durationSec"],
		defaultStyle: { accent: "token:color.accent", sound: null, durationSec: 5 },
		consumes: ["follow", "sub", "raid", "tip"],
	},
	goal: {
		type: "goal",
		displayName: "Goal bar",
		styleKeys: ["accent", "textColor", "target", "label"],
		defaultStyle: {
			accent: "token:color.accent",
			textColor: "token:color.text",
			target: 100,
			label: "Follower goal",
		},
		consumes: ["follow", "sub", "tip"],
	},
	label: {
		type: "label",
		displayName: "Text label",
		styleKeys: ["text", "textColor", "font", "sizePx"],
		defaultStyle: { text: "", textColor: "token:color.text", font: "token:font.display", sizePx: 28 },
		consumes: [],
	},
	timer: {
		type: "timer",
		displayName: "Countdown / uptime",
		styleKeys: ["mode", "textColor", "font"],
		defaultStyle: { mode: "uptime", textColor: "token:color.text", font: "token:font.mono" },
		consumes: [],
	},
	image: {
		type: "image",
		displayName: "Image / logo",
		styleKeys: ["src", "opacity"],
		defaultStyle: { src: null, opacity: 1 },
		consumes: [],
	},
};

export function getWidget(type: string): WidgetDefinition {
	const def = WIDGETS[type];
	if (!def) throw new Error(`Unknown widget type "${type}"`);
	return def;
}

/** Merge a layer's style over the widget defaults (unknown keys rejected). */
export function effectiveStyle(
	type: string,
	style: Record<string, unknown>,
): Record<string, unknown> {
	const def = getWidget(type);
	for (const key of Object.keys(style)) {
		if (!def.styleKeys.includes(key)) {
			throw new Error(`Widget "${type}" does not support style key "${key}"`);
		}
	}
	return { ...def.defaultStyle, ...style };
}

/** Would this widget react to the given live event? */
export function widgetConsumesEvent(type: string, event: LiveEvent): boolean {
	return getWidget(type).consumes.includes(event.type);
}
