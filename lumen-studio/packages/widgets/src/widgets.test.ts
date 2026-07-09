import { describe, expect, it } from "vitest";
import { effectiveStyle, getWidget, WIDGETS, widgetConsumesEvent } from "./index.js";

describe("widget registry", () => {
	it("exposes the core live widgets", () => {
		expect(Object.keys(WIDGETS)).toEqual(
			expect.arrayContaining(["chat", "alert", "goal", "label", "timer", "image"]),
		);
	});

	it("merges styles over defaults", () => {
		const style = effectiveStyle("chat", { maxMessages: 5 });
		expect(style.maxMessages).toBe(5);
		expect(style.accent).toBe("token:color.accent");
	});

	it("rejects unknown style keys (schema honesty)", () => {
		expect(() => effectiveStyle("chat", { blinkRate: 10 })).toThrow(/does not support/);
	});

	it("throws for unknown widget types", () => {
		expect(() => getWidget("confetti")).toThrow(/Unknown widget/);
	});

	it("routes events to consuming widgets only", () => {
		const follow = {
			type: "follow" as const,
			platform: "twitch" as const,
			username: "ian",
			at: 0,
		};
		expect(widgetConsumesEvent("alert", follow)).toBe(true);
		expect(widgetConsumesEvent("chat", follow)).toBe(false);
	});
});
