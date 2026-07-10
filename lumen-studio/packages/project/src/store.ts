import type { Look } from "@lumen/look-schema";
import type { Command, LoggedCommand } from "./commands.js";
import { apply, initialState, type ProjectState } from "./reducer.js";

/**
 * The append-only command store with undo/redo. Holds the log, the current
 * cursor (for undo), and a memoized state. Undo moves the cursor back; a new
 * command after an undo truncates the redo tail (standard linear history).
 *
 * Deliberately framework-free — a zustand/React binding wraps this; the log
 * itself is what gets persisted (JSONL) and, later, CRDT-merged.
 */
export class ProjectStore {
	private log: LoggedCommand[] = [];
	/** Number of commands currently applied (<= log.length; undo lowers it). */
	private cursor = 0;
	private seq = 0;
	private state: ProjectState;

	constructor(private readonly baseLook: Look) {
		this.state = initialState(baseLook);
	}

	getState(): ProjectState {
		return this.state;
	}

	/** Commit a command. Truncates any redo tail, then applies + logs it. */
	dispatch(command: Command): ProjectState {
		if (this.cursor < this.log.length) this.log.length = this.cursor; // drop redo tail
		const logged: LoggedCommand = { command, seq: this.seq++, at: Date.now() };
		this.log.push(logged);
		this.cursor = this.log.length;
		this.state = apply(this.state, command);
		return this.state;
	}

	canUndo(): boolean {
		return this.cursor > 0;
	}
	canRedo(): boolean {
		return this.cursor < this.log.length;
	}

	undo(): ProjectState {
		if (!this.canUndo()) return this.state;
		this.cursor--;
		this.rebuild();
		return this.state;
	}

	redo(): ProjectState {
		if (!this.canRedo()) return this.state;
		this.cursor++;
		this.rebuild();
		return this.state;
	}

	/** The persisted form: the applied slice of the log as JSONL. */
	serialize(): string {
		return this.log
			.slice(0, this.cursor)
			.map((l) => JSON.stringify(l))
			.join("\n");
	}

	/** Restore from a persisted JSONL log (crash recovery / open project). */
	static restore(baseLook: Look, jsonl: string): ProjectStore {
		const store = new ProjectStore(baseLook);
		const lines = jsonl.split("\n").filter(Boolean);
		for (const line of lines) {
			const logged = JSON.parse(line) as LoggedCommand;
			store.log.push(logged);
			store.state = apply(store.state, logged.command);
			store.seq = Math.max(store.seq, logged.seq + 1);
		}
		store.cursor = store.log.length;
		return store;
	}

	private rebuild() {
		this.state = initialState(this.baseLook);
		for (let i = 0; i < this.cursor; i++) {
			const entry = this.log[i];
			if (entry) this.state = apply(this.state, entry.command);
		}
	}
}
