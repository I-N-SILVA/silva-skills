import { describe, expect, it } from "vitest";
import { migrateLook, UnknownLookSchemaError } from "./migrations.js";
import { PEACH_TERMINAL } from "./presets.js";
import { LOOK_SCHEMA_ID, lookSchema } from "./schema.js";
import { resolveStyleTokens, resolveToken } from "./tokens.js";

describe("lookSchema", () => {
	it("parses the first-party preset", () => {
		expect(PEACH_TERMINAL.schema).toBe(LOOK_SCHEMA_ID);
		expect(PEACH_TERMINAL.layers).toHaveLength(2);
	});

	it("applies defaults for omitted fields", () => {
		const look = lookSchema.parse({
			schema: LOOK_SCHEMA_ID,
			id: "x",
			name: "Minimal",
			tokens: {},
			canvas: { background: { type: "solid", color: "#000" } },
			webcam: {},
			cursor: {},
			zoom: {},
		});
		expect(look.webcam.anchor).toBe("bottom-left");
		expect(look.canvas.padding).toBeCloseTo(0.06);
		expect(look.license).toBe("CC-BY-4.0");
	});

	it("rejects absolute asset paths", () => {
		const bad = {
			...PEACH_TERMINAL,
			canvas: { ...PEACH_TERMINAL.canvas, background: { type: "image", src: "asset:/etc/x" } },
		};
		expect(() => lookSchema.parse(bad)).toThrow();
	});

	it("rejects out-of-range webcam size", () => {
		const bad = { ...PEACH_TERMINAL, webcam: { ...PEACH_TERMINAL.webcam, size: 0.8 } };
		expect(() => lookSchema.parse(bad)).toThrow();
	});
});

describe("migrations", () => {
	it("upgrades a look/1 document", () => {
		const v1 = {
			schema: "lumen.look/1",
			id: "old",
			name: "Old Look",
			canvas: { background: { type: "solid", color: "#123456" } },
			webcam: { shape: "circle", size: 0.2, position: { cx: 0.8, cy: 0.8 } },
			cursor: {},
			zoom: {},
		};
		const look = migrateLook(v1);
		expect(look.schema).toBe(LOOK_SCHEMA_ID);
		expect(look.webcam.anchor).toBe("bottom-left");
		expect(look.webcam.position).toEqual({ cx: 0.8, cy: 0.8 });
		expect(look.tokens.color.accent).toBeDefined();
	});

	it("is a no-op for current documents", () => {
		expect(migrateLook(PEACH_TERMINAL).id).toBe(PEACH_TERMINAL.id);
	});

	it("fails loudly on unknown (future) schemas", () => {
		expect(() => migrateLook({ schema: "lumen.look/99" })).toThrow(UnknownLookSchemaError);
	});
});

describe("tokens", () => {
	it("resolves token refs", () => {
		expect(resolveToken("token:color.accent", PEACH_TERMINAL.tokens)).toBe("#ff9e7d");
		expect(resolveToken("#ffffff", PEACH_TERMINAL.tokens)).toBe("#ffffff");
	});

	it("throws on dangling refs", () => {
		expect(() => resolveToken("token:color.nope", PEACH_TERMINAL.tokens)).toThrow(/Unresolved/);
	});

	it("resolves whole style objects", () => {
		const style = resolveStyleTokens(
			{ accent: "token:color.accent", pad: 4 },
			PEACH_TERMINAL.tokens,
		);
		expect(style).toEqual({ accent: "#ff9e7d", pad: 4 });
	});
});
