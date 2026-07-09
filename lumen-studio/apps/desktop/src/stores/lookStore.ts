import { type Look, migrateLook, PEACH_TERMINAL } from "@lumen/look-schema";
import { create } from "zustand";

/**
 * The active Look and scene variant. Domain stores + selectors replace
 * OpenScreen's prop-drilled god components — features subscribe to exactly
 * the slice they render.
 */
interface LookState {
	look: Look;
	scene: string;
	setLook: (look: Look) => void;
	setScene: (scene: string) => void;
	/** Import a raw look.json (any schema version) — migrations run automatically. */
	importLook: (raw: unknown) => void;
	patchWebcam: (patch: Partial<Look["webcam"]>) => void;
}

export const useLookStore = create<LookState>((set) => ({
	look: PEACH_TERMINAL,
	scene: "recording",
	setLook: (look) => set({ look }),
	setScene: (scene) => set({ scene }),
	importLook: (raw) => set({ look: migrateLook(raw) }),
	patchWebcam: (patch) =>
		set((state) => ({ look: { ...state.look, webcam: { ...state.look.webcam, ...patch } } })),
}));
