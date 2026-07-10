import type { Look } from "@lumen/look-schema";

/**
 * The command vocabulary. Every user edit is one of these — an intent, not a
 * post-state. State is `fold(commands)`, so we get infinite undo/redo, crash
 * recovery (replay the log), and session-replay-in-bug-reports for free, and
 * the future collab story becomes "merge two logs" rather than a rewrite.
 *
 * Commands are plain data (JSON-serializable) so the log persists and syncs.
 */

export interface ZoomRegion {
	id: string;
	startMs: number;
	endMs: number;
	depth: number;
	focus: { cx: number; cy: number };
	source: "auto" | "manual";
}

export interface TrimRegion {
	id: string;
	startMs: number;
	endMs: number;
}

export type Command =
	| { type: "setLook"; look: Look }
	| { type: "patchTokenColor"; key: string; value: string }
	| { type: "setScene"; scene: string }
	| { type: "addZoom"; region: ZoomRegion }
	| { type: "updateZoom"; id: string; patch: Partial<Omit<ZoomRegion, "id">> }
	| { type: "removeZoom"; id: string }
	| { type: "addTrim"; region: TrimRegion }
	| { type: "removeTrim"; id: string }
	| { type: "setWebcamEnabled"; enabled: boolean };

/** A committed command with metadata — this is what the append-only log stores. */
export interface LoggedCommand {
	command: Command;
	/** Monotonic sequence number within the log. */
	seq: number;
	/** Wall-clock time of commit (for session replay / debugging). */
	at: number;
}
