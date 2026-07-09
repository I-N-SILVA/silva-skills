import { type Look, lookSchema } from "./schema.js";

/**
 * Remix primitives — the network-effect core (design doc: browser remix).
 * Forking a Look records lineage so every shared Look is a fork point, and
 * palette patches are the cheap edit that makes remixing feel instant.
 */

export interface ForkOptions {
	/** New unique id for the fork. */
	id: string;
	/** New display name; defaults to "<original> (remix)". */
	name?: string;
	author?: Look["author"];
}

/** Create a derivative Look that points back at its parent via `remixedFrom`. */
export function forkLook(parent: Look, options: ForkOptions): Look {
	return lookSchema.parse({
		...parent,
		id: options.id,
		name: options.name ?? `${parent.name} (remix)`,
		author: options.author ?? parent.author,
		remixedFrom: parent.id,
	});
}

/** Apply a partial palette override without touching anything else. */
export function patchTokens(look: Look, colorPatch: Record<string, string>): Look {
	return lookSchema.parse({
		...look,
		tokens: { ...look.tokens, color: { ...look.tokens.color, ...colorPatch } },
	});
}

export interface LookDiff {
	/** Top-level fields that differ (excluding id/name/remixedFrom bookkeeping). */
	changed: string[];
	/** Per-color-token changes, for a compact "what did the remix touch" view. */
	colorChanges: { key: string; from?: string | undefined; to?: string | undefined }[];
}

/** Shallow structural diff between two Looks — powers the lineage/"what changed" UI. */
export function diffLooks(base: Look, derived: Look): LookDiff {
	const changed: string[] = [];
	for (const key of ["canvas", "webcam", "cursor", "zoom", "layers", "scenes"] as const) {
		if (JSON.stringify(base[key]) !== JSON.stringify(derived[key])) changed.push(key);
	}
	if (JSON.stringify(base.tokens) !== JSON.stringify(derived.tokens)) changed.push("tokens");

	const keys = new Set([
		...Object.keys(base.tokens.color),
		...Object.keys(derived.tokens.color),
	]);
	const colorChanges: LookDiff["colorChanges"] = [];
	for (const key of keys) {
		const from = base.tokens.color[key];
		const to = derived.tokens.color[key];
		if (from !== to) colorChanges.push({ key, from, to });
	}
	return { changed, colorChanges };
}

/** Walk a lineage chain (leaf → root) given a resolver for parent Looks. */
export function lineageOf(
	look: Look,
	resolve: (id: string) => Look | undefined,
	maxDepth = 32,
): Look[] {
	const chain: Look[] = [look];
	let current = look;
	for (let i = 0; i < maxDepth && current.remixedFrom; i++) {
		const parent = resolve(current.remixedFrom);
		if (!parent) break;
		chain.push(parent);
		current = parent;
	}
	return chain;
}
