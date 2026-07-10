import { type Look, patchTokens } from "@lumen/look-schema";
import type { Command, TrimRegion, ZoomRegion } from "./commands.js";

/** The derived project state — a pure fold over the command log. */
export interface ProjectState {
	look: Look;
	scene: string;
	zooms: ZoomRegion[];
	trims: TrimRegion[];
	webcamEnabled: boolean;
}

export function initialState(look: Look): ProjectState {
	return { look, scene: "recording", zooms: [], trims: [], webcamEnabled: true };
}

/**
 * Pure reducer: (state, command) → state. No side effects, no identity mutation.
 * The same command sequence always yields the same state — the invariant that
 * makes replay, undo, and eventual CRDT merge sound.
 */
export function apply(state: ProjectState, command: Command): ProjectState {
	switch (command.type) {
		case "setLook":
			return { ...state, look: command.look };
		case "patchTokenColor":
			return { ...state, look: patchTokens(state.look, { [command.key]: command.value }) };
		case "setScene":
			return { ...state, scene: command.scene };
		case "addZoom":
			return { ...state, zooms: [...state.zooms, command.region].sort(byStart) };
		case "updateZoom":
			return {
				...state,
				zooms: state.zooms
					.map((z) => (z.id === command.id ? { ...z, ...command.patch } : z))
					.sort(byStart),
			};
		case "removeZoom":
			return { ...state, zooms: state.zooms.filter((z) => z.id !== command.id) };
		case "addTrim":
			return { ...state, trims: [...state.trims, command.region].sort(byStart) };
		case "removeTrim":
			return { ...state, trims: state.trims.filter((t) => t.id !== command.id) };
		case "setWebcamEnabled":
			return { ...state, webcamEnabled: command.enabled };
	}
}

function byStart(a: { startMs: number }, b: { startMs: number }): number {
	return a.startMs - b.startMs;
}

/** Rebuild state from scratch by folding a command sequence (crash recovery). */
export function foldCommands(look: Look, commands: Command[]): ProjectState {
	return commands.reduce(apply, initialState(look));
}
