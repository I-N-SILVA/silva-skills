import type { LookTokens } from "./schema.js";

/**
 * Resolve `token:` references against a Look's token table.
 * Widgets and layer styles never hardcode colors/fonts — they bind to tokens,
 * which is what makes a palette swap restyle the whole scene coherently.
 */
export function resolveToken(value: string, tokens: LookTokens): string {
	if (!value.startsWith("token:")) return value;
	const path = value.slice("token:".length).split(".");
	let node: unknown = tokens;
	for (const key of path) {
		if (typeof node !== "object" || node === null || !(key in node)) {
			throw new Error(`Unresolved token reference "${value}"`);
		}
		node = (node as Record<string, unknown>)[key];
	}
	if (typeof node !== "string" && typeof node !== "number") {
		throw new Error(`Token "${value}" does not resolve to a primitive`);
	}
	return String(node);
}

/** Resolve every `token:` string in a style object (shallow + arrays). */
export function resolveStyleTokens(
	style: Record<string, unknown>,
	tokens: LookTokens,
): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(style)) {
		if (typeof value === "string") out[key] = resolveToken(value, tokens);
		else if (Array.isArray(value)) {
			out[key] = value.map((v) => (typeof v === "string" ? resolveToken(v, tokens) : v));
		} else out[key] = value;
	}
	return out;
}
