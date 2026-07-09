import { describe, expect, it } from "vitest";
import { PEACH_TERMINAL } from "./presets.js";
import { diffLooks, forkLook, lineageOf, patchTokens } from "./remix.js";

describe("forkLook", () => {
	it("records lineage and a fresh identity", () => {
		const fork = forkLook(PEACH_TERMINAL, { id: "my-fork", author: { handle: "@ian" } });
		expect(fork.id).toBe("my-fork");
		expect(fork.remixedFrom).toBe(PEACH_TERMINAL.id);
		expect(fork.name).toBe("Peach Terminal (remix)");
		expect(fork.author?.handle).toBe("@ian");
	});

	it("keeps the parent untouched", () => {
		const before = JSON.stringify(PEACH_TERMINAL);
		forkLook(PEACH_TERMINAL, { id: "x" });
		expect(JSON.stringify(PEACH_TERMINAL)).toBe(before);
	});
});

describe("patchTokens", () => {
	it("swaps a palette color and re-validates", () => {
		const patched = patchTokens(PEACH_TERMINAL, { accent: "#00e5ff" });
		expect(patched.tokens.color.accent).toBe("#00e5ff");
		expect(patched.tokens.color.bg).toBe(PEACH_TERMINAL.tokens.color.bg);
	});
});

describe("diffLooks", () => {
	it("reports only the color that changed", () => {
		const remix = patchTokens(PEACH_TERMINAL, { accent: "#00e5ff" });
		const diff = diffLooks(PEACH_TERMINAL, remix);
		expect(diff.changed).toContain("tokens");
		expect(diff.colorChanges).toEqual([
			{ key: "accent", from: "#ff9e7d", to: "#00e5ff" },
		]);
	});

	it("reports no changes for an identical fork's content", () => {
		const fork = forkLook(PEACH_TERMINAL, { id: "same" });
		const diff = diffLooks(PEACH_TERMINAL, fork);
		expect(diff.changed).toHaveLength(0);
		expect(diff.colorChanges).toHaveLength(0);
	});
});

describe("lineageOf", () => {
	it("walks the remix chain leaf-to-root", () => {
		const forkA = forkLook(PEACH_TERMINAL, { id: "A" });
		const forkB = forkLook(forkA, { id: "B" });
		const registry = new Map([
			[PEACH_TERMINAL.id, PEACH_TERMINAL],
			[forkA.id, forkA],
			[forkB.id, forkB],
		]);
		const chain = lineageOf(forkB, (id) => registry.get(id));
		expect(chain.map((l) => l.id)).toEqual(["B", "A", PEACH_TERMINAL.id]);
	});
});
