import { LOOK_SCHEMA_ID, type Look, lookSchema } from "./schema.js";

/**
 * Versioned migrations: every schema bump ships an upgrader so old Looks keep
 * loading forever. This replaces OpenScreen-style ad-hoc normalizers — parsing
 * is always `migrate(raw)` then `lookSchema.parse(...)`, nothing else.
 */

type RawLook = Record<string, unknown>;

const MIGRATIONS: Record<string, (raw: RawLook) => RawLook> = {
	// look/1 stored a free webcam position only, no anchor, and had no tokens block.
	"lumen.look/1": (raw) => {
		const webcam = (raw.webcam as RawLook | undefined) ?? {};
		return {
			...raw,
			schema: "lumen.look/2",
			tokens: raw.tokens ?? {
				color: { bg: "#111114", accent: "#7dd3fc", text: "#f4f4f5" },
				font: {},
			},
			webcam: {
				...webcam,
				anchor: webcam.anchor ?? "bottom-left",
			},
		};
	},
};

export class UnknownLookSchemaError extends Error {
	constructor(readonly schema: string) {
		super(`Unknown Look schema "${schema}" — this file may come from a newer Lumen.`);
	}
}

/** Upgrade a raw parsed JSON object to the current schema version, then validate. */
export function migrateLook(raw: unknown): Look {
	if (typeof raw !== "object" || raw === null) {
		throw new TypeError("Look must be a JSON object");
	}
	let current = raw as RawLook;
	// Walk the migration chain until we land on the current version.
	for (let hops = 0; hops < 16; hops++) {
		const schema = String(current.schema ?? "");
		if (schema === LOOK_SCHEMA_ID) return lookSchema.parse(current);
		const migrate = MIGRATIONS[schema];
		if (!migrate) throw new UnknownLookSchemaError(schema);
		current = migrate(current);
	}
	throw new Error("Migration chain did not converge");
}
