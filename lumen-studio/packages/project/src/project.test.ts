import { PEACH_TERMINAL } from "@lumen/look-schema";
import { describe, expect, it } from "vitest";
import type { Command, ZoomRegion } from "./commands.js";
import { apply, foldCommands, initialState } from "./reducer.js";
import { ProjectStore } from "./store.js";

const zoom = (id: string, startMs: number): ZoomRegion => ({
	id,
	startMs,
	endMs: startMs + 1000,
	depth: 2,
	focus: { cx: 0.5, cy: 0.5 },
	source: "manual",
});

describe("reducer", () => {
	it("is pure — same log always folds to the same state", () => {
		const cmds: Command[] = [
			{ type: "addZoom", region: zoom("a", 2000) },
			{ type: "addZoom", region: zoom("b", 500) },
			{ type: "setScene", scene: "live" },
		];
		const s1 = foldCommands(PEACH_TERMINAL, cmds);
		const s2 = foldCommands(PEACH_TERMINAL, cmds);
		expect(s1).toEqual(s2);
	});

	it("keeps zooms sorted by start time", () => {
		const state = foldCommands(PEACH_TERMINAL, [
			{ type: "addZoom", region: zoom("a", 2000) },
			{ type: "addZoom", region: zoom("b", 500) },
		]);
		expect(state.zooms.map((z) => z.id)).toEqual(["b", "a"]);
	});

	it("does not mutate the input state", () => {
		const base = initialState(PEACH_TERMINAL);
		apply(base, { type: "setScene", scene: "brb" });
		expect(base.scene).toBe("recording");
	});

	it("patches a token color through the Look", () => {
		const state = apply(initialState(PEACH_TERMINAL), {
			type: "patchTokenColor",
			key: "accent",
			value: "#00e5ff",
		});
		expect(state.look.tokens.color.accent).toBe("#00e5ff");
	});
});

describe("ProjectStore undo/redo", () => {
	it("undoes and redoes a command", () => {
		const store = new ProjectStore(PEACH_TERMINAL);
		store.dispatch({ type: "addZoom", region: zoom("a", 1000) });
		expect(store.getState().zooms).toHaveLength(1);
		store.undo();
		expect(store.getState().zooms).toHaveLength(0);
		store.redo();
		expect(store.getState().zooms).toHaveLength(1);
	});

	it("truncates the redo tail when dispatching after an undo", () => {
		const store = new ProjectStore(PEACH_TERMINAL);
		store.dispatch({ type: "addZoom", region: zoom("a", 1000) });
		store.dispatch({ type: "addZoom", region: zoom("b", 2000) });
		store.undo(); // back to just "a"
		store.dispatch({ type: "addZoom", region: zoom("c", 3000) });
		expect(store.canRedo()).toBe(false);
		expect(store.getState().zooms.map((z) => z.id)).toEqual(["a", "c"]);
	});

	it("reports undo/redo availability correctly", () => {
		const store = new ProjectStore(PEACH_TERMINAL);
		expect(store.canUndo()).toBe(false);
		store.dispatch({ type: "setScene", scene: "live" });
		expect(store.canUndo()).toBe(true);
		expect(store.canRedo()).toBe(false);
		store.undo();
		expect(store.canRedo()).toBe(true);
	});
});

describe("ProjectStore persistence (crash recovery)", () => {
	it("round-trips through serialize/restore", () => {
		const store = new ProjectStore(PEACH_TERMINAL);
		store.dispatch({ type: "addZoom", region: zoom("a", 1000) });
		store.dispatch({ type: "setScene", scene: "live" });
		store.dispatch({ type: "setWebcamEnabled", enabled: false });

		const restored = ProjectStore.restore(PEACH_TERMINAL, store.serialize());
		expect(restored.getState()).toEqual(store.getState());
	});

	it("persists only the applied slice (undone commands are dropped)", () => {
		const store = new ProjectStore(PEACH_TERMINAL);
		store.dispatch({ type: "addZoom", region: zoom("a", 1000) });
		store.dispatch({ type: "addZoom", region: zoom("b", 2000) });
		store.undo();
		const restored = ProjectStore.restore(PEACH_TERMINAL, store.serialize());
		expect(restored.getState().zooms.map((z) => z.id)).toEqual(["a"]);
		expect(restored.canRedo()).toBe(false);
	});

	it("continues the sequence counter after restore", () => {
		const store = new ProjectStore(PEACH_TERMINAL);
		store.dispatch({ type: "setScene", scene: "live" });
		const restored = ProjectStore.restore(PEACH_TERMINAL, store.serialize());
		restored.dispatch({ type: "setScene", scene: "brb" });
		// two distinct seqs in the serialized log
		const seqs = restored
			.serialize()
			.split("\n")
			.map((l) => JSON.parse(l).seq);
		expect(new Set(seqs).size).toBe(2);
	});
});
